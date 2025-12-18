import { ISidebarData } from "../../interface";

interface IProps {
    data: ISidebarData;
    onAnsweringModeChange: (value: string) => void
}

const ModeSelect = ({
    data,
    onAnsweringModeChange
}: IProps) => {
    return (
        <>
            <label htmlFor="answering-mode-select" style={{ display: "none" }}>
                Answering mode select
            </label>
            <select
                id="answering-mode-select"
                className="controller-select"
                value={data.answering_mode || "result-only"}
                onChange={(e) => onAnsweringModeChange(e.target.value)}
                aria-label="Choose answering mode"
            >
                <option value="result-only">Result Only</option>
                <option value="teaching">Teaching</option>
            </select>
        </>
    )
}

export default ModeSelect;