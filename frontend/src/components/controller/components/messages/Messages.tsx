// frontend/src/components/controller/components/messages/Messages.tsx
import React, { useEffect, useRef } from "react";
import Message from "./Message";
import {FiPaperclip, FiEdit2, FiMic, FiSend, FiFile, FiX} from "react-icons/fi";
import { GoDotFill } from "react-icons/go";
import {FaSpinner} from "react-icons/fa";
import useMessages from "./useMessages";
import PaintCanvas from "./PaintCanvas";
import UploadPopup from "../upload/UploadPopup";
import LearningGraph from "./LearningGraph";
import { ISidebarData } from "../../interface";

interface IProps {
    loadSidebarData: () => void;
    drawerMode?: boolean;
    drawerActiveSessionID?: string;
    setDrawerActiveSessionID?: (id: string) => void;
    setActiveSessionMode: (mode: string | null) => void;
    setSessionStarted: (started: boolean) => void;
    sidebarData: ISidebarData | null;
}

const Messages = ({
    loadSidebarData,
    drawerMode = false,
    drawerActiveSessionID,
    setDrawerActiveSessionID,
    setActiveSessionMode,
    setSessionStarted,
    sidebarData,
}: IProps) => {
    const {
        messages,
        isLoading,
        isStreaming,
        isProcessingPaint,
        isRecording,
        isSpeechSupported,
        isProcessingVoice,
        handleVoiceToggle,
        userInput,
        setUserInput,
        sendUserInput,
        showPaintCanvas,
        setShowPaintCanvas,
        handlePaintSave,
        openUploadPopup,
        setOpenUploadPopup,
        handleGraphClick,
        pendingFiles,
        refreshPendingFiles,
        removePendingFile,
    } = useMessages({
        loadSidebarData,
        drawerMode,
        drawerActiveSessionID,
        setDrawerActiveSessionID,
        setActiveSessionMode,
        setSessionStarted,
        sidebarData,
    })
    const chatEndRef = useRef<HTMLDivElement>(null)

    const getExtension = (filename: string) =>
        (filename.split(".").pop() ?? "FILE").toUpperCase();

    const lastMsg = messages?.message_list?.[messages.message_list.length - 1];
    useEffect(() => {
        if (chatEndRef.current) {
            chatEndRef.current.scrollIntoView({ behavior: 'smooth', block: "nearest" });
        }
    }, [messages?.message_list.length, lastMsg?.content, chatEndRef]);

    const isEmpty = messages?.message_list?.length === 0;
    const busy = isLoading || isStreaming;

    return (
        <div className="messages_container">
            {messages?.learning_graph && <LearningGraph graph={messages.learning_graph} onNodeClick={handleGraphClick}/>}

            {messages && !isEmpty && (
                <div className="messages-list">
                    {messages.message_list.map((msg, idx) => {
                        const isLast = idx === messages.message_list.length - 1
                        const isStreamingMsg = isLast && isStreaming && msg.role === "assistant"
                        return (<div key={idx} ref={isLast ? chatEndRef : null}>
                            <Message message={msg} isStreaming={isStreamingMsg}/>
                        </div>)
                    })}

                    {isLoading && !isStreaming && <Message message={{"role": "assistant","content": "Processing..."}}/>
                }
                </div>
            )}

            <div className={`message_input_container ${isEmpty?"center":""}`}>
                {isEmpty && (
                    <div className="messages-empty">
                        <h1>What's on your mind?</h1>
                    </div>
                )}
                {pendingFiles.length > 0 && (
                    <div className="composer-attachments">
                        {pendingFiles.map((file) => (
                            <div key={file.id} className="composer-attachment-chip">
                                <div className="attachment-file-icon">
                                    <FiFile size={14} />
                                </div>
                                <div className="attachment-info">
                                    <span className="attachment-name">{file.name}</span>
                                    <span className="attachment-ext">{getExtension(file.name)}</span>
                                </div>
                                <button
                                    className="composer-attachment-remove"
                                    onClick={() => removePendingFile(file.id)}
                                    disabled={busy}
                                    aria-label={`Remove ${file.name}`}
                                >
                                    <FiX size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
                <div className={"message_input"}>
                    <button
                        className="upload-btn"
                        onClick={() => setOpenUploadPopup(true)}
                        disabled={busy}>
                        <FiPaperclip size={18} />
                    </button>
                    <button
                        className="controller-paint-btn"
                        onClick={() => setShowPaintCanvas(true)}
                        disabled={busy}
                        title="Draw or write your question">
                        <FiEdit2 size={18} />
                    </button>

                    <input
                        value={userInput}
                        onChange={(e) => !isRecording && !isProcessingVoice && !isProcessingPaint && setUserInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && sendUserInput()}
                        placeholder={
                            isProcessingPaint ? "Processing drawing..." :
                            isProcessingVoice ? "Processing voice..." :
                            isRecording ? "Recording... Click microphone to stop" :
                            "Type or speak your message"
                        }
                        disabled={isRecording || isProcessingVoice || isProcessingPaint || isStreaming}
                        className="controller-input"
                    />

                    {isSpeechSupported &&
                        <button
                            onClick={handleVoiceToggle}
                            disabled={busy || isProcessingVoice || isProcessingPaint}
                            title={isRecording ? "Stop recording" : "Start voice input"}
                            className="controller-voice-btn">
                            {(isProcessingVoice || isRecording) ?
                                <GoDotFill color="#ff4444" className="recording" size={24} /> :
                                <FiMic size={18} />}
                        </button>
                    }

                    <button
                        onClick={sendUserInput}
                        className="controller-send"
                        >
                            {busy ?
                                <FaSpinner className="spin" size={18}/> :
                                <FiSend style={{paddingTop:"2px", paddingRight:"2px"}} size={18} />}
                    </button>
                </div>
            </div>
            {showPaintCanvas && (
                <PaintCanvas
                    onSave={handlePaintSave}
                    onClose={() => setShowPaintCanvas(false)}
                />
            )}
            {openUploadPopup && <UploadPopup onClose={() => { setOpenUploadPopup(false); refreshPendingFiles(); }}/>}

        </div>
        );
}

export default Messages
