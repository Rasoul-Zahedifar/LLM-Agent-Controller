// frontend/src/components/controller/components/sidebar/ModelSelect.tsx
import React from "react";
import { ISidebarData } from "../../interface";

interface IProps {
    data: ISidebarData;
    onModelChange: (value: string) => void;
}

const ModelSelect = ({
    data,
    onModelChange
}: IProps) => {
    return (
        <>
            <label htmlFor="model-select" style={{ display: "none" }}>
                Model select
            </label>
            <select
                id="model-select"
                className="controller-select"
                value={data.models.active_model}
                onChange={(e) => onModelChange(e.target.value)}
                aria-label="Choose model"
                >
                {data.models.list.map((item, i) => (
                    <option key={i} value={item.value}>
                    {item.title}
                    </option>
                ))}
            </select>
        </>
    )
}

export default ModelSelect;