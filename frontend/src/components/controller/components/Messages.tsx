// frontend/src/components/controller/components/Messages.tsx

import React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { IControllerMessage } from "../interface";
import { FaSpinner } from "react-icons/fa";

interface IMessagesProp {
    messages: IControllerMessage["message_list"];
    onSend: (value: string) => void;
    isLoading: boolean
}

const Messages = ({
    messages,
    onSend,
    isLoading,
}:IMessagesProp) => {
    const [userInput, setUserInput] = useState("")
    const [loadingInputPlaceholder, setLoadInputingPlaceholder] = useState("")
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
        </div>
    )
}

export default Messages;