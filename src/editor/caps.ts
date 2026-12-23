import type { GsCapability } from "../types";

// Whether two pads can be linked, judged from their pad templates. Values are in GStreamer's
// text form: "I420", "[ 1, 32767 ]", "{ (string)I420, (string)NV12 }". Memory features are not
// compared.

type Range = [from: number, to: number];

/** 48000 or 30/1; NaN for anything else. */
function toNumber(text: string): number {
  const [num, den = "1"] = text.split("/");
  return num.trim() === "" ? NaN : Number(num) / Number(den);
}

/** The alternatives a field allows. */
function parseValue(value: string): Array<string | Range> {
  const items = value.match(/\[[^\]]*\]|[^\s,{}][^,{}]*/g) ?? [];
  return items.map((item) => {
    const text = item.replace(/\(\w+\)/g, "").trim();
    if (text.startsWith("[")) {
      const [from, to] = text.slice(1, -1).split(",").map(toNumber);
      return [from, to];
    }
    const n = toNumber(text);
    return Number.isNaN(n) ? text.replace(/^"(.*)"$/, "$1") : [n, n];
  });
}

function valuesOverlap(a: string, b: string): boolean {
  const others = parseValue(b);
  return parseValue(a).some((x) =>
    others.some((y) =>
      typeof x === "string" || typeof y === "string" ? x === y : x[0] <= y[1] && y[0] <= x[1],
    ),
  );
}

export interface CapsMismatch {
  reason: string;
  /** Elements that, linked in this order between the pads, make them fit. Empty if none do. */
  converters: string[];
}

// Which element changes a field of raw video or audio, in the order to link them.
const CONVERTERS: Record<string, Record<string, string[]>> = {
  "video/x-raw": {
    videoconvert: ["format", "colorimetry", "chroma-site"],
    videoscale: ["width", "height", "pixel-aspect-ratio"],
    videorate: ["framerate"],
  },
  "audio/x-raw": {
    audioconvert: ["format", "layout", "channels", "channel-mask"],
    audioresample: ["rate"],
  },
};

function convertersFor(capsName: string, fields: string[]): string[] {
  const table = Object.entries(CONVERTERS[capsName] ?? {});
  if (!fields.every((f) => table.some(([, changes]) => changes.includes(f)))) return [];
  return table.filter(([, changes]) => changes.some((f) => fields.includes(f))).map(([name]) => name);
}

/** Why a source pad cannot be linked to a sink pad, or null if it can. */
export function findCapsMismatch(srcCaps: GsCapability[], sinkCaps: GsCapability[]): CapsMismatch | null {
  // No caps means ANY.
  if (srcCaps.length === 0 || sinkCaps.length === 0) return null;

  // Any one pair that fits is enough. Otherwise explain the closest one.
  let closest: { name: string; fields: string[] } | null = null;
  for (const src of srcCaps) {
    for (const sink of sinkCaps) {
      if (src.name !== sink.name) continue;
      const fields = Object.keys(src.fields).filter(
        (key) => key in sink.fields && !valuesOverlap(src.fields[key], sink.fields[key]),
      );
      if (fields.length === 0) return null;
      if (!closest || fields.length < closest.fields.length) closest = { name: src.name, fields };
    }
  }

  if (!closest) return { reason: `${srcCaps[0].name} → ${sinkCaps[0].name}`, converters: [] };
  return {
    reason: `${closest.name}: different ${closest.fields.join(", ")}`,
    converters: convertersFor(closest.name, closest.fields),
  };
}
