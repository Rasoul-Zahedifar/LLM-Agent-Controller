// frontend/src/components/controller/Controller.tsx

import React, { useCallback, useEffect, useState } from "react";
import Sidebar from "./components/sidebar/Sidebar";
import "./controller.css"
import Messages from "./components/messages/Messages";
import fetchInstance from "../../api/fetchInstance";
import { ISidebarData } from "./interface";

interface ControllerProps {
    drawerMode?: boolean;
}

const Controller = ({ drawerMode = false }: ControllerProps) => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [data, setData] = useState<ISidebarData | null>(null);
    // Shared state for drawer mode to fix session clicking
    const [drawerActiveSessionID, setDrawerActiveSessionID] = useState<string>("");

    const loadSidebarData = useCallback(() => {
        fetchInstance<ISidebarData>("/api/controller/sidebar", "GET")
            .then((payload) => setData(payload))
    }, []);

    useEffect(() => {
        loadSidebarData();
    }, []);

    return (
        <div className="controller-app">
            <Sidebar 
                open={isSidebarOpen}
                data={data}
                setData={setData}
                loadSidebarData={loadSidebarData}
                drawerMode={drawerMode}
                drawerActiveSessionID={drawerActiveSessionID}
                setDrawerActiveSessionID={setDrawerActiveSessionID}/>
            <div className="controller-main">
                <button className="controller-toggle-sidebar" onClick={() => setIsSidebarOpen(prev => !prev)}>
                    {isSidebarOpen ? '◄' : '☰'}
                </button>
                <Messages 
                    loadSidebarData={loadSidebarData} 
                    drawerMode={drawerMode}
                    drawerActiveSessionID={drawerActiveSessionID}
                    setDrawerActiveSessionID={setDrawerActiveSessionID}/>
            </div>
        </div>
    );
}

export default Controller;