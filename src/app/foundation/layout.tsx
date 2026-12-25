import type { ReactNode } from "react";

import Link from "next/link";

const sections = ["Työpöytä", "Myynti ja CRM", "Asiakkuudet", "Tuotanto", "Talous", "Asetukset"];

export default function FoundationLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#111111] lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="bg-[#111111] p-5 text-white">
        <Link className="text-xl font-bold" href="/foundation">
          GhoulHouse <span className="text-[#F7F4EF]">OS</span>
        </Link>
        <nav aria-label="Työtilan navigaatio" className="mt-6 flex flex-wrap gap-2 lg:flex-col">
          {sections.map((section, index) => (
            <Link
              className="rounded-md px-3 py-3 text-sm hover:bg-white/10 focus-visible:outline-2"
              href={`/foundation#module-${index}`}
              key={section}
            >
              {section}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 p-4 sm:p-8">{children}</main>
    </div>
  );
}
