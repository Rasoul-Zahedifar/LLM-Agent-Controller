// frontend/src/components/controller/components/sidebar/ModeSelect.tsx
import React from "react";

interface IProps {
    displayedMode: string;
    onAnsweringModeChange: (value: string) => void;
    disabled?: boolean;
}

const ModeSelect = ({
    displayedMode,
    onAnsweringModeChange,
    disabled = false,
}: IProps) => {
    return (
        <>
            <label htmlFor="answering-mode-select" style={{ display: "none" }}>
                Answering mode select
            </label>
            <select
                id="answering-mode-select"
                className="controller-select"
                value={displayedMode}
                onChange={(e) => onAnsweringModeChange(e.target.value)}
                aria-label="Choose answering mode"
                disabled={disabled}
            >
                <option value="result-only">Result Only</option>
                <option value="teaching">Teaching</option>
            </select>
        </>
    )
}

export default ModeSelect;