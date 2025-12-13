// frontend/src/components/controller/components/Messages.tsx

import React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { IControllerMessage } from "../interface";
import PaintCanvas from "./PaintCanvas";
import fetchInstance from "../../../api/fetchInstance";

interface IMessagesProp {
    messages: IControllerMessage["message_list"];
    onSend: (value: string) => void;
    isLoading: boolean;
    sessionId: string | null;
}

// Type definitions for Web Speech API
interface SpeechRecognition extends EventTarget {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    start: () => void;
    stop: () => void;
    abort: () => void;
    onresult: (event: SpeechRecognitionEvent) => void;
    onerror: (event: SpeechRecognitionErrorEvent) => void;
    onend: () => void;
}

interface SpeechRecognitionEvent {
    results: SpeechRecognitionResultList;
    resultIndex: number;
}

interface SpeechRecognitionErrorEvent {
    error: string;
    message: string;
}

interface SpeechRecognitionResultList {
    length: number;
    item(index: number): SpeechRecognitionResult;
    [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
    length: number;
    item(index: number): SpeechRecognitionAlternative;
    [index: number]: SpeechRecognitionAlternative;
    isFinal: boolean;
}

interface SpeechRecognitionAlternative {
    transcript: string;
    confidence: number;
}

interface WindowWithSpeechRecognition extends Window {
    SpeechRecognition?: {
        new (): SpeechRecognition;
    };
    webkitSpeechRecognition?: {
        new (): SpeechRecognition;
    };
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
    const [isRecording, setIsRecording] = useState(false)
    const [isSpeechSupported, setIsSpeechSupported] = useState(false)
    const [isProcessingVoice, setIsProcessingVoice] = useState(false)
    const [isProcessingPaint, setIsProcessingPaint] = useState(false)
    const recognitionRef = useRef<SpeechRecognition | null>(null)
    const collectedTextRef = useRef<string>("")
    const chatEndRef = useRef<HTMLDivElement>(null)

    // Initialize speech recognition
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
            setIsProcessingPaint(true);
            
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
      }, [sessionId, isLoading])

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
        }
      }, [isRecording, isLoading, isProcessingVoice])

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
                {isSpeechSupported && (
                    <button 
                        className={`controller-voice-btn ${isRecording ? 'recording' : ''}`}
                        onClick={handleVoiceToggle}
                        disabled={isLoading || isProcessingVoice || isProcessingPaint}
                        title={isRecording ? "Stop recording" : "Start voice input"}
                    >
                        {(isProcessingVoice || isRecording) ? '🔴' : '🎤'}
                    </button>
                )}
                <input
                    type="text"
                    value={userInput}
                    onChange={(e) => !isRecording && !isProcessingVoice && !isProcessingPaint && setUserInput(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !isRecording && !isProcessingVoice && !isProcessingPaint) {
                            sendHandler(userInput);
                        }
                    }}
                    className="controller-input"
                    placeholder={
                        isProcessingPaint ? "Processing drawing..." :
                        isProcessingVoice ? "Processing voice..." :
                        isRecording ? "Recording... Click microphone to stop" : 
                        "Type or speak your message"
                    }
                    disabled={isRecording || isProcessingVoice || isProcessingPaint}
                />
                {(isProcessingVoice || isProcessingPaint) && (
                    <span className="controller-spinner" style={{ marginRight: '10px' }}></span>
                )}
                <button 
                    onClick={() => !isRecording && !isProcessingVoice && !isProcessingPaint && sendHandler(userInput)} 
                    className="controller-send" 
                    disabled={isLoading || isRecording || isProcessingVoice || isProcessingPaint}
                >
                    {isLoading && <span className="controller-spinner" style={{ marginRight: '6px' }}></span>}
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