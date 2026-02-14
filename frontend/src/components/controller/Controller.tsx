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
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [data, setData] = useState<ISidebarData | null>(null);

  // drawer shared state
  const [drawerActiveSessionID, setDrawerActiveSessionID] = useState<string>("");

  const loadSidebarData = useCallback(() => {
    fetchInstance<ISidebarData>("/api/controller/sidebar", "GET")
      .then((payload) => setData(payload));
  }, []);

  useEffect(() => {
    loadSidebarData();
  }, []);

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
      <div className="controller-main">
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
