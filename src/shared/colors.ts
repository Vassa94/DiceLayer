export interface ColorPreset {
  name: string;
  hex: string;
}

export const DICE_COLOR_PRESETS: ColorPreset[] = [
  { name: "Carmesí", hex: "#dc2626" },
  { name: "Ámbar", hex: "#d97706" },
  { name: "Esmeralda", hex: "#059669" },
  { name: "Zafiro", hex: "#2563eb" },
  { name: "Amatista", hex: "#7c3aed" },
  { name: "Fucsia", hex: "#db2777" },
  { name: "Turquesa", hex: "#0891b2" },
  { name: "Obsidiana", hex: "#334155" },
];

export const ALL_DICE_TYPES = [
  "d4",
  "d6",
  "d8",
  "d10",
  "d12",
  "d20",
  "d100",
] as const;

export const QUICK_LABELS = [
  "Ataque",
  "Daño",
  "Iniciativa",
  "Salvación",
  "Percepción",
  "Sigilo",
];
