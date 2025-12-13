// frontend/src/components/controller/components/Messages.tsx

import React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { IControllerMessage } from "../interface";
import { FaSpinner } from "react-icons/fa";
import PaintCanvas from "./PaintCanvas";
import fetchInstance from "../../../api/fetchInstance";

interface IMessagesProp {
    messages: IControllerMessage["message_list"];
    onSend: (value: string) => void;
    isLoading: boolean;
    sessionId: string | null;
}

const Messages = ({
    messages,
    onSend,
    isLoading,
    sessionId,
}:IMessagesProp) => {
    const [userInput, setUserInput] = useState("")
    const [loadingInputPlaceholder, setLoadInputingPlaceholder] = useState("")
    const [showPaintCanvas, setShowPaintCanvas] = useState(false)
    const chatEndRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (chatEndRef.current) {
          chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
      }, [messages, chatEndRef]);

    // Render MathJax when messages update
    useEffect(() => {
        const renderMath = async () => {
            // Small delay to ensure DOM is updated
            await new Promise(resolve => setTimeout(resolve, 10));
            // @ts-ignore
            if (typeof window !== 'undefined' && window.MathJax && window.MathJax.typesetPromise) {
                try {
                    // @ts-ignore
                    await window.MathJax.typesetPromise();
                } catch (err) {
                    console.error("MathJax render error:", err);
                }
            }
        };
        renderMath();
    }, [messages, isLoading]);

      const sendHandler = useCallback((value: string) => {
        if(!isLoading){
            setLoadInputingPlaceholder(value)
            setUserInput("")
            onSend(value)
        }
      }, [isLoading, onSend])

      const handlePaintSave = useCallback(async (imageDataUrl: string) => {
        if (!sessionId || isLoading) return;

        try {
            setShowPaintCanvas(false);
            setLoadInputingPlaceholder("Drawing question...");
            
            // Convert data URL to blob
            const response = await fetch(imageDataUrl);
            const blob = await response.blob();
            
            // Create FormData
            const formData = new FormData();
            formData.append('image', blob, 'paint-question.png');
            
            // Send to backend for OCR processing
            const result = await fetchInstance<{ text: string }>(
                `/api/controller/sessions/${sessionId}/process_paint_image`,
                "POST",
                formData
            );
            
            // Send the extracted text as a regular message
            if (result.text) {
                onSend(result.text);
            } else {
                onSend("I couldn't read the text from your drawing. Please try again or type your question.");
            }
        } catch (error) {
            console.error("Error processing paint image:", error);
            onSend("Error processing your drawing. Please try again or type your question.");
        }
      }, [sessionId, isLoading, onSend])

    return (
        <div className="controller-chat-section">
            <div className="controller-chat-box">
                {messages.map((msg, idx) => (
                    <div key={idx} className={`controller-message ${msg.role}`}>
                        <span className="message-icon">{msg.role === 'user' ? '🧑' : '🤖'}</span>
                        <span className="message-content">
                            {msg.content.split("\n").map((line, i) => (
                                i==0 ? <span key={i}>{line}</span> : <p key={i}>{line}</p>
                            ))}
                        </span>
                    </div>
                ))}
                {isLoading && (
                    <>
                        <div className={`controller-message user`}>
                            <span className="message-icon">🧑</span>
                            <span className="message-content">{loadingInputPlaceholder}</span>
                        </div>
                        <div className="controller-message assistant">
                            <span className="message-icon">🤖</span>
                            <span className="message-content">Processing...</span>
                        </div>
                    </>
                )}
                <div ref={chatEndRef} />
            </div>
            <div className="controller-input-section">
                <button 
                    className="controller-paint-btn" 
                    onClick={() => setShowPaintCanvas(true)}
                    disabled={isLoading}
                    title="Draw or write your question"
                >
                    🎨
                </button>
                <input
                    type="text"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && sendHandler(userInput)}
                    className="controller-input"
                    placeholder="Say something"
                />
                <button onClick={() => sendHandler(userInput)} className="controller-send" disabled={isLoading}>
                    {isLoading && <FaSpinner className="spin"/>}
                    {!isLoading && "Send"}
                </button>
            </div>
            {showPaintCanvas && (
                <PaintCanvas
                    onSave={handlePaintSave}
                    onClose={() => setShowPaintCanvas(false)}
                />
            )}
        </div>
    )
}

export default Messages;