import React from "react";
import { useActiveSessionID } from "../../useActiveSessionID";
import { ISidebarData } from "../../interface";

interface IProps {
    session_titles: ISidebarData["session_titles"];
    onDeleteSession: (id: string) => void;
    drawerMode?: boolean;
}

const SessionsList = ({
    session_titles,
    onDeleteSession,
    drawerMode = false
}: IProps) => {
    const {activeSessionID, setActiveSessionID} = useActiveSessionID(drawerMode);

    return (
        <div className="controller-sessions">
            {session_titles.map((item) => (
                <div key={item.id} className={`controller-session-item ${activeSessionID === item.id ? 'active' : ''}`}>
                    <button onClick={() => setActiveSessionID(item.id)}>{item.title}</button>
                    <button onClick={() => onDeleteSession(item.id)}>🗑️</button>
                </div>
            ))}
        </div>
    )
}

export default SessionsList;