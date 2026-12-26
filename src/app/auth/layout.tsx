import type { ReactNode } from "react";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background text-foreground min-h-dvh lg:grid lg:grid-cols-[46%_54%]">
      <aside className="flex flex-col justify-between bg-[#111111] p-6 text-white lg:min-h-dvh lg:p-12">
        <p className="text-xl font-black tracking-tight">
          GHOULHOUSE <span className="text-[#ff777b]">OS</span>
        </p>
        <div className="hidden lg:block">
          <p className="text-5xl leading-tight font-black">
            HALLITSE.
            <br />
            JOHDA.
            <br />
            <span className="text-[#ff777b]">KASVA.</span>
          </p>
          <p className="mt-6 text-sm text-neutral-300">Yrityksen toiminta yhdessä työtilassa.</p>
        </div>
        <p className="hidden text-xs text-neutral-300 lg:block">GHOULHOUSE / INTERNAL WORKSPACE</p>
      </aside>
      <main id="auth-content" tabIndex={-1} className="flex min-w-0 items-center justify-center px-4 py-10 lg:px-12">
        <section
          aria-label="GhoulHouse OS -kirjautuminen"
          className="bg-card text-card-foreground w-full max-w-md space-y-6 rounded-lg border p-6 sm:p-8"
        >
          <a href="#auth-content" className="sr-only focus:not-sr-only">
            Siirry sisältöön
          </a>
          {children}
        </section>
      </main>
    </div>
  );
}
