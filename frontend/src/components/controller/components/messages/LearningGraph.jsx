import React, { useMemo, memo, useRef, useEffect } from "react";
import ReactFlow, {
  MarkerType,
  Handle,
  Position,
} from "reactflow";
import "reactflow/dist/style.css";
import dagre from 'dagre';
import "./learningGraph.css";


const dagreGraph = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
const NODE_Width = 240;
const NODE_HEIGHT = 72;
const MIN_HEIGHT = 80;
const MAX_HEIGHT = 120;

function getGraphHeight(nodes) {
  if (!nodes.length) return MIN_HEIGHT;

  const ys = nodes.map((n) => n.position.y);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  if(maxY == minY) return MIN_HEIGHT

  return MAX_HEIGHT
}

const getLayoutedElements = (nodes, edges, direction = 'LR') => {
  dagreGraph.setGraph({ rankdir: direction });
 
  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: NODE_Width, height: NODE_HEIGHT });
  });
 
  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });
 
  dagre.layout(dagreGraph);
 
  const newNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    const newNode = {
      ...node,
      targetPosition: 'left',
      sourcePosition: 'right',
      position: {
        x: nodeWithPosition.x - NODE_Width / 2,
        y: nodeWithPosition.y - NODE_HEIGHT / 2,
      },
    };
 
    return newNode;
  });
 
  return { nodes: newNodes, edges };
};
const LearningNode = memo(({ data, isConnectable }) => {
  return (
    <>
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={isConnectable}
      />
      <div className="learning_node" onClick={data.onClick}>
        {data.title}

        <div className="hover_card">
          <strong>Description</strong>
          <p>{data.description}</p>

          <strong>Why required for next?</strong>
          <p>{data.why_required_for_next}</p>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        isConnectable={isConnectable}
      />
    </>
  );
});

const nodeTypes = { 
  learningNode: LearningNode
}

export default function LearningGraph({ graph, onNodeClick }) {
  const rfInstance = useRef(null);

  const { nodes, edges } = useMemo(() => {
    const initialNodes = graph.nodes.map((n) => ({
      id: n.id,
      type: "learningNode",
      data: {
        title: n.title,
        description: n.description,
        why_required_for_next: n.why_required_for_next,
        onClick: () => onNodeClick(n.id)
      },
      position: { x: 0, y: 0 },
    }));

    const initialEdges = graph.edges.map((e) => ({
      id: `${e.source}-${e.target}`,
      source: e.source,
      target: e.target,
      type: "smoothstep",
      animated: "true",
      markerEnd: {
        type: MarkerType.ArrowClosed,
      },
    }));
    return getLayoutedElements(initialNodes, initialEdges)
  }, [graph]);

  const graphHeight = useMemo(() => getGraphHeight(nodes), [nodes]); 

  useEffect(() => {
    if(rfInstance.current){
      rfInstance.current.fitView();
    }
  }, [nodes, rfInstance]);

  return (
    <div className="learning_graph_container" style={{height: `${graphHeight}px`}}>
      <ReactFlow
        className="graph"
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        zoomOnScroll={false}
        zoomOnPinch={false}
        zoomOnDoubleClick={false}
        panOnDrag={false}
        panOnScroll={false}
        preventScrolling={true}
        selectNodesOnDrag={false}
        selectionOnDrag={false}
        proOptions={{ hideAttribution: true }}
        onInit={(instance) => {
          rfInstance.current = instance;
        }}
        fitView
      >
      </ReactFlow>
    </div>
  );
}
