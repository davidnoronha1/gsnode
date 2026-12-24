import { Badge, Box, Button, Callout, Flex, IconButton, Separator, Text, type TextProps } from "@radix-ui/themes";
import Anser from "anser";
import { X } from "lucide-preact";
import { useEffect, useRef } from "preact/hooks";

// The colors that native/src/api.c prints in.
const COLORS: Record<string, TextProps["color"]> = {
  "ansi-red": "red",
  "ansi-yellow": "amber",
  "ansi-green": "green",
  "ansi-cyan": "cyan",
  "ansi-magenta": "purple",
  "ansi-bright-black": "gray",
};

interface TerminalProps {
  output: string;
  error: string;
  running: boolean;
  onClear: () => void;
  onClose: () => void;
}

function Output({ text }: { text: string }) {
  if (!text) return <Text color="gray">No active pipeline logs. Click Run to execute.</Text>;
  return Anser.ansiToJson(text, { use_classes: true, remove_empty: true }).map((part, i) => (
    <Text key={i} color={COLORS[part.fg]}>
      {part.content}
    </Text>
  ));
}

export function Terminal({ output, error, running, onClear, onClose }: TerminalProps) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth" }), [output, error]);

  return (
    <Flex direction="column" height="220px" flexShrink="0">
      <Separator size="4" />
      <Flex align="center" gap="3" px="3" py="2">
        <Text size="2" weight="bold">
          Pipeline logs
        </Text>
        <Badge color={running ? "green" : "gray"}>{running ? "LIVE" : "IDLE"}</Badge>
        <Flex flexGrow="1" />
        <Button size="1" variant="soft" color="gray" onClick={onClear}>
          Clear
        </Button>
        <IconButton size="1" variant="soft" color="gray" aria-label="Hide terminal" onClick={onClose}>
          <X size={14} />
        </IconButton>
      </Flex>
      <Box flexGrow="1" overflowY="auto" px="3" pb="3">
        {error && (
          <Callout.Root color="red" size="1" mb="2" role="alert">
            <Callout.Text>{error}</Callout.Text>
          </Callout.Root>
        )}
        <Text asChild size="1">
          <pre style={{ margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word", fontFamily: "var(--code-font-family)" }}>
            <Output text={output} />
          </pre>
        </Text>
        <div ref={end} />
      </Box>
    </Flex>
  );
}
