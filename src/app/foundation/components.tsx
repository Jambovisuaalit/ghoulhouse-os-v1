import type { ReactNode } from "react";

export function Panel({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <section
      className="gh-panel"
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      tabIndex={id ? -1 : undefined}
    >
      {children}
    </section>
  );
}

export function Status({ children }: { children: ReactNode }) {
  return <span className="gh-status mt-3">{children}</span>;
}
