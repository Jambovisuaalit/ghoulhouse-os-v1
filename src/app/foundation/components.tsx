import type { ReactNode } from "react";

export function Panel({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <section className="gh-panel scroll-mt-4" id={id}>
      {children}
    </section>
  );
}

export function Status({ children }: { children: ReactNode }) {
  return <span className="gh-status mt-3">{children}</span>;
}
