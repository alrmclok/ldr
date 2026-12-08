import { site } from "@/lib/site";

// pickup_day: 1 and 2 are event days, 0 means "either day, not decided yet"
// (the buyer sorts it out with the booth outside the app).
export const EITHER_DAY = 0;

export function pickupLabel(n: number): string {
  if (n === EITHER_DAY) return "Either day (undecided)";
  return site.pickupDayLabels[n] ?? `Day ${n}`;
}

// For sentences: "Pick it up ..." + this
export function pickupSentence(n: number): string {
  return n === EITHER_DAY ? "on either day" : `on ${pickupLabel(n)}`;
}

// Extra sentence for undecided orders, "" otherwise.
export function pickupNote(n: number): string {
  return n === EITHER_DAY ? " Please confirm the day with the booth first." : "";
}
