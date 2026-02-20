import React, { useEffect, useRef } from "react";
import Message from "./Message";
import {FiPaperclip, FiEdit2, FiMic, FiSend} from "react-icons/fi";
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

    useEffect(() => {
        if (chatEndRef.current) {
            chatEndRef.current.scrollIntoView({ behavior: 'smooth', block: "nearest" });
        }
    }, [messages?.message_list.length, chatEndRef]);

    const isEmpty = messages?.message_list?.length === 0;

    return (
        <div className="messages_container">
            {messages?.learning_graph && <LearningGraph graph={messages.learning_graph} onNodeClick={handleGraphClick}/>}

            {messages && !isEmpty && (
                <div className="messages-list">
                    {messages.message_list.map((msg, idx) => {
                        const isLast = idx === messages.message_list.length - 1
                        return (<div key={idx} ref={isLast ? chatEndRef : null}>
                            <Message message={msg}/>
                        </div>)
                    })}

                    {isLoading && <Message message={{"role": "assistant","content": "Processing..."}}/>
                }
                </div>
            )}

            <div className={`message_input_container ${isEmpty?"center":""}`}>
                {isEmpty && (
                    <div className="messages-empty">
                        <h1>What's on your mind?</h1>
                    </div>
                )}
                <div
                    className={"message_input"}
                    >
                    <button 
                        className="upload-btn"
                        onClick={() => setOpenUploadPopup(true)}
                        disabled={isLoading}>
                        <FiPaperclip size={18} />
                    </button>
                    <button 
                        className="controller-paint-btn"
                        onClick={() => setShowPaintCanvas(true)}
                        disabled={isLoading}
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
                        disabled={isRecording || isProcessingVoice || isProcessingPaint}
                        className="controller-input"
                    />

                    {isSpeechSupported &&
                        <button 
                            onClick={handleVoiceToggle}
                            disabled={isLoading || isProcessingVoice || isProcessingPaint}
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
                            {isLoading ? 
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
            {openUploadPopup && <UploadPopup onClose={() => setOpenUploadPopup(false)}/>}

        </div>
        );
}

export default Messages