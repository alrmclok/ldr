// Landing page countdown. Step 9 (template copy): change this date per booth.
export const EVENT_START = "2027-05-15"; // first day of Comifuro 24, Jakarta time

// Whole days until the event, or null once it has started.
export function daysUntilEvent(now: number): number | null {
  const start = new Date(`${EVENT_START}T00:00:00+07:00`).getTime();
  const d = Math.ceil((start - now) / 86_400_000);
  return d > 0 ? d : null;
}
