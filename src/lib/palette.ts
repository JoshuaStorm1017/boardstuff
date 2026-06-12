// Board gradient identities + label colors.
// Gradients are stored by key so exports stay readable and future themes can
// re-tune the actual colors without touching data.

export interface GradientDef {
  key: string;
  name: string;
  css: string;
}

export const GRADIENTS: GradientDef[] = [
  { key: "ember", name: "Ember", css: "linear-gradient(135deg, #ff6b35 0%, #d7263d 100%)" },
  { key: "dusk", name: "Dusk", css: "linear-gradient(135deg, #355070 0%, #6d597a 55%, #b56576 100%)" },
  { key: "tide", name: "Tide", css: "linear-gradient(135deg, #0f766e 0%, #155e96 100%)" },
  { key: "meadow", name: "Meadow", css: "linear-gradient(135deg, #2f9e44 0%, #0ca678 100%)" },
  { key: "dune", name: "Dune", css: "linear-gradient(135deg, #e8590c 0%, #d9a40e 100%)" },
  { key: "orchid", name: "Orchid", css: "linear-gradient(135deg, #9c36b5 0%, #e64980 100%)" },
  { key: "midnight", name: "Midnight", css: "linear-gradient(135deg, #1a1c2c 0%, #36405f 100%)" },
  { key: "lagoon", name: "Lagoon", css: "linear-gradient(135deg, #0b7285 0%, #66a80f 100%)" },
  { key: "flamingo", name: "Flamingo", css: "linear-gradient(135deg, #f06595 0%, #ff922b 100%)" },
  { key: "graphite", name: "Graphite", css: "linear-gradient(135deg, #343a40 0%, #6b705c 100%)" },
];

export function gradientCss(key: string): string {
  return (GRADIENTS.find((g) => g.key === key) ?? GRADIENTS[1]).css;
}

export interface LabelColorDef {
  key: string;
  name: string;
  /** Solid chip color */
  bg: string;
  /** Readable text color on top of bg */
  fg: string;
}

export const LABEL_COLORS: LabelColorDef[] = [
  { key: "green", name: "Green", bg: "#2f9e44", fg: "#ffffff" },
  { key: "lime", name: "Lime", bg: "#66a80f", fg: "#ffffff" },
  { key: "yellow", name: "Yellow", bg: "#f0b429", fg: "#3b2f04" },
  { key: "orange", name: "Orange", bg: "#e8590c", fg: "#ffffff" },
  { key: "red", name: "Red", bg: "#d7263d", fg: "#ffffff" },
  { key: "pink", name: "Pink", bg: "#f06595", fg: "#ffffff" },
  { key: "purple", name: "Purple", bg: "#9c36b5", fg: "#ffffff" },
  { key: "blue", name: "Blue", bg: "#1971c2", fg: "#ffffff" },
  { key: "sky", name: "Sky", bg: "#0c8599", fg: "#ffffff" },
  { key: "slate", name: "Slate", bg: "#495057", fg: "#ffffff" },
];

export function labelColor(key: string): LabelColorDef {
  return LABEL_COLORS.find((c) => c.key === key) ?? LABEL_COLORS[9];
}

export const COVER_COLORS: string[] = [
  "#d7263d",
  "#e8590c",
  "#f0b429",
  "#2f9e44",
  "#0c8599",
  "#1971c2",
  "#9c36b5",
  "#f06595",
  "#495057",
  "#1a1c2c",
];

export const BOARD_EMOJI: string[] = [
  "🗂️", "🚀", "🛠️", "🎯", "📦", "🧪", "🎨", "📚", "🏡", "💡",
  "🧭", "🔥", "🌊", "🌱", "🏔️", "🎮", "🎬", "🎵", "💰", "✈️",
  "🍳", "🐙", "⚡", "🧹", "📈", "🔧", "🗺️", "🧩", "🏗️", "📝",
];
