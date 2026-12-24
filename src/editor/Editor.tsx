import { Button, Dialog, DialogButtons } from "@aerogel/ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  addEdge,
  Background,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type NodeChange,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { findCapsMismatch } from "./caps";
import { GStreamerFlowNode } from "./GStreamerFlowNode.tsx";
import {
  buildPipeline,
  createFlowNode,
  findPadForHandle,
  instantiatePadId,
  isRequestPad,
  type EditorContext,
  type FlowNode,
  type PresetNodeSpec,
} from "./logic";
import type { GsElementInfo, GsPadInfo } from "../types";
import styles from "./Editor.module.css";

function firstPadId(pads: GsPadInfo[]): string | null {
  if (pads.length === 0) return null;
  const pad = pads[0];
  if (isRequestPad(pad)) return instantiatePadId(pad.name ?? "pad_%u", 0);
  return pad.name ?? null;
}

interface EditorProps {
  elements: GsElementInfo[];
  onReady: (context: EditorContext | null) => void;
}

type PendingConn = {
  connection: Connection;
  reason: string;
  converters: GsElementInfo[];
};

// From one node to the next, enough for a node and its connection.
const COLUMN_WIDTH = 320;

const nodeTypes: NodeTypes = {
  gstreamer: GStreamerFlowNode,
};

function FlowCanvas({ elements, onReady }: EditorProps) {
  const [nodes, setNodes, onNodesChangeBase] = useNodesState<FlowNode>([]);
  const [edges, setEdges, onEdgesChangeBase] = useEdgesState<Edge>([]);
  const [pendingConn, setPendingConn] = useState<PendingConn | null>(null);
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  const nextOffsetRef = useRef(0);
  const reactFlow = useReactFlow<FlowNode, Edge>();

  useEffect(() => { nodesRef.current = nodes; }, [nodes]);
  useEffect(() => { edgesRef.current = edges; }, [edges]);

  const onNodesChange = (changes: NodeChange<FlowNode>[]) => onNodesChangeBase(changes);
  const onEdgesChange = (changes: EdgeChange<Edge>[]) => onEdgesChangeBase(changes);

  const bumpInstancePad = useCallback((nodeId: string, templatePadName: string) => {
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id !== nodeId) return n;
        const current = n.data.instancePads[templatePadName] ?? 0;
        return {
          ...n,
          data: { ...n.data, instancePads: { ...n.data.instancePads, [templatePadName]: current + 1 } },
        };
      }),
    );
  }, [setNodes]);

  const commitConnection = useCallback((connection: Connection) => {
    setEdges((cur) => addEdge({ ...connection, animated: true }, cur));

    const srcNode = nodesRef.current.find((n) => n.id === connection.source);
    const tgtNode = nodesRef.current.find((n) => n.id === connection.target);

    if (srcNode && connection.sourceHandle) {
      const pad = findPadForHandle(srcNode.data.elementInfo.outputPads ?? [], connection.sourceHandle);
      if (pad && isRequestPad(pad)) bumpInstancePad(connection.source!, pad.name ?? "");
    }
    if (tgtNode && connection.targetHandle) {
      const pad = findPadForHandle(tgtNode.data.elementInfo.inputPads ?? [], connection.targetHandle);
      if (pad && isRequestPad(pad)) bumpInstancePad(connection.target!, pad.name ?? "");
    }
  }, [setEdges, bumpInstancePad]);

  const onConnect = useCallback((connection: Connection) => {
    const srcNode = nodesRef.current.find((n) => n.id === connection.source);
    const tgtNode = nodesRef.current.find((n) => n.id === connection.target);

    if (!srcNode || !tgtNode) { commitConnection(connection); return; }

    const srcPad = findPadForHandle(srcNode.data.elementInfo.outputPads ?? [], connection.sourceHandle ?? "");
    const tgtPad = findPadForHandle(tgtNode.data.elementInfo.inputPads ?? [], connection.targetHandle ?? "");

    const mismatch = findCapsMismatch(srcPad?.caps ?? [], tgtPad?.caps ?? []);
    if (!mismatch) { commitConnection(connection); return; }

    const converters = mismatch.converters.map((name) => elements.find((el) => el.name === name));
    setPendingConn({
      connection,
      reason: mismatch.reason,
      // Only useful if GStreamer has all of them installed.
      converters: converters.every((el) => el !== undefined) ? converters : [],
    });
  }, [commitConnection, elements]);

  const insertConverters = useCallback(() => {
    if (!pendingConn) return;
    setPendingConn(null);
    const { connection, converters } = pendingConn;
    const srcNode = nodesRef.current.find((n) => n.id === connection.source);
    const tgtNode = nodesRef.current.find((n) => n.id === connection.target);
    if (!srcNode || !tgtNode) return;

    // Spread them evenly between the two nodes, first moving the target and what is right of it
    // along if there is no room.
    const steps = converters.length + 1;
    const from = srcNode.position;
    const to = tgtNode.position;
    const shift = Math.max(0, COLUMN_WIDTH * steps - (to.x - from.x));
    const added = converters.map((element, i) =>
      createFlowNode(element, {
        x: from.x + ((to.x + shift - from.x) * (i + 1)) / steps,
        y: from.y + ((to.y - from.y) * (i + 1)) / steps,
      }),
    );
    setNodes((nds) => [
      ...nds.map((n) =>
        n.id !== srcNode.id && n.position.x >= to.x
          ? { ...n, position: { ...n.position, x: n.position.x + shift } }
          : n,
      ),
      ...added,
    ]);

    let { source, sourceHandle } = connection;
    for (const node of added) {
      const { inputPads, outputPads } = node.data.elementInfo;
      commitConnection({ source, sourceHandle, target: node.id, targetHandle: firstPadId(inputPads) });
      source = node.id;
      sourceHandle = firstPadId(outputPads);
    }
    commitConnection({ ...connection, source, sourceHandle });
  }, [pendingConn, setNodes, commitConnection]);

  const editorContext = useMemo<EditorContext>(() => ({
    addGsNode: (element: GsElementInfo) => {
      const index = nextOffsetRef.current++;
      const position = reactFlow.screenToFlowPosition({
        x: 420 + (index % 4) * 40,
        y: 160 + Math.floor(index / 4) * 40,
      });
      setNodes((cur) => [...cur, createFlowNode(element, position)]);
      requestAnimationFrame(() => { void reactFlow.fitView({ padding: 0.2, duration: 250 }); });
    },
    loadPreset: (specs: PresetNodeSpec[], edgePairs: Array<[number, number]>) => {
      const newNodes = specs.map((spec) => {
        const node = createFlowNode(spec.element, spec.position);
        if (spec.properties) node.data.properties = spec.properties;
        return node;
      });
      const newEdges: Edge[] = edgePairs.map(([si, ti]) => {
        const srcPads = newNodes[si].data.elementInfo.outputPads ?? [];
        const tgtPads = newNodes[ti].data.elementInfo.inputPads ?? [];
        const srcHandle = firstPadId(srcPads);
        const tgtHandle = firstPadId(tgtPads);
        return {
          id: crypto.randomUUID(),
          source: newNodes[si].id,
          target: newNodes[ti].id,
          sourceHandle: srcHandle,
          targetHandle: tgtHandle,
          animated: true,
        };
      });
      setNodes((cur) => [...cur, ...newNodes]);
      setEdges((cur) => [...cur, ...newEdges]);
      requestAnimationFrame(() => { void reactFlow.fitView({ padding: 0.2, duration: 250 }); });
    },
    generatePipeline: () => buildPipeline(nodesRef.current, edgesRef.current),
  }), [reactFlow, setEdges, setNodes]);

  useEffect(() => {
    onReady(editorContext);
    return () => { onReady(null); };
  }, [editorContext, onReady]);

  useEffect(() => {
    if (nodes.length > 0) {
      requestAnimationFrame(() => { void reactFlow.fitView({ padding: 0.2, duration: 250 }); });
    }
  }, [nodes.length, reactFlow]);

  return (
    <div class={styles.shell}>
      <ReactFlow
        colorMode="dark"
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        fitView
        deleteKeyCode={["Backspace", "Delete"]}
        connectionMode={ConnectionMode.Strict}
        proOptions={{ hideAttribution: true }}
        className={styles.flow}
      >
        <Background gap={24} size={1.5} color="rgba(148, 163, 184, 0.12)" />
        <MiniMap pannable zoomable />
        <Controls />
      </ReactFlow>

      <Dialog
        open={pendingConn !== null}
        onOpenChange={(open) => {
          if (!open) setPendingConn(null);
        }}
        title="Incompatible Caps"
        class={styles.dialog}
      >
        {pendingConn && (
          <>
            <div class={styles.reason}>{pendingConn.reason}</div>
            {pendingConn.converters.length > 0 && (
              <>
                <div class={styles.label}>Insert converter</div>
                <div class={styles.suggestions}>
                  <Button variant="primary" onClick={insertConverters}>
                    {pendingConn.converters.map((el) => el.name).join(" + ")}
                  </Button>
                </div>
              </>
            )}
            <DialogButtons>
              <Button onClick={() => { commitConnection(pendingConn.connection); setPendingConn(null); }}>
                Connect anyway
              </Button>
              <Button variant="danger" onClick={() => setPendingConn(null)}>
                Cancel
              </Button>
            </DialogButtons>
          </>
        )}
      </Dialog>
    </div>
  );
}

export function Editor(props: EditorProps) {
  return (
    <ReactFlowProvider>
      <FlowCanvas {...props} />
    </ReactFlowProvider>
  );
}
