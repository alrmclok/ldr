import type { Style } from "./types";

// Glossy aqua, frosted glass cards, soft bubbles, sky-to-grass gradient.
export const frutigerAero: Style = {
  code: "frutiger-aero",
  name: "Frutiger Aero",
  tokens: {
    bg: "#d6f0fb",
    fg: "#12405e",
    muted: "#4a7691",
    surface: "rgba(255,255,255,0.74)",
    border: "rgba(255,255,255,0.95)",
    primary: "#0c7ab5",
    primaryFg: "#ffffff",
    label: "#bff0c8",
    labelFg: "#14452b",
    radius: "1rem",
    bgPattern: [
      "radial-gradient(circle at 12% 14%, rgba(255,255,255,0.95) 0, rgba(255,255,255,0.45) 22px, transparent 26px)",
      "radial-gradient(circle at 86% 9%, rgba(255,255,255,0.8) 0, rgba(255,255,255,0.35) 14px, transparent 18px)",
      "radial-gradient(circle at 78% 58%, rgba(255,255,255,0.7) 0, rgba(255,255,255,0.3) 38px, transparent 44px)",
      "radial-gradient(circle at 18% 82%, rgba(255,255,255,0.7) 0, rgba(255,255,255,0.3) 28px, transparent 34px)",
      "linear-gradient(180deg, #b4e4fa 0%, #e4f8f0 58%, #c9ecab 100%)",
    ].join(", "),
    bgPatternSize: "100% 100%",
    surfaceFilter: "blur(14px) saturate(1.3)",
    shadow: "0 8px 24px rgba(30,120,170,0.18), inset 0 1px 0 rgba(255,255,255,0.9)",
    primaryImage:
      "linear-gradient(180deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 52%, rgba(0,60,110,0.14) 100%)",
  },
};
