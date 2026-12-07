// A style is a small set of design tokens. Styles live in code, not in Supabase.
export type StyleTokens = {
  bg: string;        // page background colour
  fg: string;        // main text
  muted: string;     // secondary text
  surface: string;   // cards, bars
  border: string;
  primary: string;   // buttons, active tab, stepper
  primaryFg: string; // text on primary
  label: string;     // category label bars and status chips
  labelFg: string;   // text on label bars
  radius: string;    // corner radius, e.g. "0.75rem"
  bgPattern?: string;     // optional CSS background-image drawn over bg (dots, stripes...)
  bgPatternSize?: string; // size of one pattern tile
};

export type Style = {
  code: string; // what the member types in the builder
  name: string;
  tokens: StyleTokens;
};
