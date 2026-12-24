import { cx, Input, Select, TreeBranch as UiTreeBranch } from "@aerogel/ui";
import { useState, useMemo } from "preact/hooks";
import type { GsElementInfo } from "../types";
import { type EditorContext } from "../editor/logic";
import styles from "./Sidebar.module.css";

interface SidebarProps {
  elements: GsElementInfo[];
  onAddNode: (element: GsElementInfo) => void;
  editorContext: EditorContext | null;
}

// ── Tree ─────────────────────────────────────────────────────────────────────

type TreeNodeType = { children: Record<string, TreeNodeType>; elements: GsElementInfo[] };

function buildTree(elements: GsElementInfo[]): TreeNodeType {
  const root: TreeNodeType = { children: {}, elements: [] };
  for (const el of elements) {
    const parts = (el.class || "Uncategorized").split("/").filter(Boolean);
    let node = root;
    for (const part of parts) {
      node.children[part] ??= { children: {}, elements: [] };
      node = node.children[part];
    }
    node.elements.push(el);
  }
  return root;
}

function countElements(node: TreeNodeType): number {
  return node.elements.length +
    Object.values(node.children).reduce((sum, c) => sum + countElements(c), 0);
}

interface TreeBranchProps {
  label: string;
  node: TreeNodeType;
  path: string;
  expandedPaths: Set<string>;
  onToggle: (path: string) => void;
  onAddNode: (el: GsElementInfo) => void;
}

function TreeBranch({ label, node, path, expandedPaths, onToggle, onAddNode }: TreeBranchProps) {
  const isExpanded = expandedPaths.has(path);
  return (
    <UiTreeBranch
      label={label}
      expanded={isExpanded}
      onToggle={() => onToggle(path)}
      badge={<span class={styles.count}>{countElements(node)}</span>}
    >
      {Object.keys(node.children).sort().map((key) => (
        <TreeBranch
          key={key}
          label={key}
          node={node.children[key]}
          path={`${path}/${key}`}
          expandedPaths={expandedPaths}
          onToggle={onToggle}
          onAddNode={onAddNode}
        />
      ))}
      {node.elements.map((el) => (
        <div key={el.name} class={styles.element} onClick={() => onAddNode(el)}>
          <div class={styles.elementName}>{el.name}</div>
          <div class={styles.elementClass}>{el.class}</div>
        </div>
      ))}
    </UiTreeBranch>
  );
}

// ── Screen recording preset ───────────────────────────────────────────────────

type CaptureMode = "fullscreen" | "window" | "region";

function ScreenRecordPreset({ editorContext, elements }: { editorContext: EditorContext | null; elements: GsElementInfo[] }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<CaptureMode>("fullscreen");
  const [windowId, setWindowId] = useState("");
  const [sx, setSx] = useState("0");
  const [sy, setSy] = useState("0");
  const [ex, setEx] = useState("1920");
  const [ey, setEy] = useState("1080");
  const [output, setOutput] = useState("recording.mp4");

  const findEl = (name: string): GsElementInfo =>
    elements.find((el) => el.name === name) ??
    { name, longname: name, class: "", iconName: "", description: "", documentationUri: "", inputPads: [], outputPads: [], options: [] };

  const add = () => {
    if (!editorContext) return;
    const srcProps = [];
    if (mode === "window" && windowId) srcProps.push({ key: "xid", value: windowId });
    if (mode === "region") {
      srcProps.push({ key: "startx", value: sx }, { key: "starty", value: sy });
      srcProps.push({ key: "endx", value: ex }, { key: "endy", value: ey });
    }
    editorContext.loadPreset(
      [
        { element: findEl("ximagesrc"),   properties: srcProps,                            position: { x: 0,    y: 0 } },
        { element: findEl("videoconvert"),                                                  position: { x: 320,  y: 0 } },
        { element: findEl("x264enc"),                                                       position: { x: 640,  y: 0 } },
        { element: findEl("mp4mux"),                                                        position: { x: 960,  y: 0 } },
        { element: findEl("filesink"),    properties: [{ key: "location", value: output }], position: { x: 1280, y: 0 } },
      ],
      [[0, 1], [1, 2], [2, 3], [3, 4]],
    );
    setOpen(false);
  };

  return (
    <div class={styles.preset}>
      <button class={styles.presetToggle} onClick={() => setOpen((o) => !o)}>
        <span class={cx(styles.chevron, open && styles.chevronOpen)}>▶</span>
        Screen Recording
      </button>
      {open && (
        <div class={`${styles.presetBody} nodrag nopan`}>
          <label class={styles.presetLabel}>Capture mode</label>
          <Select
            class={styles.presetInput}
            value={mode}
            onChange={(next) => setMode(next as CaptureMode)}
            options={[
              { value: "fullscreen", label: "Full screen" },
              { value: "window", label: "Window (by XID)" },
              { value: "region", label: "Region" },
            ]}
          />

          {mode === "window" && (
            <>
              <label class={styles.presetLabel}>Window XID</label>
              <Input class={styles.presetInput} value={windowId} onInput={(e) => setWindowId(e.currentTarget.value)} placeholder="e.g. 0x1234abcd" />
            </>
          )}
          {mode === "region" && (
            <div class={styles.presetCoords}>
              {[["startx", sx, setSx], ["starty", sy, setSy], ["endx", ex, setEx], ["endy", ey, setEy]].map(([lbl, val, set]) => (
                <div key={lbl as string} class={styles.presetCoord}>
                  <label class={styles.presetLabel}>{lbl as string}</label>
                  <Input class={styles.presetInput} value={val as string} onInput={(e) => (set as (v: string) => void)(e.currentTarget.value)} />
                </div>
              ))}
            </div>
          )}

          <label class={styles.presetLabel}>Output file</label>
          <Input class={styles.presetInput} value={output} onInput={(e) => setOutput(e.currentTarget.value)} placeholder="recording.mp4" />

          <button class={styles.presetAdd} onClick={add}>Add to canvas</button>
        </div>
      )}
    </div>
  );
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

export function Sidebar({ elements, onAddNode, editorContext }: SidebarProps) {
  const [filter, setFilter] = useState("");
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() => new Set());

  const tree = useMemo(() => buildTree(elements), [elements]);

  const filteredElements = useMemo(() =>
    elements.filter((el) =>
      el.name.toLowerCase().includes(filter.toLowerCase()) ||
      el.class.toLowerCase().includes(filter.toLowerCase()),
    ), [elements, filter]);

  const groupedElements = useMemo(() =>
    filteredElements.reduce((acc, el) => {
      const cat = el.class || "Uncategorized";
      (acc[cat] ??= []).push(el);
      return acc;
    }, {} as Record<string, GsElementInfo[]>),
  [filteredElements]);

  const onToggle = (path: string) =>
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  const isSearching = filter.trim() !== "";

  return (
    <div class={styles.sidebar}>
      <h3>Elements</h3>

      <div class={styles.presets}>
        <div class={styles.presetsLabel}>Presets</div>
        <ScreenRecordPreset editorContext={editorContext} elements={elements} />
      </div>

      <Input
        type="text"
        placeholder="Search..."
        value={filter}
        onInput={(e) => setFilter(e.currentTarget.value)}
        class={styles.search}
      />
      <div class={styles.content}>
        {isSearching
          ? Object.keys(groupedElements).sort().map((cat) => (
              <div key={cat}>
                <div class={styles.category}>{cat}</div>
                {groupedElements[cat].map((el) => (
                  <div key={el.name} class={styles.element} onClick={() => onAddNode(el)}>
                    <div class={styles.elementName}>{el.name}</div>
                    <div class={styles.elementClass}>{el.class}</div>
                  </div>
                ))}
              </div>
            ))
          : Object.keys(tree.children).sort().map((key) => (
              <TreeBranch
                key={key}
                label={key}
                node={tree.children[key]}
                path={key}
                expandedPaths={expandedPaths}
                onToggle={onToggle}
                onAddNode={onAddNode}
              />
            ))}
      </div>
    </div>
  );
}
