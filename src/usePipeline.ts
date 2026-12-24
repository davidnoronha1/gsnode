import { useEffect, useRef, useState } from "preact/hooks";
import { onPipelineLog, runPipeline, stopPipeline } from "./services/gst";

/** The one pipeline that runs at a time, and what it printed. */
export function usePipeline() {
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const hasLiveOutput = useRef(false);

  useEffect(() => {
    const subscription = onPipelineLog((chunk) => {
      hasLiveOutput.current = true;
      setOutput((prev) => prev + chunk);
    });
    subscription.catch((err) => setError(String(err)));
    return () => void subscription.then((unsubscribe) => unsubscribe(), () => {});
  }, []);

  const run = async (pipeline: string) => {
    setRunning(true);
    setError("");
    hasLiveOutput.current = false;
    setOutput(`[gsnode] Starting pipeline:\n${pipeline}\n\n`);
    try {
      const result = await runPipeline(pipeline);
      // The full output replaces the live one, of which some lines may have been dropped.
      if (result.output) setOutput(result.output);
      else if (!hasLiveOutput.current) setOutput((prev) => prev + "[gsnode] pipeline finished (no output)\n");
      setError(result.error);
    } catch (err) {
      setError(`Failed to run pipeline: ${err}`);
    } finally {
      setRunning(false);
    }
  };

  const stop = () => stopPipeline().catch((err) => setError(`Stop failed: ${err}`));

  const clear = () => {
    setOutput("");
    setError("");
  };

  return { output, error, running, setError, run, stop, clear };
}
