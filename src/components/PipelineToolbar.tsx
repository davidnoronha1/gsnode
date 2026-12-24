import { Button, Code, Flex, Text } from "@radix-ui/themes";
import { Play, Square, SquareTerminal } from "lucide-preact";

function saveScript(pipeline: string) {
  const script = `#!/bin/bash\ngst-launch-1.0 -v \\\n  ${pipeline}\n`;
  const url = URL.createObjectURL(new Blob([script], { type: "text/x-shellscript" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "pipeline.sh";
  a.click();
  URL.revokeObjectURL(url);
}

interface PipelineToolbarProps {
  pipeline: string;
  running: boolean;
  showTerminal: boolean;
  onGenerate: () => void;
  onRun: () => void;
  onStop: () => void;
  onToggleTerminal: () => void;
}

export function PipelineToolbar(props: PipelineToolbarProps) {
  const { pipeline, running, showTerminal, onGenerate, onRun, onStop, onToggleTerminal } = props;
  return (
    <Flex align="center" gap="2" px="3" py="2">
      <Button variant="surface" color="gray" onClick={onGenerate}>
        Generate
      </Button>
      <Button
        variant="surface"
        color="gray"
        disabled={!pipeline}
        title="Download as shell script"
        onClick={() => saveScript(pipeline)}
      >
        Save Script
      </Button>
      <Button loading={running} onClick={onRun}>
        <Play size={14} /> Run
      </Button>
      {running && (
        <Button color="red" variant="soft" onClick={onStop}>
          <Square size={14} /> Stop
        </Button>
      )}
      <Flex flexGrow="1" minWidth="0" px="2">
        {pipeline ? (
          <Code truncate title={pipeline}>
            {pipeline}
          </Code>
        ) : (
          <Text size="2" color="gray" truncate>
            Connect pads to build a pipeline
          </Text>
        )}
      </Flex>
      <Button
        variant={showTerminal ? "soft" : "surface"}
        color="gray"
        aria-pressed={showTerminal}
        onClick={onToggleTerminal}
      >
        <SquareTerminal size={14} /> Terminal
      </Button>
    </Flex>
  );
}
