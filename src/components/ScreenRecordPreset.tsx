import { TreeBranch } from "@aerogel/ui";
import { Button, Flex, Grid, Select, TextField } from "@radix-ui/themes";
import { useState } from "preact/hooks";
import type { EditorContext } from "../editor/logic";
import type { GsElementInfo } from "../types";
import { Field } from "./Field";

interface ScreenRecordPresetProps {
  elements: GsElementInfo[];
  editor: EditorContext | null;
}

export function ScreenRecordPreset({ elements, editor }: ScreenRecordPresetProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("fullscreen");
  const [xid, setXid] = useState("");
  const [region, setRegion] = useState({ startx: "0", starty: "0", endx: "1920", endy: "1080" });
  const [output, setOutput] = useState("recording.mp4");

  const add = () => {
    const source =
      mode === "region"
        ? Object.entries(region).map(([key, value]) => ({ key, value }))
        : mode === "window" && xid
          ? [{ key: "xid", value: xid }]
          : [];
    const chain = [
      { name: "ximagesrc", properties: source },
      { name: "videoconvert" },
      { name: "x264enc" },
      { name: "mp4mux" },
      { name: "filesink", properties: [{ key: "location", value: output }] },
    ];
    editor?.loadPreset(
      chain.map(({ name, properties }, i) => ({
        element: elements.find((el) => el.name === name) ?? missingElement(name),
        properties,
        position: { x: i * 320, y: 0 },
      })),
      chain.slice(1).map((_, i) => [i, i + 1]),
    );
    setOpen(false);
  };

  return (
    <TreeBranch label="Screen Recording" expanded={open} onToggle={() => setOpen(!open)}>
      <Flex direction="column" gap="2" p="1">
        <Field label="Capture mode">
          <Select.Root value={mode} onValueChange={setMode}>
            <Select.Trigger />
            <Select.Content>
              <Select.Item value="fullscreen">Full screen</Select.Item>
              <Select.Item value="window">Window (by XID)</Select.Item>
              <Select.Item value="region">Region</Select.Item>
            </Select.Content>
          </Select.Root>
        </Field>
        {mode === "window" && (
          <Field label="Window XID">
            <TextField.Root value={xid} placeholder="e.g. 0x1234abcd" onInput={(e) => setXid(e.currentTarget.value)} />
          </Field>
        )}
        {mode === "region" && (
          <Grid columns="2" gap="2">
            {Object.entries(region).map(([key, value]) => (
              <Field key={key} label={key}>
                <TextField.Root
                  value={value}
                  onInput={(e) => setRegion({ ...region, [key]: e.currentTarget.value })}
                />
              </Field>
            ))}
          </Grid>
        )}
        <Field label="Output file">
          <TextField.Root value={output} onInput={(e) => setOutput(e.currentTarget.value)} />
        </Field>
        <Button onClick={add}>Add to canvas</Button>
      </Flex>
    </TreeBranch>
  );
}

/** Stands in for an element that is not installed, so that the pipeline still names it. */
function missingElement(name: string): GsElementInfo {
  return {
    name,
    longname: name,
    class: "",
    iconName: "",
    description: "",
    documentationUri: "",
    inputPads: [],
    outputPads: [],
    options: [],
  };
}
