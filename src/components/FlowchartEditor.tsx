import React, { useCallback } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  addEdge,
  applyNodeChanges,
  applyEdgeChanges,
  Handle,
  Position,
  NodeProps,
  Node,
  Edge,
  Connection,
  MarkerType
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Button } from '@/components/ui/button';
import { Plus, Trash2 } from 'lucide-react';

export function EditableNode({ id, data, isConnectable, sourcePosition = Position.Right, targetPosition = Position.Left }: NodeProps) {
  return (
    <div className="bg-white border-2 border-[#e2e8f0] rounded-lg p-3 min-w-[180px] shadow-sm hover:border-[#00858E] transition-colors relative group">
      <Handle type="target" position={targetPosition} isConnectable={isConnectable} />
      
      {!data.readOnly && (
        <button 
          onClick={() => (data.onDelete as ((id: string) => void) | undefined)?.(id)}
          className="absolute -top-3 -right-3 bg-white border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-200 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      )}

      {data.readOnly ? (
        data.role && <div className="text-[10px] font-bold text-[#00858E] uppercase mb-1">{data.role as string}</div>
      ) : (
        <input
          value={(data.role as string) || ''}
          onChange={(e) => (data.onRoleChange as ((id: string, value: string) => void) | undefined)?.(id, e.target.value)}
          className="w-full text-[10px] font-bold text-[#00858E] uppercase mb-1 bg-transparent border-none focus:outline-none focus:bg-[#f0fdfa] rounded px-0.5 placeholder-[#94a3b8]"
          placeholder="Role (e.g. User)"
        />
      )}
      
      {data.readOnly ? (
        <div className="w-full text-sm font-medium text-[#002855] whitespace-pre-wrap break-words min-h-[60px]">{data.label as string}</div>
      ) : (
        <textarea
          value={data.label as string}
          onChange={(e) => (data.onChange as ((id: string, value: string) => void) | undefined)?.(id, e.target.value)}
          className="w-full text-sm font-medium text-[#002855] bg-transparent border-none focus:outline-none resize-none overflow-hidden min-h-[60px]"
          rows={3}
          placeholder="Enter step description..."
        />
      )}
      <Handle type="source" position={sourcePosition} isConnectable={isConnectable} />
    </div>
  );
}

const nodeTypes = { editableNode: EditableNode };

interface FlowchartEditorProps {
  nodes: Node[];
  edges: Edge[];
  onChange?: (nodes: Node[], edges: Edge[]) => void;
  readOnly?: boolean;
}

export function FlowchartEditor({ nodes, edges, onChange, readOnly }: FlowchartEditorProps) {
  const onNodesChange = useCallback(
    (changes: any) => onChange?.(applyNodeChanges(changes, nodes), edges),
    [nodes, edges, onChange]
  );

  const onEdgesChange = useCallback(
    (changes: any) => onChange?.(nodes, applyEdgeChanges(changes, edges)),
    [nodes, edges, onChange]
  );

  const onConnect = useCallback(
    (params: Connection) => onChange?.(nodes, addEdge(params, edges)),
    [nodes, edges, onChange]
  );

  const handleNodeLabelChange = useCallback((id: string, newLabel: string) => {
    const newNodes = nodes.map(n => {
      if (n.id === id) {
        return { ...n, data: { ...n.data, label: newLabel } };
      }
      return n;
    });
    onChange?.(newNodes, edges);
  }, [nodes, edges, onChange]);

  const handleNodeDelete = useCallback((id: string) => {
    const newNodes = nodes.filter(n => n.id !== id);
    const newEdges = edges.filter(e => e.source !== id && e.target !== id);
    onChange?.(newNodes, newEdges);
  }, [nodes, edges, onChange]);

  const handleNodeRoleChange = useCallback((id: string, newRole: string) => {
    const newNodes = nodes.map(n => {
      if (n.id === id) {
        return { ...n, data: { ...n.data, role: newRole } };
      }
      return n;
    });
    onChange?.(newNodes, edges);
  }, [nodes, edges, onChange]);

  const nodesWithData = nodes.map(n => ({
    ...n,
    data: {
      ...n.data,
      onChange: handleNodeLabelChange,
      onRoleChange: handleNodeRoleChange,
      onDelete: handleNodeDelete,
      readOnly
    }
  }));

  const addNode = () => {
    const newNode: Node = {
      id: `node-${Date.now()}`,
      type: 'editableNode',
      position: { x: 100, y: 100 },
      data: { label: 'New Step', role: 'User' },
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
    };
    onChange?.([...nodes, newNode], edges);
  };

  // Calculate dynamic height based on node positions
  const maxNodeY = nodes.reduce((max, node) => Math.max(max, node.position.y + 150), 0);
  const minNodeY = nodes.reduce((min, node) => Math.min(min, node.position.y), 0);
  const contentHeight = maxNodeY - minNodeY + 100;
  const containerHeight = readOnly ? Math.max(200, contentHeight) : 350;

  return (
    <div 
      className={`w-full rounded-xl relative overflow-hidden ${readOnly ? 'bg-white' : 'bg-slate-50'}`}
      style={{ height: `${containerHeight}px` }}
    >
      <ReactFlow
        nodes={nodesWithData}
        edges={edges.map(e => ({
          ...e,
          markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: '#94a3b8' },
          style: { stroke: '#94a3b8', strokeWidth: 2 },
        }))}
        onNodesChange={readOnly ? undefined : onNodesChange}
        onEdgesChange={readOnly ? undefined : onEdgesChange}
        onConnect={readOnly ? undefined : onConnect}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        nodesDraggable={!readOnly}
        nodesConnectable={!readOnly}
        elementsSelectable={!readOnly}
        panOnDrag={!readOnly}
        zoomOnScroll={!readOnly}
        zoomOnPinch={!readOnly}
        zoomOnDoubleClick={!readOnly}
        panOnScroll={false}
        preventScrolling={!readOnly}
        proOptions={{ hideAttribution: true }}
      >
        {!readOnly && <Background />}
        {!readOnly && <Controls />}
        {!readOnly && <MiniMap />}
      </ReactFlow>
      {!readOnly && (
        <div className="absolute top-4 left-4 z-10 flex gap-2">
          <Button size="sm" onClick={addNode} className="bg-white text-slate-900 hover:bg-slate-100 shadow-sm border border-slate-200">
            <Plus className="w-4 h-4 mr-2" /> Add Box
          </Button>
        </div>
      )}
    </div>
  );
}
