// frontend/src/components/controller/components/sidebar/SessionsList.tsx
import React from "react";
import { useActiveSessionID } from "../../useActiveSessionID";
import { ISidebarData } from "../../interface";

interface IProps {
    session_titles: ISidebarData["session_titles"];
    onDeleteSession: (id: string) => void;
    drawerMode?: boolean;
    drawerActiveSessionID?: string;
    setDrawerActiveSessionID?: (id: string) => void;
}

const SessionsList = ({
    session_titles,
    onDeleteSession,
    drawerMode = false,
    drawerActiveSessionID,
    setDrawerActiveSessionID
}: IProps) => {
    const {activeSessionID, setActiveSessionID} = useActiveSessionID({
        drawerMode,
        drawerActiveSessionID,
        setDrawerActiveSessionID
    });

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