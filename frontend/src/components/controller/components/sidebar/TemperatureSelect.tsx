// frontend/src/components/controller/components/sidebar/TemperatureSelect.tsx
import React, { useEffect, useState } from "react";
import { ISidebarData } from "../../interface"
import { useDebounce } from "../../../../hooks/useDebouncedValue";

interface IProps {
  data: ISidebarData;
  onTemperatureChange: (value: number) => void
}

const TemperatureSelect = ({
  data,
  onTemperatureChange
}: IProps) => {
  const [temperature, setTemperature] = useState<number>(data.temperature);
  const debouncedValue = useDebounce(temperature);

  useEffect(() => {
    onTemperatureChange(temperature)
  }, [debouncedValue])

  return (
    <div>
      <label htmlFor="temperature-range" style={{ fontSize: 12 }}>
        Temperature: {data.temperature}
      </label>
      <input
        id="temperature-range"
        type="range"
        min={0}
        max={1}
        step={0.1}
        value={temperature}
        onChange={(e) => setTemperature(parseFloat(e.target.value))}
        className="controller-slider"
        aria-label="Temperature"
      />
    </div>
  )
}

export default TemperatureSelect