// frontend/src/components/controller/Controller.tsx

import React, { useCallback, useEffect, useState } from "react";
import Sidebar from "./components/sidebar/Sidebar";
import "./controller.css";
import Messages from "./components/messages/Messages";
import fetchInstance from "../../api/fetchInstance";
import { ISidebarData } from "./interface";

interface ControllerProps {
  drawerMode?: boolean;
}

const Controller = ({ drawerMode = false }: ControllerProps) => {
  // Sidebar state
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  // Sidebar data
  const [data, setData] = useState<ISidebarData | null>(null);

  // drawer shared state
  const [drawerActiveSessionID, setDrawerActiveSessionID] = useState<string>("");

  // Load sidebar data
  const loadSidebarData = useCallback(() => {
    fetchInstance<ISidebarData>("/api/controller/sidebar", "GET")
      .then((payload) => setData(payload));
  }, []);

  useEffect(() => {
    loadSidebarData();
  }, [loadSidebarData]);

  // Determine margin for main content based on sidebar state
  const getMainMargin = () => {
    if (isSidebarOpen) return 300; // full sidebar width
    if (!isSidebarOpen) return 56; // collapsed sidebar width
    return 0; // fallback (should not occur)
  };

  return (
    <div className="controller-app">
      
      {/* SIDEBAR */}
      <Sidebar
        open={isSidebarOpen}
        setOpen={setIsSidebarOpen}
        data={data}
        setData={setData}
        loadSidebarData={loadSidebarData}
        drawerMode={drawerMode}
        drawerActiveSessionID={drawerActiveSessionID}
        setDrawerActiveSessionID={setDrawerActiveSessionID}
      />

      {/* MAIN CHAT */}
      <div
        className="controller-main"
        style={{
          marginLeft: getMainMargin(),
          transition: "margin-left 0.28s cubic-bezier(0.4,0,0.2,1)"
        }}
      >
        <Messages
          loadSidebarData={loadSidebarData}
          drawerMode={drawerMode}
          drawerActiveSessionID={drawerActiveSessionID}
          setDrawerActiveSessionID={setDrawerActiveSessionID}
        />
      </div>
    </div>
  );
};

export default Controller;
