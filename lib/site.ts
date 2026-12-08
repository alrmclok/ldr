// Single place for booth-wide constants. Domain is a placeholder until confirmed.
export const site = {
  shortName: "LDR",
  fullName: "Lapak Dompet keRing",
  event: "Comifuro 24",
  domain: process.env.NEXT_PUBLIC_SITE_DOMAIN ?? "ldr.alrm.my.id",
  language: "en",
  pickupDayLabels: {
    1: "Day 1 (Sat, 15 May 2027)",
    2: "Day 2 (Sun, 16 May 2027)",
    3: "Either (Sat and Sun, 16-17 May 2027)",
  } as Record<number, string>,
} as const;
