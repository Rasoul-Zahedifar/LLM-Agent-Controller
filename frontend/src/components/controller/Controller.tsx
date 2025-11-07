import { useCallback, useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import { IControllerMessage } from "./interface";
import Messages from "./components/Messages";
import Results from "./components/Results";
import "./controller.css"

const Controller = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [activeSessionID, setActiveSessionID] = useState<string|null>(null)
    const [messages, setMessages] = useState<IControllerMessage>()
    const [isLoading, setIsLoading] = useState(false)

    useEffect(() => {
        if(activeSessionID){
            fetch("http://localhost:8000/api/controller/sessions/messages", {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: "t",
                    id: activeSessionID
                }),
            }).then(response=>{
                if (!response.ok) throw new Error('Network response was not ok');
                return response.json();
            })
            .then(data => setMessages(data))
            .catch((e)=>{
                console.log(e)
            })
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
            fetch("http://localhost:8000/api/controller/sessions/messages", {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: "t",
                    id: activeSessionID,
                    message: msg,
                    mode: "STEP"
                }),
            }).then(response=>{
                if (!response.ok) throw new Error('Network response was not ok');
                return response.json();
            })
            .then(data => setMessages(data))
            .catch((e)=>{
                console.log(e)
            })
            .finally(()=> setIsLoading(false))
        }  
    }, [setIsLoading, setMessages, activeSessionID])

    return (
        <div className="controller-app">
            <Sidebar
                isSidebarOpen={isSidebarOpen}
                activeSessionID={activeSessionID ?? ""}
                setActiveSession={(id) => setActiveSessionID(id)}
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
                        />}
                </div>
                <div className="controller-right">
                    {messages && <Results results={messages.results} step_side={messages.step_side} type="STEP"/>}
                </div>
            </div>
        </div>
    );
}

export default Controller;