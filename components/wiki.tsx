import Link from "next/link";
import type { ReactNode } from "react";

// Wikipedia-style frame: tabs on top, white article sheet. Used by /about/[name].
export function WikiFrame({ right, children }: { right?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#F6F6F6] font-sans text-[#202122]">
      <div className="border-b border-[#A7D7F9] bg-[#F6F6F6] pt-3">
        <div className="mx-auto flex max-w-4xl items-end justify-between px-4 sm:px-8">
          <div className="flex text-xs">
            <span className="-mb-px border border-b-white border-[#A7D7F9] bg-white px-3 py-1.5 font-bold text-[#202122]">
              Article
            </span>
            <Link href="/" className="border-r border-t border-[#A7D7F9] bg-[#E8F2F8] px-3 py-1.5 text-[#0645AD]">
              Main page
            </Link>
          </div>
          {right && <div className="hidden gap-3 pb-1.5 text-xs text-[#0645AD] sm:flex">{right}</div>}
        </div>
      </div>
      <div className="mx-auto max-w-4xl border-x border-b border-[#A7D7F9] bg-white px-5 py-6 sm:px-8 sm:py-8">
        {children}
      </div>
    </div>
  );
}

export function WikiH2({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="scroll-mt-4 border-b border-[#A2A9B1] pb-1 font-serif text-xl font-normal">
      {children} <span className="font-mono text-xs text-[#54595D]">[edit]</span>
    </h2>
  );
}
