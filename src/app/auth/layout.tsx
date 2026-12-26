import type { ReactNode } from "react";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="gh-auth lg:grid lg:grid-cols-[40%_60%]">
      <aside className="gh-auth-brand flex flex-col justify-between p-6 lg:min-h-dvh lg:p-12">
        <p className="text-xl tracking-tight">
          <strong>GHOULHOUSE</strong> <em>OS</em>
        </p>
        <div className="hidden lg:block">
          <h2 className="text-5xl leading-tight">
            HALLITSE.
            <br />
            JOHDA.
            <br />
            <em>KASVA.</em>
          </h2>
          <p className="mt-6 text-sm text-neutral-300">Yrityksen toiminta yhdessä työtilassa.</p>
        </div>
        <p className="hidden text-xs text-neutral-300 lg:block">GHOULHOUSE / YHTEINEN TYÖTILA</p>
      </aside>
      <main id="auth-content" tabIndex={-1} className="flex min-w-0 items-center justify-center px-4 py-10 lg:px-12">
        <section
          aria-label="GhoulHouse OS -kirjautuminen"
          className="gh-auth-card w-full max-w-md space-y-6 rounded-lg border p-6 sm:p-8"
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
