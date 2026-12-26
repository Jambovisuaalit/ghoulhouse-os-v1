import type { ReactNode } from "react";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main
      id="auth-content"
      tabIndex={-1}
      className="bg-background text-foreground flex min-h-screen items-center justify-center px-4 py-10"
    >
      <section
        aria-label="GhoulHouse OS -kirjautuminen"
        className="bg-card w-full max-w-md space-y-6 rounded-lg border p-6 shadow-sm sm:p-8"
      >
        <a href="#auth-content" className="sr-only focus:not-sr-only">
          Siirry sisältöön
        </a>
        <p className="text-sm font-semibold">GhoulHouse OS</p>
        {children}
      </section>
    </main>
  );
}
