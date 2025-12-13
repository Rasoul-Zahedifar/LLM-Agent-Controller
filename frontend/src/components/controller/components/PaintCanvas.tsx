// frontend/src/components/controller/components/PaintCanvas.tsx

import React, { useRef, useEffect, useState, useCallback } from "react";
import "./PaintCanvas.css";

interface PaintCanvasProps {
    onSave: (imageDataUrl: string) => void;
    onClose: () => void;
}

const PaintCanvas: React.FC<PaintCanvasProps> = ({ onSave, onClose }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [color, setColor] = useState("#000000");
    const [brushSize, setBrushSize] = useState(3);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Set canvas size
        canvas.width = 800;
        canvas.height = 600;

        // Set default drawing style
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = color;
        ctx.lineWidth = brushSize;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
    }, []);

    const startDrawing = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.beginPath();
        ctx.moveTo(x, y);
        setIsDrawing(true);
    }, []);

    const draw = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!isDrawing) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.lineTo(x, y);
        ctx.stroke();
    }, [isDrawing, color, brushSize]);

    const stopDrawing = useCallback(() => {
        setIsDrawing(false);
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.strokeStyle = color;
        ctx.lineWidth = brushSize;
    }, [color, brushSize]);

    const clearCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }, []);

    const handleSave = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const imageDataUrl = canvas.toDataURL("image/png");
        onSave(imageDataUrl);
    }, [onSave]);

    const colors = [
        "#000000", "#FFFFFF", "#FF0000", "#00FF00", "#0000FF",
        "#FFFF00", "#FF00FF", "#00FFFF", "#FFA500", "#800080"
    ];

    return (
        <div className="paint-canvas-overlay">
            <div className="paint-canvas-modal">
                <div className="paint-canvas-header">
                    <h2>Draw or Write Your Question</h2>
                    <button className="paint-canvas-close" onClick={onClose}>×</button>
                </div>
                <div className="paint-canvas-toolbar">
                    <div className="paint-tool-group">
                        <label>Color:</label>
                        <div className="paint-color-selector">
                            {colors.map((c) => (
                                <button
                                    key={c}
                                    className={`paint-color-btn ${color === c ? 'active' : ''}`}
                                    style={{ backgroundColor: c }}
                                    onClick={() => setColor(c)}
                                    title={c}
                                />
                            ))}
                            <input
                                type="color"
                                value={color}
                                onChange={(e) => setColor(e.target.value)}
                                className="paint-color-input"
                                title="Custom Color"
                            />
                        </div>
                    </div>
                    <div className="paint-tool-group">
                        <label>Brush Size:</label>
                        <input
                            type="range"
                            min="1"
                            max="20"
                            value={brushSize}
                            onChange={(e) => setBrushSize(Number(e.target.value))}
                            className="paint-brush-slider"
                        />
                        <span className="paint-brush-size">{brushSize}px</span>
                    </div>
                    <button className="paint-clear-btn" onClick={clearCanvas}>
                        Clear
                    </button>
                </div>
                <div className="paint-canvas-container">
                    <canvas
                        ref={canvasRef}
                        className="paint-canvas"
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                    />
                </div>
                <div className="paint-canvas-footer">
                    <button className="paint-cancel-btn" onClick={onClose}>
                        Cancel
                    </button>
                    <button className="paint-save-btn" onClick={handleSave}>
                        Send Question
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PaintCanvas;

