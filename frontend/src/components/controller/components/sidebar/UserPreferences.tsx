// frontend/src/components/controller/components/sidebar/UserPreferences.tsx
import React, { useCallback } from "react";
import ModelSelect from "./ModelSelect"
import ModeSelect from "./ModeSelect"
import TemperatureSelect from "./TemperatureSelect"
import fetchInstance from "../../../../api/fetchInstance";
import { IPreferences, ISidebarData } from "../../interface";

interface IProps {
    onPreferenceChange?: (pref: IPreferences) => void;
    data: ISidebarData;
    setData: React.Dispatch<React.SetStateAction<ISidebarData | null>>;
    /** When set, dropdown shows this (session's mode); otherwise shows data.answering_mode */
    activeSessionMode?: string | null;
    /** When true, session has messages and dropdown is locked to session mode */
    sessionStarted?: boolean;
}

const UserPreferences = ({
    data,
    setData,
    onPreferenceChange,
    activeSessionMode = null,
    sessionStarted = false,
}: IProps) => {
    const displayedMode = sessionStarted
        ? (activeSessionMode ?? data.answering_mode ?? "result-only")
        : (data.answering_mode ?? "result-only");
    const updatePreferences = useCallback((updates: Partial<IPreferences>) => {
            fetchInstance<IPreferences>("/api/controller/preferences", "PUT", updates)
                .then((pref)=>{
                    onPreferenceChange && onPreferenceChange(pref);
                })
                .catch((err) => {
                    console.error("Failed to update preferences:", err);
                })
        }, []);

    const onTemperatureChange = useCallback((value: number) => {
        setData((prev) => (prev ? { ...prev, temperature: value } : prev));
        updatePreferences({ llm_temperature: value });
    }, []);

    const onAnsweringModeChange = useCallback((value: string) => {
        setData((prev) => (prev ? { ...prev, answering_mode: value } : prev));
        updatePreferences({ answering_mode: value });
    }, []);

    const onModelChange = useCallback((value: string) => {
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  models: { ...prev.models, active_model: value },
                }
              : prev
          );
          updatePreferences({ llm_type: value });
        }, []);
    
    return(
        <>
            <ModelSelect data={data} onModelChange={onModelChange}/>
            <TemperatureSelect data={data} onTemperatureChange={onTemperatureChange}/>
            <ModeSelect displayedMode={displayedMode} onAnsweringModeChange={onAnsweringModeChange} disabled={sessionStarted}/>
        </>
    )
}

export default UserPreferences;