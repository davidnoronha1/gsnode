import { Flex, Separator } from "@radix-ui/themes";
import { useEffect, useState } from "preact/hooks";
import { PipelineToolbar } from "./components/PipelineToolbar";
import { Sidebar } from "./components/Sidebar";
import { Terminal } from "./components/Terminal";
import { Editor } from "./editor/Editor";
import type { EditorContext } from "./editor/logic";
import { getGStreamerElements } from "./services/gst";
import type { GsElementInfo } from "./types";
import { usePipeline } from "./usePipeline";

export default function App() {
  const [elements, setElements] = useState<GsElementInfo[]>([]);
  const [editor, setEditor] = useState<EditorContext | null>(null);
  // As last generated; it stays when the canvas changes.
  const [pipeline, setPipeline] = useState("");
  const [showTerminal, setShowTerminal] = useState(true);
  const { output, error, running, setError, run, stop, clear } = usePipeline();

  useEffect(() => {
    getGStreamerElements().then(setElements);
  }, []);

  /** Shows the pipeline on the canvas, or why there is none. */
  const generate = () => {
    const generated = editor?.generatePipeline() ?? "";
    const failed = generated.startsWith("Error:");
    setPipeline(failed ? "" : generated);
    setError(failed ? generated : "");
    if (failed) setShowTerminal(true); // where errors are shown
    return failed ? "" : generated;
  };

  const generateAndRun = () => {
    setShowTerminal(true);
    const generated = generate();
    if (generated) run(generated);
    else setError((prev) => prev || "Canvas is empty: add and connect elements first");
  };

  return (
    <Flex direction="column" height="100vh" overflow="hidden">
      <PipelineToolbar
        pipeline={pipeline}
        running={running}
        showTerminal={showTerminal}
        onGenerate={generate}
        onRun={generateAndRun}
        onStop={stop}
        onToggleTerminal={() => setShowTerminal(!showTerminal)}
      />
      <Separator size="4" />
      <Flex flexGrow="1" minHeight="0">
        <Sidebar elements={elements} editor={editor} />
        <Separator orientation="vertical" size="4" />
        <Flex direction="column" flexGrow="1" minWidth="0">
          <Editor elements={elements} onReady={setEditor} />
          {showTerminal && (
            <Terminal
              output={output}
              error={error}
              running={running}
              onClear={clear}
              onClose={() => setShowTerminal(false)}
            />
          )}
        </Flex>
      </Flex>
    </Flex>
  );
}
