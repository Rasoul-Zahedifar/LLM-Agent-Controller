// frontend/src/components/controller/components/sidebar/Sidebar.tsx
import React, { Dispatch, SetStateAction, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ISidebarData } from "../../interface";
import SessionsList from "./SessionsList";
import UserPreferences from "./UserPreferences";
import { useActiveSessionID } from "../../useActiveSessionID";
import fetchInstance from "../../../../api/fetchInstance";

interface IProps {
  open: boolean;
  setOpen: (v: boolean) => void;
  loadSidebarData: () => void;
  data: ISidebarData | null;
  setData: Dispatch<SetStateAction<ISidebarData | null>>;
  drawerMode?: boolean;
  drawerActiveSessionID?: string;
  setDrawerActiveSessionID?: (id: string) => void;
  activeSessionMode: string | null;
  setActiveSessionMode: (mode: string | null) => void;
  sessionStarted: boolean;
}

const Sidebar = ({
  open,
  setOpen,
  loadSidebarData,
  data,
  setData,
  drawerMode = false,
  drawerActiveSessionID,
  setDrawerActiveSessionID,
  activeSessionMode,
  setActiveSessionMode,
  sessionStarted,
}: IProps) => {

  const navigate = useNavigate(); // ✅ correct place for hook

  const { activeSessionID, setActiveSessionID } = useActiveSessionID({
    drawerMode,
    drawerActiveSessionID,
    setDrawerActiveSessionID
  });

  // ➕ NEW CHAT (keeps current dropdown choice as the new session's mode)
  const onAddSession = useCallback(() => {
    fetchInstance<ISidebarData>("/api/controller/sessions", "POST")
      .then((payload) => {
        const firstId = payload?.session_titles?.length
          ? payload.session_titles[0].id
          : "";

        setActiveSessionID(firstId);
        setData(payload);
        // New session was created with current preference; show that mode in dropdown
        setActiveSessionMode(payload?.answering_mode ?? data?.answering_mode ?? "result-only");

        // don't reopen sidebar if collapsed
        if (open) setOpen(true);
      });
  }, [setActiveSessionID, setData, setOpen, open, setActiveSessionMode, data?.answering_mode]);

  // 🗑 DELETE CHAT
  const onDeleteSession = useCallback((id: string) => {
    fetchInstance<ISidebarData>(`/api/controller/sessions/${id}`, "DELETE")
      .then((payload) => {
        if (id === activeSessionID) {
          setActiveSessionID("");
          setActiveSessionMode(null);
        }
        setData(payload);
      });
  }, [activeSessionID, setActiveSessionID, setData, setActiveSessionMode]);

  return (
    <>
      {/* COLLAPSED SIDEBAR */}
      {!open && (
        <div className="controller-sidebar-collapsed">

          {/* open sidebar */}
          <button
            className="icon-btn"
            title="Open sidebar"
            onClick={() => setOpen(true)}
          >
            ☰
          </button>

          {/* new chat */}
          <button
            className="icon-btn"
            title="New chat"
            onClick={onAddSession}
          >
            ＋
          </button>

          {/* back to menu */}
          <Link to="/" className="icon-btn" title="Back to menu">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M15 18l-6-6 6-6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>

        </div>
      )}

      {/* FULL SIDEBAR */}
      <div className={`controller-sidebar ${open ? "open" : "closed"}`}>
        <div className="controller-sidebar-content">

          {/* TOP BAR */}
          <div className="sidebar-top">

            {/* LEFT: back to menu */}
            <button
              className="back-menu-btn"
              onClick={() => navigate("/")}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M15 18l-6-6 6-6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Back to menu
            </button>

            {/* RIGHT: close sidebar */}
            <button
              className="icon-btn"
              title="Close sidebar"
              onClick={() => setOpen(false)}
            >
              ✕
            </button>

          </div>

          {/* USER PREFS */}
          {data && (
            <UserPreferences
              setData={setData}
              data={data}
              onPreferenceChange={() => loadSidebarData()}
              activeSessionMode={activeSessionMode}
              sessionStarted={sessionStarted}
            />
          )}

          {/* NEW CHAT BUTTON */}
          <button
            className="controller-button"
            onClick={onAddSession}
          >
            ➕ New Chat
          </button>

          {/* SESSIONS */}
          {data && (
            <SessionsList
              session_titles={data.session_titles}
              onDeleteSession={(id) => onDeleteSession(id)}
              drawerMode={drawerMode}
              drawerActiveSessionID={drawerActiveSessionID}
              setDrawerActiveSessionID={setDrawerActiveSessionID}
            />
          )}

        </div>
      </div>
    </>
  );
};

export default Sidebar;
