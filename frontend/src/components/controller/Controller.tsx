// frontend/src/components/controller/Controller.tsx

import React from "react";
import { useCallback, useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import { IControllerMessage } from "./interface";
import Messages from "./components/Messages";
import Results from "./components/Results";
import fetchInstance from "../../api/fetchInstance";
import "./controller.css"
import UploadPopup from "./components/upload/UploadPopup";

const Controller = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [activeSessionID, setActiveSessionID] = useState<string|null>(null);
    const [messages, setMessages] = useState<IControllerMessage>();
    const [isLoading, setIsLoading] = useState(false);
    const [openUploadPopup, setOpenUploadPopup] = useState(false);
    const [agentMode, setAgentMode] = useState<"RESULT-ONLY"|"TEACHING">("RESULT-ONLY")

    // Load preferences function
    const loadPreferences = useCallback(() => {
        fetchInstance<{ answering_mode: string }>("/api/controller/preferences", "GET")
            .then(data => {
                const mode = data.answering_mode === "teaching" ? "TEACHING" : "RESULT-ONLY";
                setAgentMode(mode);
            })
            .catch(err => {
                console.error("Failed to load preferences:", err);
            });
    }, []);

    // Load preferences on mount
    useEffect(() => {
        loadPreferences();
    }, [loadPreferences]);

    useEffect(() => {
        if(activeSessionID){
            fetchInstance<IControllerMessage>(`/api/controller/sessions/${activeSessionID}`, "GET")
                .then(data => setMessages(data))
        } else {
            setMessages({"message_list":[], "results": [], "step_side": []})
        }
    }, [activeSessionID])

    useEffect(() => {
        const renderMath = async () => {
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
    }, [messages]);

    const handleSend = useCallback((msg: string) => {
        if(activeSessionID){
            setIsLoading(true);
            fetchInstance<IControllerMessage>("/api/controller/sessions/messages", "PUT", {
                id: activeSessionID,
                message: msg,
                mode: agentMode
            })
            .then(data => setMessages(data))
            .finally(()=> setIsLoading(false))
        }  
    }, [setIsLoading, setMessages, activeSessionID, agentMode])

    if(!activeSessionID) {
        return(
            <div className="controller-app">
            <Sidebar
                isSidebarOpen={true}
                activeSessionID={activeSessionID ?? ""}
                setActiveSession={(id) => setActiveSessionID(id)}
                onPreferenceChange={loadPreferences}
            />
            </div>
        )
    }

    return (
        <div className="controller-app">
            <Sidebar
                isSidebarOpen={isSidebarOpen}
                activeSessionID={activeSessionID ?? ""}
                setActiveSession={(id) => setActiveSessionID(id)}
                onPreferenceChange={loadPreferences}
            />
            <div className={`controller-main ${isSidebarOpen ? 'sidebar-open' : ''}`}>
                <div className="controller-left">
                    <button className="controller-toggle-sidebar" onClick={() => setIsSidebarOpen(prev => !prev)}>
                        {isSidebarOpen ? '◄' : '☰'}
                    </button>
                    {messages && <Messages 
                        onSend={handleSend}
                        messages={messages.message_list}
                        isLoading={isLoading}
                        sessionId={activeSessionID}
                        key={activeSessionID}
                        />}
                    <div className="controller-left-footer">
                        <button className="upload-btn" onClick={() => setOpenUploadPopup(true)}>
                            Upload Files
                        </button>
                    </div>
                </div>
                <div className="controller-right">
                    {messages && <Results results={messages.results} step_side={messages.step_side}/>}
                </div>
            </div>
            {openUploadPopup && <UploadPopup sessionId={activeSessionID} onClose={() => setOpenUploadPopup(false)}/>}
        </div>
    );
}

export default Controller;