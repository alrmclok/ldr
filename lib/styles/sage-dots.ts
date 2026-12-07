import type { Style } from "./types";

// Based on the dotted catalogue sheet Keju sent (left side, not the pink part).
// Rename the code if you prefer another word, it is only the text members type.
export const sageDots: Style = {
  code: "sage-dots",
  name: "Sage dots",
  tokens: {
    bg: "#f6f6f5",
    fg: "#2c352d",
    muted: "#6b756c",
    surface: "#ffffff",
    border: "#d9ded9",
    primary: "#4f7d5b",
    primaryFg: "#ffffff",
    label: "#bacdba",
    labelFg: "#303d30",
    radius: "0.5rem",
    bgPattern: "radial-gradient(circle, #dcdcd8 1.4px, transparent 1.8px)",
    bgPatternSize: "14px 14px",
  },
};
