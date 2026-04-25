import React from 'react';

/**
 * StaticFlowchart — A pure SVG/HTML flowchart renderer.
 * Used in the PDF export path because React Flow relies on runtime
 * positioning, CSS variables, and canvas compositing that html2canvas
 * cannot capture. This component draws nodes and edges as plain SVG
 * so the output is deterministic and fully captured by any renderer.
 */

interface FlowNode {
  id: string;
  position: { x: number; y: number };
  // Use a loose data shape to stay compatible with XyFlow's Node<Record<string,unknown>>
  data: Record<string, unknown>;
}

interface FlowEdge {
  id: string;
  source: string;
  target: string;
}

interface StaticFlowchartProps {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

const NODE_WIDTH = 200;
const NODE_HEIGHT = 80;
const NODE_RADIUS = 12;
const HANDLE_RADIUS = 5;

export function StaticFlowchart({ nodes, edges }: StaticFlowchartProps) {
  if (!nodes || nodes.length === 0) return null;

  // Build a position lookup
  const nodeMap = new Map<string, FlowNode>();
  nodes.forEach(n => nodeMap.set(n.id, n));

  // Calculate SVG viewBox from node positions
  const padding = 40;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  nodes.forEach(n => {
    minX = Math.min(minX, n.position.x);
    minY = Math.min(minY, n.position.y);
    maxX = Math.max(maxX, n.position.x + NODE_WIDTH);
    maxY = Math.max(maxY, n.position.y + NODE_HEIGHT);
  });

  const viewBox = `${minX - padding} ${minY - padding} ${maxX - minX + padding * 2} ${maxY - minY + padding * 2}`;

  // Edge path: from right-center of source to left-center of target with arrow
  const renderEdge = (edge: FlowEdge) => {
    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    if (!src || !tgt) return null;

    const x1 = src.position.x + NODE_WIDTH;
    const y1 = src.position.y + NODE_HEIGHT / 2;
    const x2 = tgt.position.x;
    const y2 = tgt.position.y + NODE_HEIGHT / 2;

    // Smooth step path (horizontal-first for left-to-right layout)
    const midX = (x1 + x2) / 2;

    const path = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;

    return (
      <g key={edge.id}>
        <path
          d={path}
          fill="none"
          stroke="#94a3b8"
          strokeWidth="2"
          strokeLinecap="round"
          markerEnd="url(#arrowhead)"
        />
        {/* Source handle dot */}
        <circle cx={x1} cy={y1} r={HANDLE_RADIUS} fill="#94a3b8" />
      </g>
    );
  };

  // Node rendering
  const renderNode = (node: FlowNode) => {
    const x = node.position.x;
    const y = node.position.y;

    // Word-wrap the label into lines
    const maxCharsPerLine = 25;
    const label = typeof node.data.label === 'string' ? node.data.label : '';
    const role = typeof node.data.role === 'string' ? node.data.role : undefined;
    const words = label.split(' ');
    const lines: string[] = [];
    let currentLine = '';
    words.forEach(word => {
      if ((currentLine + ' ' + word).trim().length > maxCharsPerLine && currentLine) {
        lines.push(currentLine.trim());
        currentLine = word;
      } else {
        currentLine = currentLine ? currentLine + ' ' + word : word;
      }
    });
    if (currentLine) lines.push(currentLine.trim());

    const roleHeight = role ? 16 : 0;
    const textStartY = y + (NODE_HEIGHT - (lines.length * 16 + roleHeight)) / 2 + roleHeight;

    return (
      <g key={node.id}>
        {/* Node box */}
        <rect
          x={x}
          y={y}
          width={NODE_WIDTH}
          height={NODE_HEIGHT}
          rx={NODE_RADIUS}
          ry={NODE_RADIUS}
          fill="#ffffff"
          stroke="#e2e8f0"
          strokeWidth="2"
        />
        {/* Role badge */}
        {role && (
          <text
            x={x + 12}
            y={y + 16}
            fontSize="9"
            fontWeight="700"
            fill="#00858E"
            fontFamily="'Geist Variable', sans-serif"
            textAnchor="start"
          >
            {role.toUpperCase()}
          </text>
        )}
        {/* Label text lines */}
        {lines.map((line, i) => (
          <text
            key={i}
            x={x + 12}
            y={textStartY + i * 16 + 12}
            fontSize="12"
            fontWeight="600"
            fill="#002855"
            fontFamily="'Geist Variable', sans-serif"
            textAnchor="start"
          >
            {line}
          </text>
        ))}
      </g>
    );
  };

  return (
    <svg
      viewBox={viewBox}
      width="100%"
      style={{ width: '100%' }}
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMid meet"
    >
      {/* Arrow marker definition */}
      <defs>
        <marker
          id="arrowhead"
          markerWidth="10"
          markerHeight="8"
          refX="9"
          refY="4"
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <polygon points="0 0, 10 4, 0 8" fill="#94a3b8" />
        </marker>
      </defs>
      {/* Render edges first (behind nodes) */}
      {edges.map(renderEdge)}
      {/* Then nodes on top */}
      {nodes.map(renderNode)}
    </svg>
  );
}
