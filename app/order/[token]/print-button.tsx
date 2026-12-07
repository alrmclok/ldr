"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-fg print:hidden"
    >
      Print / Save as PDF
    </button>
  );
}
