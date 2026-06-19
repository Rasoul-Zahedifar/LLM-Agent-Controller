// frontend/src/components/controller/components/messages/useMessages.ts
import { useCallback, useEffect, useRef, useState, useContext } from "react";
import { SpeechRecognition, SpeechRecognitionErrorEvent, SpeechRecognitionEvent, WindowWithSpeechRecognition } from "./interface";
import { useActiveSessionID } from "../../useActiveSessionID";
import { IControllerMessage, ISidebarData } from "../../interface";
import fetchInstance, { fetchSSE } from "../../../../api/fetchInstance";
import { PageDataContext } from "../../../../PageDataContext";
import { useUploadedFiles } from "../upload/useUploadedFiles";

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
            recognition.interimResults = true; // Get interim results to collect text as we go
            recognition.lang = 'en-US';
            
            recognition.onresult = (event: SpeechRecognitionEvent) => {
                let interim = '';
                let final = '';
                
                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const transcript = event.results[i][0].transcript;
                    if (event.results[i].isFinal) {
                        final += transcript + ' ';
                    } else {
                        interim += transcript;
                    }
                }
                
                // Add final results to collected text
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

        if(!sessionID) {
            try {
                const payload = await fetchInstance<ISidebarData>("/api/controller/sessions", "POST")
                const firstId = payload?.session_titles?.length ? payload.session_titles[0].id : "";
                sessionID = firstId
                newSessionCreated = true
            } catch (e) {
                return
            }
        }

        try {
            const isFirstMessage = (messages?.message_list?.length ?? 0) === 0;
            const payload: { id: string; message: string; page_data: object; answering_mode?: string } = {
                id: sessionID,
                message: value,
                page_data: drawerMode ? pageData : {},
            };
            if (isFirstMessage) {
                payload.answering_mode = sidebarData?.answering_mode ?? "result-only";
            }
            let data: IControllerMessage;
            try {
                data = await fetchSSE<IControllerMessage>("/api/controller/sessions/messages", "PUT", payload);
                if (!data?.message_list) {
                    // The stream's final event carried a server-side error payload, not a session.
                    throw new Error("Stream returned an error payload");
                }
            } catch (streamErr) {
                // The connection dropped (or the server reported an error) before a usable
                // session arrived, but the server keeps processing independently of the
                // client — re-fetch the session instead of leaving the UI stuck on "Processing...".
                console.error('[Controller] Stream interrupted, re-fetching session:', streamErr);
                data = await fetchInstance<IControllerMessage>(`/api/controller/sessions/${sessionID}`, "GET");
            }
            setMessages(data);
            if (data.answering_mode) setActiveSessionMode(data.answering_mode);

            // Backend drained the pending files on send — clear the composer chips.
            refreshPendingFiles();
        } catch (e) {
            console.error('[Controller] Error sending message:', e);
        }

        if(newSessionCreated){
            loadSidebarData()
            setActiveSessionID(sessionID)
        }
    }, [loadSidebarData, setActiveSessionID, pageData, drawerMode, messages?.message_list?.length, sidebarData?.answering_mode, setActiveSessionMode, pendingFiles, refreshPendingFiles]);

    const sendUserInput = useCallback(() => {
        // Allow sending with no typed text as long as a file is staged —
        // the file itself is the content of the message.
        if(!isLoading && (userInput || pendingFiles.length > 0)){
            setIsLoading(true)
            setUserInput("")
            send(userInput, activeSessionID)
                .finally(() => setIsLoading(false))

        }
     }, [userInput, isLoading, send, setUserInput, activeSessionID, pendingFiles.length])

    const handlePaintSave = useCallback(async (imageDataUrl: string) => {
        if (!activeSessionID || isLoading) return;

        try {
            setShowPaintCanvas(false);
            setIsProcessingPaint(true);
            
            // Convert data URL to blob
            const response = await fetch(imageDataUrl);
            const blob = await response.blob();
            
            // Create FormData
            const formData = new FormData();
            formData.append('image', blob, 'paint-question.png');
            
            // Send to backend for OCR processing
            const result = await fetchInstance<{ text: string }>(
                `/api/controller/sessions/${activeSessionID}/process_paint_image`,
                "POST",
                formData
            );
            
            // Put the extracted text in the input box for user to edit and send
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
            // Stop recording
            recognitionRef.current.stop();
            setIsRecording(false);
            setIsProcessingVoice(true);
            
            // Wait a bit for final results, then process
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
            // Start recording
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