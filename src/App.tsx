import { Button, cx, Toolbar } from "@aerogel/ui";
import { useState, useEffect, useRef } from "preact/hooks"
import { Editor } from './editor/Editor'
import { Sidebar } from './components/Sidebar'
import { type GsElementInfo } from './types';
import { getGStreamerElements, runPipeline, stopPipeline, onPipelineLog } from './services/gst';
import { type EditorContext } from './editor/logic';
import styles from "./App.module.css";

function ansiToHtml(input: string): string {
  const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  let out = esc(input);
  // reset
  out = out.replaceAll('\x1b[0m', '</span>');
  out = out.replaceAll('\x1b[31m', '<span style="color:#ff6b6b">');
  out = out.replaceAll('\x1b[33m', '<span style="color:#ffd93d">');
  out = out.replaceAll('\x1b[32m', '<span style="color:#6bff6b">');
  out = out.replaceAll('\x1b[36m', '<span style="color:#4ecdc4">');
  out = out.replaceAll('\x1b[90m', '<span style="color:#9e9e9e">');
  out = out.replaceAll('\x1b[35m', '<span style="color:#c792ea">');
  // close any unclosed spans
  const opens = (out.match(/<span/g) || []).length;
  const closes = (out.match(/<\/span>/g) || []).length;
  for (let i = closes; i < opens; i++) out += '</span>';
  return out;
}

function App() {
  const [elements, setElements] = useState<GsElementInfo[]>([]);
  const [editorContext, setEditorContext] = useState<EditorContext | null>(null);
  const [pipeline, setPipeline] = useState("");
  const [debugOutput, setDebugOutput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState("");
  const [showTerminal, setShowTerminal] = useState(true);
  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => { getGStreamerElements().then(setElements); }, []);

  const hasLiveRef = useRef(false);
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    onPipelineLog((logChunk) => {
      hasLiveRef.current = true;
      // Functional update so rapid bursts from native don't clobber
      setDebugOutput((prev) => prev + logChunk);
    }).then((unsub) => {
      if (cancelled) {
        unsub();
      } else {
        unsubscribe = unsub;
      }
    }).catch((e) => {
      console.error("[gsnode] onPipelineLog failed:", e);
      setError(String(e));
    });

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (showTerminal && (debugOutput || error)) {
      terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [debugOutput, error, showTerminal]);

  const handleAddNode = (element: GsElementInfo) => {
    editorContext?.addGsNode(element);
  };

  const handleGenerate = () => {
    const p = editorContext?.generatePipeline() ?? '';
    setPipeline(p);
    if (p.startsWith("Error:")) {
      setError(p);
    } else {
      setError("");
    }
  };

  const handleSaveScript = () => {
    if (!pipeline) return;
    const script = `#!/bin/bash\ngst-launch-1.0 -v \\\n  ${pipeline}\n`;
    const blob = new Blob([script], { type: 'text/x-shellscript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pipeline.sh';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRun = async () => {
    const generated = editorContext?.generatePipeline() ?? "";
    const pipelineToRun = (generated && !generated.startsWith("Error:")) ? generated : pipeline;
    if (!pipelineToRun || pipelineToRun.trim() === "" || pipelineToRun.startsWith("Error:")) {
      setError(pipelineToRun || "Canvas is empty — add and connect elements first");
      setShowTerminal(true);
      return;
    }
    setPipeline(pipelineToRun);
    setIsRunning(true);
    setShowTerminal(true);
    setError("");
    hasLiveRef.current = false;
    // Reset terminal — use functional reset so pending live chunks from previous
    // run don't interleave. The `[gsnode] Starting…` marker is sent again live
    // from native, so we just clear here.
    setDebugOutput(`[gsnode] Starting pipeline:\n${pipelineToRun}\n\n`);
    try {
      const result = await runPipeline(pipelineToRun);
      // Always ensure final aggregated output is visible — live push may have
      // been dropped (e.g. thread-queue not yet flushed). Overwrite with the
      // authoritative buffer which already contains the colored live lines.
      if (result.output) {
        setDebugOutput(result.output);
      } else if (!hasLiveRef.current) {
        setDebugOutput((prev) => prev + "[gsnode] pipeline finished (no output)\n");
      }
      if (result.error) {
        setError(result.error);
        if (!result.output) {
          setDebugOutput((prev) => prev + `\n[error] ${result.error}\n`);
        }
      }
    } catch (err) {
      const msg = `Failed to run pipeline: ${err}`;
      setError(msg);
      setDebugOutput((prev) => prev + `\n${msg}\n`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleStop = async () => {
    try {
      await stopPipeline();
    } catch (err) {
      setError(`Stop failed: ${err}`);
    }
  };

  const handleClearTerminal = () => {
    setDebugOutput("");
    setError("");
  };

  return (
    <div class={styles.app}>
      <Toolbar class={styles.toolbar}>
        <Button onClick={handleGenerate}>Generate</Button>
        <Button onClick={handleSaveScript} disabled={!pipeline} title="Download as shell script">
          Save Script
        </Button>
        <Button variant="primary" onClick={handleRun} disabled={isRunning}>
          {isRunning ? 'Running…' : '▶ Run'}
        </Button>
        {isRunning && (
          <Button variant="danger" onClick={handleStop}>
            ■ Stop
          </Button>
        )}
        <span class={cx(styles.pipeline, !pipeline && styles.pipelineEmpty)}>
          {pipeline || "Canvas is ready — connect pads to build a pipeline"}
        </span>
        <Button
          active={showTerminal}
          onClick={() => setShowTerminal((s) => !s)}
          title="Toggle Terminal panel"
        >
          Terminal {isRunning ? '●' : ''}
        </Button>
        <span class={styles.hint}>Connect pads to build a pipeline</span>
      </Toolbar>
      <div class={styles.main}>
        <Sidebar elements={elements} onAddNode={handleAddNode} editorContext={editorContext} />
        <div class={styles.editorColumn}>
          <Editor elements={elements} onReady={setEditorContext} />
          {showTerminal && (
            <div class={styles.terminal}>
              <div class={styles.terminalHeader}>
                <div class={styles.terminalTitle}>
                  <span class={styles.terminalIcon}>❯_</span>
                  <span>Pipeline Logs & Terminal</span>
                  {isRunning ? (
                    <span class={`${styles.terminalStatus} ${styles.terminalStatusRunning}`}>● LIVE</span>
                  ) : (
                    <span class={styles.terminalStatus}>IDLE</span>
                  )}
                </div>
                <div class={styles.terminalActions}>
                  <Button variant="ghost" onClick={handleClearTerminal} title="Clear terminal logs">
                    Clear
                  </Button>
                  <Button variant="ghost" onClick={() => setShowTerminal(false)} title="Hide terminal">
                    ✕
                  </Button>
                </div>
              </div>
              <div class={styles.terminalBody}>
                {error && <div class={styles.error}><strong>Error:</strong> {error}</div>}
                <pre class={styles.terminalOutput}>
                  {debugOutput ? (
                    <span dangerouslySetInnerHTML={{ __html: ansiToHtml(debugOutput) }} />
                  ) : (
                    <span class={styles.terminalPlaceholder}>No active pipeline logs. Click ▶ Run to execute.</span>
                  )}
                  <div ref={terminalEndRef} />
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default App
