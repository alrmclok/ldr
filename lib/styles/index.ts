import type { CSSProperties } from "react";
import { defaultStyle } from "./default";
import { sageDots } from "./sage-dots";
import type { Style } from "./types";

// Add new styles here when a booth asks for one.
const registry: Record<string, Style> = {
  [defaultStyle.code]: defaultStyle,
  [sageDots.code]: sageDots,
};

// Unknown or empty code falls back to default, so nothing breaks.
export function getStyle(code?: string | null): Style {
  return registry[(code ?? "").trim().toLowerCase()] ?? defaultStyle;
}

// Put on a wrapper element together with the "themed" class.
export function styleVars(style: Style): CSSProperties {
  const t = style.tokens;
  return {
    "--bg": t.bg,
    "--fg": t.fg,
    "--muted": t.muted,
    "--surface": t.surface,
    "--border": t.border,
    "--primary": t.primary,
    "--primary-fg": t.primaryFg,
    "--label": t.label,
    "--label-fg": t.labelFg,
    "--radius": t.radius,
    "--bg-pattern": t.bgPattern ?? "none",
    "--bg-pattern-size": t.bgPatternSize ?? "auto",
  } as CSSProperties;
}
