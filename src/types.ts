// Plain frontend types for messages produced by native/src/schema.h. The native
// library publishes the wire layout at runtime; gst.ts converts lazy arena views
// into these React-friendly objects.

export interface GsInfo {
  version: string;
}

export interface GsCapabilityField {
  key: string;
  value: string;
}

export interface GsCapability {
  name: string;
  features: string;
  fields: Record<string, string>;
}

export interface GsPadInfo {
  name: string;
  presence: string;
  direction: string;
  caps: GsCapability[];
}

export interface GsOptionInfo {
  name: string;
  nick: string;
  blurb: string;
  typeName: string;
  defaultValue: string;
  enumValues: string[];
  intMin: number;
  intMax: number;
  doubleMin: number;
  doubleMax: number;
}

export interface GsElementInfo {
  longname: string;
  name: string;
  class: string;
  iconName: string;
  description: string;
  documentationUri: string;
  inputPads: GsPadInfo[];
  outputPads: GsPadInfo[];
  options: GsOptionInfo[];
}

export interface GsElementsInfo {
  elements: GsElementInfo[];
}

export interface GsRunPipelineRequest {
  pipeline: string;
}

export interface GsPipelineOutput {
  output: string;
  exitCode: number;
  error: string;
}
