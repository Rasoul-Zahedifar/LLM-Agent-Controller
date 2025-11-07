import { useState } from "react";
import Sidebar from "./components/Sidebar";

const Controller = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    return (
        <div className="controller-app">
            <Sidebar
                isSidebarOpen={isSidebarOpen}
            />
            {/* <div className={`controller-main ${isSidebarOpen ? 'sidebar-open' : ''}`}>
                <div className="controller-left">
                    <button className="controller-toggle-sidebar" onClick={() => setIsSidebarOpen(prev => !prev)}>
                        {isSidebarOpen ? '◄' : '☰'}
                    </button>
                    <div className="controller-chat-section">
                        <div className="controller-chat-box">
                            {currentMessages.map((msg, idx) => (
                                <div key={idx} className={`controller-message ${msg.role}`}>
                                    <span className="message-icon">{msg.role === 'user' ? '🧑' : '🤖'}</span>
                                    <span className="message-content">{msg.content}</span>
                                </div>
                            ))}
                            {isLoading && (
                                <div className="controller-message assistant">
                                    <span className="message-icon">🤖</span>
                                    <span className="message-content">Processing...</span>
                                </div>
                            )}
                            <div ref={chatEndRef} />
                        </div>
                        <div className="controller-input-section">
                            <input
                                type="text"
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                                className="controller-input"
                                placeholder="Say something"
                            />
                            <button onClick={handleSend} className="controller-send">Send</button>
                        </div>
                    </div>
                    <div className="controller-coming-soon">
                        Coming Soon
                    </div>
                </div>
                <div className="controller-right">
                    Coming Soon
                </div>
            </div> */}
        </div>
    );
}

export default Controller;