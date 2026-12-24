import { TreeBranch } from "@aerogel/ui";
import { Card, Flex, Grid, Select, Text, TextField } from "@radix-ui/themes";
import { Handle, Position, useReactFlow, type NodeProps } from "@xyflow/react";
import { memo } from "preact/compat";
import { useState } from "preact/hooks";
import { Field } from "../components/Field";
import type { GsOptionInfo, GsPadInfo } from "../types";
import { instantiatePadId, isRequestPad, type FlowNode, type NodeProperty } from "./logic";
import styles from "./GStreamerFlowNode.module.css";

/** The pad's name, or for a request pad one for each instance and a free one. */
function handleIds(pad: GsPadInfo, instances = 0): string[] {
  if (!isRequestPad(pad)) return [pad.name];
  return Array.from({ length: instances + 1 }, (_, i) => instantiatePadId(pad.name, i));
}

function Pads({ title, type, ids }: { title: string; type: "source" | "target"; ids: string[] }) {
  const isInput = type === "target";
  return (
    <Flex direction="column" gap="1" align={isInput ? "start" : "end"}>
      <Text size="1" color="gray">
        {title}
      </Text>
      {ids.length === 0 && <Text size="1">None</Text>}
      {ids.map((id) => (
        <Text key={id} size="1" className={styles.pad}>
          {id}
          <Handle id={id} type={type} position={isInput ? Position.Left : Position.Right} />
        </Text>
      ))}
    </Flex>
  );
}

function PropertyField({ option, value, onChange }: { option: GsOptionInfo; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={option.nick || option.name} title={option.blurb}>
      {option.enumValues.length > 0 ? (
        <Select.Root size="1" value={value} onValueChange={onChange}>
          <Select.Trigger />
          <Select.Content>
            {option.enumValues.filter(Boolean).map((v) => (
              <Select.Item key={v} value={v}>
                {v}
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Root>
      ) : (
        <TextField.Root
          size="1"
          value={value}
          placeholder={option.defaultValue || "—"}
          onInput={(e) => onChange(e.currentTarget.value)}
        />
      )}
    </Field>
  );
}

export const GStreamerFlowNode = memo(function GStreamerFlowNode({ id, data, selected }: NodeProps<FlowNode>) {
  const { name, class: elementClass, inputPads, outputPads, options } = data.elementInfo;
  const [propsOpen, setPropsOpen] = useState(false);
  const { updateNodeData } = useReactFlow<FlowNode>();
  // Edited here and copied to the node data. Under Preact, `data` comes back from xyflow a frame
  // or two late; an input showing that would lose keys when typing fast. A property the user
  // cleared stays here as "", so its input is empty rather than back at the default.
  const [properties, setProperties] = useState(data.properties);

  const defaultValue = (key: string) => options.find((o) => o.name === key)?.defaultValue ?? "";

  const setProperty = (key: string, value: string) => {
    const next: NodeProperty[] = [...properties.filter((p) => p.key !== key), { key, value }];
    setProperties(next);
    // The pipeline only gets what differs from the defaults.
    updateNodeData(id, { properties: next.filter((p) => p.value !== "" && p.value !== defaultValue(p.key)) });
  };

  const ids = (pads: GsPadInfo[]) => pads.flatMap((pad) => handleIds(pad, data.instancePads[pad.name]));

  return (
    <Card className={styles.node} data-selected={selected}>
      <Text as="div" size="2" weight="bold">
        {name || "Unnamed"}
      </Text>
      <Text as="div" size="1" color="blue">
        {elementClass || "Uncategorized"}
      </Text>
      <Grid columns="2" my="2">
        <Pads title="Inputs" type="target" ids={ids(inputPads)} />
        <Pads title="Outputs" type="source" ids={ids(outputPads)} />
      </Grid>
      {options.length > 0 && (
        <TreeBranch
          label="Properties"
          badge={options.length}
          expanded={propsOpen}
          onToggle={() => setPropsOpen(!propsOpen)}
        >
          <Flex direction="column" gap="2" p="1" className="nodrag nopan">
            {options.map((option) => (
              <PropertyField
                key={option.name}
                option={option}
                value={properties.find((p) => p.key === option.name)?.value ?? option.defaultValue}
                onChange={(value) => setProperty(option.name, value)}
              />
            ))}
          </Flex>
        </TreeBranch>
      )}
    </Card>
  );
});
