// A style is a small set of design tokens. Styles live in code, not in Supabase.
export type StyleTokens = {
  bg: string;        // page background colour
  fg: string;        // main text
  muted: string;     // secondary text
  surface: string;   // cards, bars (may be rgba for glass)
  border: string;
  primary: string;   // buttons, active tab, stepper
  primaryFg: string; // text on primary
  label: string;     // category label bars and status chips
  labelFg: string;   // text on label bars
  radius: string;    // corner radius, e.g. "0.75rem"
  bgPattern?: string;     // optional CSS background-image drawn over bg (dots, stripes, gradients...)
  bgPatternSize?: string; // size of one pattern tile
  surfaceFilter?: string; // optional backdrop-filter on cards, e.g. "blur(14px)" (glass)
  shadow?: string;        // optional box-shadow on cards
  primaryImage?: string;  // optional gradient drawn over primary (glossy buttons)
};

export type Style = {
  code: string; // what the member types in the builder
  name: string;
  tokens: StyleTokens;
};
