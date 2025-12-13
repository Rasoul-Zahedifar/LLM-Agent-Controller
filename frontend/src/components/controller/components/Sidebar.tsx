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
  onPreferenceChange,
}: ISidebar) => {
  const [data, setData] = useState<ISidebarData | null>(null);

  const loadSidebarData = useCallback(() => {
    fetchInstance<ISidebarData>("/api/controller/sidebar", "GET")
      .then((payload) => {
        setData(payload);
        // Only set active session to first if no session is currently active
        // or if the current active session no longer exists
        if (!activeSessionID) {
          const firstId = payload?.session_titles?.length
            ? payload.session_titles[0].id
            : "";
          setActiveSession(firstId);
        } else {
          // Check if current active session still exists
          const sessionExists = payload?.session_titles?.some(
            (s) => s.id === activeSessionID
          );
          if (!sessionExists && payload?.session_titles?.length) {
            // Current session was deleted, set to first available
            setActiveSession(payload.session_titles[0].id);
          }
        }
      })
      .catch((err) => {
        console.error("Failed to load sidebar data:", err);
      });
  }, [setActiveSession, activeSessionID]);

  useEffect(() => {
    loadSidebarData();
  }, [loadSidebarData]);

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

  // Update preferences on the server
  const updatePreferences = useCallback(
    async (updates: { llm_type?: string; llm_temperature?: number; answering_mode?: string }) => {
      try {
        await fetchInstance("/api/controller/preferences", "PUT", updates);
        // Reload sidebar data to reflect the change
        loadSidebarData();
        // Notify parent component of preference change
        if (onPreferenceChange) {
          onPreferenceChange();
        }
      } catch (err) {
        console.error("Failed to update preferences:", err);
      }
    },
    [onPreferenceChange, loadSidebarData]
  );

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
      // Update on server - use llm_type to match backend schema
      updatePreferences({ llm_type: value });
    },
    [updatePreferences]
  );

  const onTemperatureChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = parseFloat(e.target.value);
      setData((prev) => (prev ? { ...prev, temperature: val } : prev));
      // Update on server
      updatePreferences({ llm_temperature: val });
    },
    [updatePreferences]
  );

  const onAnsweringModeChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const value = e.target.value;
      setData((prev) => (prev ? { ...prev, answering_mode: value } : prev));
      // Update on server
      updatePreferences({ answering_mode: value });
    },
    [updatePreferences]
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

        <label htmlFor="answering-mode-select" style={{ display: "none" }}>
          Answering mode select
        </label>
        <select
          id="answering-mode-select"
          className="controller-select"
          value={data.answering_mode || "result-only"}
          onChange={onAnsweringModeChange}
          aria-label="Choose answering mode"
        >
          <option value="result-only">Result Only</option>
          <option value="teaching">Teaching</option>
        </select>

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
