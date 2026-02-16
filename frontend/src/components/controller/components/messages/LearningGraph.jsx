// frontend/src/components/controller/components/messages/LearningGraph.jsx
import React, { useMemo, useRef, useEffect, useState, memo } from "react";
import ReactFlow, { Handle, Position, MarkerType } from "reactflow";
import "reactflow/dist/style.css";
import "./learningGraph.css";

/* HORIZONTAL GAME PATH - RESPONSIVE */
function buildHorizontalPath(nodes, edges, containerWidth) {
  const scale = Math.min(containerWidth / 1100, 1.4);

  const baseGap = 280 * scale;   // horizontal spacing responsive
  const waveY = 50 * scale;      // vertical curve responsive

  const newNodes = nodes.map((n, i) => ({
    ...n,
    position: {
      x: i * baseGap,
      y: Math.sin(i * 0.6) * waveY
    },
    sourcePosition: Position.Right,
    targetPosition: Position.Left
  }));

  return { nodes: newNodes, edges };
}

/* LEVEL NODE COMPONENT */
const LevelNode = memo(({ data }) => {
  return (
    <>
      <Handle type="target" position={Position.Left} />
      <div className={`level_node ${data.current ? "current" : ""}`}>
        {data.title}
        <div className="level_card">
          <b>Description</b>
          <br />
          {data.description}
        </div>
      </div>
      <Handle type="source" position={Position.Right} />
    </>
  );
});

const nodeTypes = { level: LevelNode };

export default function LearningGraph({ graph, onNodeClick }) {
  const rf = useRef(null);
  const containerRef = useRef(null);

  const [open, setOpen] = useState(true);
  const [containerWidth, setContainerWidth] = useState(800);

  // 🔥 CURRENT STEP STATE (clicked step becomes blue)
  const [currentStep, setCurrentStep] = useState(null);

  /* TRACK CONTAINER WIDTH FOR RESPONSIVE SCALING */
  useEffect(() => {
    function updateWidth() {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.offsetWidth);
      }
    }
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  /* AUTO-SELECT FIRST STEP INITIALLY */
  useEffect(() => {
    if (graph?.nodes?.length && currentStep === null) {
      setCurrentStep(graph.nodes[0].id);
    }
  }, [graph, currentStep]);

  /* GENERATE NODES AND EDGES */
  const { nodes, edges } = useMemo(() => {
    const n = graph.nodes.map((x) => ({
      id: x.id,
      type: "level",
      data: {
        title: x.title,
        description: x.description,
        current: currentStep === x.id // 🔥 selected = blue
      },
      position: { x: 0, y: 0 }
    }));

    const e = graph.edges.map(edge => ({
      id: edge.source + "-" + edge.target,
      source: edge.source,
      target: edge.target,
      animated: false,
      type: "smoothstep",
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: Math.max(6, containerWidth / 200),
        height: Math.max(6, containerWidth / 200)
      },
      style: {
        strokeWidth: Math.max(3, containerWidth / 170)
      }
    }));

    return buildHorizontalPath(n, e, containerWidth);
  }, [graph, containerWidth, currentStep]);

  /* FIT VIEW AFTER OPEN — prevents jump */
  useEffect(() => {
    if (!open) return;

    const t = setTimeout(() => {
      rf.current?.fitView({
        padding: 0.3,
        duration: 600
      });
    }, 350);

    return () => clearTimeout(t);
  }, [nodes, open]);

  return (
    <div className="learning_map_container" ref={containerRef}>
      <div className="learning_map_header">
        <div className="learning_map_left">
          <div className="learning_map_title">Learning Path</div>
          <div className="learning_map_sub">Follow the level journey →</div>
        </div>

        <button
          className="learning_map_toggle"
          onClick={() => setOpen(v => !v)}
        >
          {open ? "Hide" : "Show"}
        </button>
      </div>

      <div className={`map_area ${open ? "open" : "closed"}`}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          zoomOnScroll={false}
          panOnDrag={false}
          preventScrolling={true}
          proOptions={{ hideAttribution: true }}
          onInit={i => (rf.current = i)}

          /* 🔥 CLICK = SET CURRENT STEP */
          onNodeClick={(_, n) => {
            setCurrentStep(n.id);
            onNodeClick?.(n.id);
          }}

          fitView
        />
      </div>
    </div>
  );
}
