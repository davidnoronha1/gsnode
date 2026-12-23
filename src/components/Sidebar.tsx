import { useState, useEffect, useMemo } from "preact/hooks";
import type { GsElementInfo } from "../types";
import { getGStreamerElements } from "../services/gst";
import { type EditorContext } from "../editor/logic";

interface SidebarProps {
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
    <div class="tree-branch">
      <button class="tree-branch__toggle" onClick={() => onToggle(path)}>
        <span class={`tree-branch__chevron${isExpanded ? " tree-branch__chevron--open" : ""}`}>▶</span>
        <span class="tree-branch__label">{label}</span>
        <span class="tree-branch__count">{countElements(node)}</span>
      </button>
      {isExpanded && (
        <div class="tree-branch__children">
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
            <div key={el.name} class="element-item" onClick={() => onAddNode(el)}>
              <div class="element-item__name">{el.name}</div>
              <div class="element-item__class">{el.class}</div>
            </div>
          ))}
        </div>
      )}
    </div>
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
    <div class="preset-card">
      <button class="preset-card__toggle" onClick={() => setOpen((o) => !o)}>
        <span class={`tree-branch__chevron${open ? " tree-branch__chevron--open" : ""}`}>▶</span>
        Screen Recording
      </button>
      {open && (
        <div class="preset-card__body nodrag nopan">
          <label class="preset-card__label">Capture mode</label>
          <select class="gst-node__prop-input" value={mode} onChange={(e) => setMode(e.currentTarget.value as CaptureMode)}>
            <option value="fullscreen">Full screen</option>
            <option value="window">Window (by XID)</option>
            <option value="region">Region</option>
          </select>

          {mode === "window" && (
            <>
              <label class="preset-card__label">Window XID</label>
              <input class="gst-node__prop-input" value={windowId} onInput={(e) => setWindowId(e.currentTarget.value)} placeholder="e.g. 0x1234abcd" />
            </>
          )}
          {mode === "region" && (
            <div class="preset-card__coords">
              {[["startx", sx, setSx], ["starty", sy, setSy], ["endx", ex, setEx], ["endy", ey, setEy]].map(([lbl, val, set]) => (
                <div key={lbl as string} class="preset-card__coord">
                  <label class="preset-card__label">{lbl as string}</label>
                  <input class="gst-node__prop-input" value={val as string} onInput={(e) => (set as (v: string) => void)(e.currentTarget.value)} />
                </div>
              ))}
            </div>
          )}

          <label class="preset-card__label">Output file</label>
          <input class="gst-node__prop-input" value={output} onInput={(e) => setOutput(e.currentTarget.value)} placeholder="recording.mp4" />

          <button class="preset-card__add" onClick={add}>Add to canvas</button>
        </div>
      )}
    </div>
  );
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

export function Sidebar({ onAddNode, editorContext }: SidebarProps) {
  const [elements, setElements] = useState<GsElementInfo[]>([]);
  const [filter, setFilter] = useState("");
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() => new Set());

  useEffect(() => { getGStreamerElements().then(setElements); }, []);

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
    <div class="sidebar">
      <h3>Elements</h3>

      <div class="sidebar__presets">
        <div class="sidebar__presets-label">Presets</div>
        <ScreenRecordPreset editorContext={editorContext} elements={elements} />
      </div>

      <input
        type="text"
        placeholder="Search..."
        value={filter}
        onInput={(e) => setFilter(e.currentTarget.value)}
        class="sidebar__search"
      />
      <div class="sidebar__content">
        {isSearching
          ? Object.keys(groupedElements).sort().map((cat) => (
              <div key={cat}>
                <div class="sidebar__category">{cat}</div>
                {groupedElements[cat].map((el) => (
                  <div key={el.name} class="element-item" onClick={() => onAddNode(el)}>
                    <div class="element-item__name">{el.name}</div>
                    <div class="element-item__class">{el.class}</div>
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
