// frontend/src/components/controller/components/messages/useMessages.ts
import { useCallback, useEffect, useRef, useState, useContext } from "react";
import { SpeechRecognition, SpeechRecognitionErrorEvent, SpeechRecognitionEvent, WindowWithSpeechRecognition } from "./interface";
import { useActiveSessionID } from "../../useActiveSessionID";
import { IControllerMessage, ISidebarData } from "../../interface";
import fetchInstance from "../../../../api/fetchInstance";
import { PageDataContext } from "../../../../PageDataContext";
import { useUploadedFiles } from "../upload/useUploadedFiles";
import { API_BASE_URL, STORAGE_KEYS } from "../../../../constants/constants";

interface IProps {
    loadSidebarData: () => void;
    drawerMode?: boolean;
    drawerActiveSessionID?: string;
    setDrawerActiveSessionID?: (id: string) => void;
    setActiveSessionMode: (mode: string | null) => void;
    setSessionStarted: (started: boolean) => void;
    sidebarData: { answering_mode?: string } | null;
}

const useMessages = ({
    loadSidebarData,
    drawerMode = false,
    drawerActiveSessionID,
    setDrawerActiveSessionID,
    setActiveSessionMode,
    setSessionStarted,
    sidebarData,
}: IProps) => {
    const [messages, setMessages] = useState<IControllerMessage>();
    const {activeSessionID, setActiveSessionID} = useActiveSessionID({
        drawerMode,
        drawerActiveSessionID,
        setDrawerActiveSessionID
    });
    const [openUploadPopup, setOpenUploadPopup] = useState(false)
    const [isRecording, setIsRecording] = useState(false)
    const [showPaintCanvas, setShowPaintCanvas] = useState(false)
    const [isSpeechSupported, setIsSpeechSupported] = useState(false)
    const [isProcessingVoice, setIsProcessingVoice] = useState(false)
    const [isProcessingPaint, setIsProcessingPaint] = useState(false)
    const recognitionRef = useRef<SpeechRecognition | null>(null)
    const [isLoading, setIsLoading] = useState(false);
    const [isStreaming, setIsStreaming] = useState(false);
    const [userInput, setUserInput] = useState("");
    const collectedTextRef = useRef<string>("")

    // Pending (staged) files shown as chips above the composer
    const { files: pendingFiles, refresh: refreshPendingFiles, removeFile: removePendingFile } = useUploadedFiles(activeSessionID);

    // Get page context from PageDataContext
    const { pageData } = useContext(PageDataContext);

    useEffect(() => {
        if (activeSessionID) {
            fetchInstance<IControllerMessage>(`/api/controller/sessions/${activeSessionID}`, "GET")
                .then((data) => {
                    setMessages(data);
                    setActiveSessionMode(data.answering_mode ?? null);
                    setSessionStarted((data.message_list?.length ?? 0) > 0);
                })
                .catch((err) => {
                    if (err.status === 404) {
                        setActiveSessionID("");
                    }
                });
        } else {
            setMessages({"message_list": [], learning_graph: undefined});
            setActiveSessionMode(null);
            setSessionStarted(false);
        }
    }, [activeSessionID, setActiveSessionID, setActiveSessionMode, setSessionStarted]);

    useEffect(() => {
        const started = (messages?.message_list?.length ?? 0) > 0;
        setSessionStarted(started);
    }, [messages?.message_list?.length, setSessionStarted]);


    useEffect(() => {
        const windowWithSpeech = window as unknown as WindowWithSpeechRecognition;
        const SpeechRecognition = windowWithSpeech.SpeechRecognition || windowWithSpeech.webkitSpeechRecognition;
        setIsSpeechSupported(!!SpeechRecognition);

        if (SpeechRecognition) {
            const recognition = new SpeechRecognition();
            recognition.continuous = true;
            recognition.interimResults = true;
            recognition.lang = 'en-US';

            recognition.onresult = (event: SpeechRecognitionEvent) => {
                let final = '';

                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const transcript = event.results[i][0].transcript;
                    if (event.results[i].isFinal) {
                        final += transcript + ' ';
                    }
                }

                if (final) {
                    collectedTextRef.current += final;
                }
            };

            recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
                console.error('Speech recognition error:', event.error);
                if (event.error !== 'no-speech' && event.error !== 'aborted') {
                    alert('Speech recognition error: ' + event.error);
                }
                setIsRecording(false);
            };

            recognition.onend = () => {
                setIsRecording(false);
            };

            recognitionRef.current = recognition;
        }
    }, []);

    const send = useCallback(async (value: string, sessionID: string) => {
        let newSessionCreated = false;

        // Optimistically show the staged files as attachments on the outgoing message.
        // The server response carries the authoritative per-message attachments.
        const attachments = pendingFiles.length > 0
            ? pendingFiles.map(f => ({ name: f.name, id: f.id }))
            : undefined;

        setMessages(prev => {
            if (!prev) {
                return {
                    message_list: [{ content: value, role: "user", attachments }],
                }
            }

            return { ...prev, message_list: [ ...prev.message_list, { content: value, role: "user", attachments } ] };
        });

        if (!sessionID) {
            try {
                const payload = await fetchInstance<ISidebarData>("/api/controller/sessions", "POST");
                const firstId = payload?.session_titles?.length ? payload.session_titles[0].id : "";
                sessionID = firstId;
                newSessionCreated = true;
            } catch (e) {
                return;
            }
        }

        try {
            const isFirstMessage = (messages?.message_list?.length ?? 0) === 0;
            const body: { id: string; message: string; page_data: object; answering_mode?: string } = {
                id: sessionID,
                message: value,
                page_data: drawerMode ? pageData : {},
            };
            if (isFirstMessage) {
                body.answering_mode = sidebarData?.answering_mode ?? "result-only";
            }

            // Add empty assistant message for streaming
            setMessages(prev => {
                if (!prev) return prev;
                return { ...prev, message_list: [...prev.message_list, { content: "", role: "assistant" }] };
            });
            setIsStreaming(true);

            const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
            const response = await fetch(`${API_BASE_URL}/api/controller/sessions/messages`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(body),
            });

            if (!response.ok) throw new Error("Network error");

            const reader = response.body!.getReader();
            const decoder = new TextDecoder();
            let fullText = "";

            while (true) {
                const { done, value: chunk } = await reader.read();
                if (done) break;
                fullText += decoder.decode(chunk, { stream: true });
                const captured = fullText;
                setMessages(prev => {
                    if (!prev) return prev;
                    const newList = [...prev.message_list];
                    newList[newList.length - 1] = { content: captured, role: "assistant" };
                    return { ...prev, message_list: newList };
                });
            }

            setIsStreaming(false);

            // Fetch full session to sync learning_graph, attachments, and other metadata
            const sessionData = await fetchInstance<IControllerMessage>(
                `/api/controller/sessions/${sessionID}`, "GET"
            );
            setMessages(sessionData);
            if (sessionData.answering_mode) setActiveSessionMode(sessionData.answering_mode);

            // Backend drained the pending files on send — clear the composer chips.
            refreshPendingFiles();
        } catch (e) {
            console.error("[Controller] Error sending message:", e);
            setIsStreaming(false);
        }

        if (newSessionCreated) {
            loadSidebarData();
            setActiveSessionID(sessionID);
        }
    }, [loadSidebarData, setActiveSessionID, pageData, drawerMode, messages?.message_list?.length, sidebarData?.answering_mode, setActiveSessionMode, pendingFiles, refreshPendingFiles]);

    const sendUserInput = useCallback(() => {
        // Allow sending with no typed text as long as a file is staged —
        // the file itself is the content of the message.
        if(!isLoading && !isStreaming && (userInput || pendingFiles.length > 0)){
            setIsLoading(true)
            setUserInput("")
            send(userInput, activeSessionID)
                .finally(() => setIsLoading(false))

        }
     }, [userInput, isLoading, isStreaming, send, setUserInput, activeSessionID, pendingFiles.length])

    const handlePaintSave = useCallback(async (imageDataUrl: string) => {
        if (!activeSessionID || isLoading) return;

        try {
            setShowPaintCanvas(false);
            setIsProcessingPaint(true);

            const response = await fetch(imageDataUrl);
            const blob = await response.blob();

            const formData = new FormData();
            formData.append('image', blob, 'paint-question.png');

            const result = await fetchInstance<{ text: string }>(
                `/api/controller/sessions/${activeSessionID}/process_paint_image`,
                "POST",
                formData
            );

            if (result.text) {
                setUserInput(result.text);
            } else {
                setUserInput("I couldn't read the text from your drawing. Please try again or type your question.");
            }
        } catch (error) {
            console.error("Error processing paint image:", error);
            setUserInput("Error processing your drawing. Please try again or type your question.");
        } finally {
            setIsProcessingPaint(false);
        }
    }, [activeSessionID, isLoading])

    const handleVoiceToggle = useCallback(() => {
        if (!recognitionRef.current || isLoading || isProcessingVoice) return;

        if (isRecording) {
            recognitionRef.current.stop();
            setIsRecording(false);
            setIsProcessingVoice(true);

            setTimeout(() => {
                const finalText = collectedTextRef.current.trim();
                collectedTextRef.current = "";

                if (finalText) {
                    setUserInput(finalText);
                } else {
                    setUserInput("No speech detected. Please try again.");
                }
                setIsProcessingVoice(false);
            }, 500);
        } else {
            collectedTextRef.current = "";
            try {
                recognitionRef.current.start();
                setIsRecording(true);
            } catch (error) {
                console.error('Error starting speech recognition:', error);
                alert('Could not start voice recording. Please check your microphone permissions.');
            }
    }}, [isRecording, isLoading, isProcessingVoice])

    const handleGraphClick = useCallback((nodeID: string) => {
        if (!activeSessionID || isLoading) return;
        setIsLoading(true);
        fetchInstance<IControllerMessage>(`/api/controller/sessions/${activeSessionID}/graph/${nodeID}`, "GET")
            .then((data) => setMessages(data))
            .catch((err) => console.error("[handleGraphClick] Error:", err))
            .finally(() => setIsLoading(false));
    }, [activeSessionID, isLoading])

    return {
        messages,
        isRecording,
        isLoading,
        isStreaming,
        isProcessingPaint,
        isSpeechSupported,
        isProcessingVoice,
        userInput,
        setUserInput,
        sendUserInput,
        showPaintCanvas,
        setShowPaintCanvas,
        handlePaintSave,
        openUploadPopup,
        setOpenUploadPopup,
        handleVoiceToggle,
        handleGraphClick,
        pendingFiles,
        refreshPendingFiles,
        removePendingFile,
    }
}

export default useMessages;
