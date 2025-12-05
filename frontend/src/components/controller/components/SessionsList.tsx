import React from "react";
import { ISessionsList } from "../interface";


const SessionsList = ({
    active_session,
    session_titles,
    onDeleteSession,
    onSetActiveSession,
}: ISessionsList) => {
    return (
        <div className="controller-sessions">
            {session_titles.map((item) => (
                <div key={item.id} className={`controller-session-item ${active_session === item.id ? 'active' : ''}`}>
                    <button onClick={() => onSetActiveSession(item.id)}>{item.title}</button>
                    <button onClick={() => onDeleteSession(item.id)}>🗑️</button>
                </div>
            ))}
        </div>
    )
}

export default SessionsList;