// frontend/src/components/controller/components/Sidebar.tsx

import React, { Dispatch, SetStateAction, useCallback } from "react";
import { Link } from "react-router-dom";
import { ISidebarData } from "../../interface";
import SessionsList from "./SessionsList";
import UserPreferences from "./UserPreferences";
import { useActiveSessionID } from "../../useActiveSessionID";
import fetchInstance from "../../../../api/fetchInstance";

interface IProps {
  open: boolean
  loadSidebarData: () => void
  data: ISidebarData | null
  setData: Dispatch<SetStateAction<ISidebarData | null>>
  drawerMode?: boolean
  drawerActiveSessionID?: string
  setDrawerActiveSessionID?: (id: string) => void
}

const Sidebar = ({
  open,
  loadSidebarData,
  data,
  setData,
  drawerMode = false,
  drawerActiveSessionID,
  setDrawerActiveSessionID
}: IProps) => {
  const {activeSessionID, setActiveSessionID} = useActiveSessionID({
    drawerMode,
    drawerActiveSessionID,
    setDrawerActiveSessionID
  });
  

  const onAddSession = useCallback(() => {
    fetchInstance<ISidebarData>("/api/controller/sessions", "POST")
    .then((payload) => {
        const firstId = payload?.session_titles?.length
        ? payload.session_titles[0].id
        : "";
        setActiveSessionID(firstId);
        setData(payload);
    })
  }, [setActiveSessionID, setData]); 
  
  const onDeleteSession = useCallback((id: string) => {
    fetchInstance<ISidebarData>(`/api/controller/sessions/${id}`, "DELETE")
        .then((payload) => {
        if(id == activeSessionID){
            setActiveSessionID("")
        }
        setData(payload);
        })
  }, [activeSessionID, setActiveSessionID, setData]);

  return (
    <div className={`controller-sidebar ${open ? "open" : ""}`}>
      <div className="controller-sidebar-content">
        <Link to={"/"} className="controller-button" aria-label="Back to Menu">
          ⬅ Back to Menu
        </Link>

        {data && <UserPreferences 
          setData={setData}
          data={data}
          onPreferenceChange={() => loadSidebarData()}
          />}

        <button
          className="controller-button"
          onClick={onAddSession}
          aria-label="Create new chat"
        >
          ➕ New Chat
        </button>

        {data && <SessionsList
          session_titles={data.session_titles}
          onDeleteSession={(id) => onDeleteSession(id)}
          drawerMode={drawerMode}
          drawerActiveSessionID={drawerActiveSessionID}
          setDrawerActiveSessionID={setDrawerActiveSessionID}
        />}
      </div>
    </div>
  );
};

export default Sidebar;
