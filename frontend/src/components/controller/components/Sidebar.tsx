// frontend/src/components/controller/components/Sidebar.tsx

import React from "react";
import { Link } from "react-router-dom";
import { ISidebar, ISidebarData } from "../interface";
import { useCallback, useEffect, useState } from "react";
import SessionsList from "./SessionsList";
import fetchInstance from "../../../api/fetchInstance";

const Sidebar = ({
    isSidebarOpen,
    activeSessionID,
    setActiveSession,
}: ISidebar) => {
    const [data, setData] = useState<ISidebarData|null>(null);
    
    useEffect(() => {
        fetchInstance<ISidebarData>("/api/controller/sidebar", "GET")
            .then(data => {
                setActiveSession(data.session_titles.length > 0 ? data.session_titles[0].id : "")
                setData(data);
            })
    }, []);

    const onDeleteSession = useCallback((id: string) => {
        fetchInstance<ISidebarData>(`/api/controller/sessions/${id}`, "DELETE")
            .then(data => {
                setActiveSession(data.session_titles.length > 0 ? data.session_titles[0].id : "")
                setData(data);
            })
    }, [])

    const onAddSession = useCallback(() => {
        fetchInstance<ISidebarData>("/api/controller/sessions", "POST")
            .then(data => {
                setActiveSession(data.session_titles.length > 0 ? data.session_titles[0].id : "")
                setData(data);
            })
    }, [])

    if(!data) return

    return (
        <div className={`controller-sidebar ${isSidebarOpen ? 'open' : ''}`}>
            <div className="controller-sidebar-content">
                <Link to={"/"} className="controller-button">
                    ⬅ Back to Menu
                </Link>
                <select className="controller-select" value={data.models.active_model}>
                    {data.models.list.map((item, i)=>(
                        <option key={i} value={item.value}>{item.title}</option>
                    ))}
                </select>
                <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={data.temperature}
                    // onChange={(e) => onTemperatureChange(parseFloat(e.target.value))}
                    className="controller-slider"
                />
                <button className="controller-button" onClick={()=>onAddSession()}>➕ New Chat</button>
                <SessionsList 
                    session_titles={data.session_titles} 
                    active_session={activeSessionID ?? ""} 
                    onDeleteSession={(id)=>onDeleteSession(id)} 
                    onSetActiveSession={(id)=>setActiveSession(id)}
                    />
            </div>
        </div>
    )
}

export default Sidebar