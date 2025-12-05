// frontend/src/components/controller/components/Sidebar.tsx

import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ISidebar, ISidebarData } from "../interface";
import SessionsList from "./SessionsList";
import fetchInstance from "../../../api/fetchInstance";

const Sidebar = ({
  isSidebarOpen,
  activeSessionID,
  setActiveSession,
}: ISidebar) => {
  const [data, setData] = useState<ISidebarData | null>(null);

  useEffect(() => {
    fetchInstance<ISidebarData>("/api/controller/sidebar", "GET")
      .then((payload) => {
        const firstId = payload?.session_titles?.length
          ? payload.session_titles[0].id
          : "";
        setActiveSession(firstId);
        setData(payload);
      })
      .catch((err) => {
        console.error("Failed to load sidebar data:", err);
      });
  }, [setActiveSession]);

  const onDeleteSession = useCallback(
    (id: string) => {
      fetchInstance<ISidebarData>(`/api/controller/sessions/${id}`, "DELETE")
        .then((payload) => {
          const firstId = payload?.session_titles?.length
            ? payload.session_titles[0].id
            : "";
          setActiveSession(firstId);
          setData(payload);
        })
        .catch((err) => {
          console.error("Failed to delete session:", err);
        });
    },
    [setActiveSession]
  );

  const onAddSession = useCallback(() => {
    fetchInstance<ISidebarData>("/api/controller/sessions", "POST")
      .then((payload) => {
        const firstId = payload?.session_titles?.length
          ? payload.session_titles[0].id
          : "";
        setActiveSession(firstId);
        setData(payload);
      })
      .catch((err) => {
        console.error("Failed to add session:", err);
      });
  }, [setActiveSession]);

  // handle model change locally; consider POSTing to server if necessary
  const onModelChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const value = e.target.value;
      setData((prev) =>
        prev
          ? {
              ...prev,
              models: { ...prev.models, active_model: value },
            }
          : prev
      );
    },
    []
  );

  const onTemperatureChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = parseFloat(e.target.value);
      setData((prev) => (prev ? { ...prev, temperature: val } : prev));
    },
    []
  );

  if (!data) return null;

  return (
    <div className={`controller-sidebar ${isSidebarOpen ? "open" : ""}`}>
      <div className="controller-sidebar-content">
        <Link to={"/"} className="controller-button" aria-label="Back to Menu">
          ⬅ Back to Menu
        </Link>

        <label htmlFor="model-select" style={{ display: "none" }}>
          Model select
        </label>
        <select
          id="model-select"
          className="controller-select"
          value={data.models.active_model}
          onChange={onModelChange}
          aria-label="Choose model"
        >
          {data.models.list.map((item, i) => (
            <option key={i} value={item.value}>
              {item.title}
            </option>
          ))}
        </select>

        <div>
          <label htmlFor="temperature-range" style={{ fontSize: 12 }}>
            Temperature: {data.temperature}
          </label>
          <input
            id="temperature-range"
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={String(data.temperature)}
            onChange={onTemperatureChange}
            className="controller-slider"
            aria-label="Temperature"
          />
        </div>

        <button
          className="controller-button"
          onClick={onAddSession}
          aria-label="Create new chat"
        >
          ➕ New Chat
        </button>

        <SessionsList
          session_titles={data.session_titles}
          active_session={activeSessionID ?? ""}
          onDeleteSession={(id) => onDeleteSession(id)}
          onSetActiveSession={(id) => setActiveSession(id)}
        />
      </div>
    </div>
  );
};

export default Sidebar;
