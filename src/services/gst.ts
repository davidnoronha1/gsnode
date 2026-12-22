import type {
  GsCapability,
  GsElementInfo,
  GsOptionInfo,
  GsPadInfo,
  GsPipelineOutput,
} from "../types";

/** A field view over an arena message: camelCase getters, read on access.
 *  Untyped at compile time because the field set comes from the descriptor the
 *  native library publishes at runtime. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MessageView = Record<string, any>;

interface AerogelBridge {
  ready?: Promise<unknown>;
  call(name: string, input?: Record<string, unknown>): Promise<MessageView>;
  onMessage(topic: string, cb: (data: Uint8Array) => void): () => void;
  _messageHandlers?: Map<string, Set<unknown>>;
}

declare global {
  interface Window {
    "🦆"?: AerogelBridge;
  }
}

function toArray<T>(value: Iterable<T> | null | undefined): T[] {
  return value == null ? [] : Array.from(value);
}

function toCapability(view: MessageView): GsCapability {
  const fields: Record<string, string> = {};
  for (const entry of toArray<MessageView>(view.fields)) {
    fields[String(entry.key ?? "")] = String(entry.value ?? "");
  }
  return {
    name: view.name ?? "",
    features: view.features ?? "",
    fields,
  };
}

function toPad(view: MessageView): GsPadInfo {
  return {
    name: view.name ?? "",
    presence: view.presence ?? "",
    direction: view.direction ?? "",
    caps: toArray<MessageView>(view.caps).map(toCapability),
  };
}

function toOption(view: MessageView): GsOptionInfo {
  return {
    name: view.name ?? "",
    nick: view.nick ?? "",
    blurb: view.blurb ?? "",
    typeName: view.typeName ?? "",
    defaultValue: view.defaultValue ?? "",
    enumValues: toArray<string>(view.enumValues).map((v) => String(v)),
    intMin: view.intMin ?? 0,
    intMax: view.intMax ?? 0,
    doubleMin: view.doubleMin ?? 0,
    doubleMax: view.doubleMax ?? 0,
  };
}

function toElement(view: MessageView): GsElementInfo {
  return {
    longname: view.longname ?? "",
    name: view.name ?? "",
    class: view.class ?? "",
    iconName: view.iconName ?? "",
    description: view.description ?? "",
    documentationUri: view.documentationUri ?? "",
    inputPads: toArray<MessageView>(view.inputPads).map(toPad),
    outputPads: toArray<MessageView>(view.outputPads).map(toPad),
    options: toArray<MessageView>(view.options).map(toOption),
  };
}

async function getDuck(): Promise<AerogelBridge> {
  for (let i = 0; i < 50; i++) {
    const d = window["🦆"];
    if (d) {
      if (d.ready) await d.ready;
      return d;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Aerogel native bridge (window['🦆']) is not available. Please launch via aerogel.");
}

export async function getGStreamerElements(): Promise<GsElementInfo[]> {
  try {
    const duck = await getDuck();
    const response = await duck.call("get_gs_elements");
    return toArray<MessageView>(response.elements).map(toElement);
  } catch (err) {
    console.error("Failed to load GStreamer elements:", err);
    return [];
  }
}

export async function runPipeline(pipelineString: string): Promise<GsPipelineOutput> {
  const duck = await getDuck();
  const result = await duck.call("run_pipeline", { pipeline: pipelineString });

  return {
    output: result.output || "",
    exitCode: result.exitCode || 0,
    error: result.error || "",
  };
}

export async function stopPipeline(): Promise<void> {
  const duck = await getDuck();
  await duck.call("stop_pipeline");
}

export async function onPipelineLog(callback: (logText: string) => void): Promise<() => void> {
  const duck = await getDuck();
  const decoder = new TextDecoder();
  console.log("[gsnode] subscribed to pipeline_log");
  const unsub = duck.onMessage("pipeline_log", (data: Uint8Array) => {
    const text = decoder.decode(data);
    console.log("[gsnode] pipeline_log chunk len", data.length, "text:", text.slice(0, 300).replaceAll("\x1b", "\\x1b"));
    callback(text);
  });
  console.log("[gsnode] onPipelineLog handler registered, total handlers:", duck._messageHandlers?.get("pipeline_log")?.size ?? 0);
  return unsub;
}

export async function getLogs(): Promise<string> {
  const duck = await getDuck();
  const result = await duck.call("get_logs");
  return result.output || "";
}
