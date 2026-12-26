import type { ReactNode } from "react";

export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info";

export function StatusBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: StatusTone }) {
  return (
    <span className="ghds-status" data-tone={tone}>
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="ghds-page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action && <div>{action}</div>}
    </header>
  );
}

export function KpiCard({
  label,
  value,
  description,
}: {
  label: string;
  value: string | number | null;
  description?: string;
}) {
  return (
    <dl className="ghds-panel ghds-kpi">
      <dt>{label}</dt>
      <dd>{value ?? "Ei tietoa"}</dd>
      {description && <dd className="ghds-muted">{description}</dd>}
    </dl>
  );
}

export function ViewState({
  kind,
  title,
  description,
  action,
}: {
  kind: "empty" | "loading" | "error" | "forbidden";
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <section className="ghds-panel ghds-state" aria-busy={kind === "loading"}>
      <div role={kind === "error" ? "alert" : "status"}>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action && <div>{action}</div>}
    </section>
  );
}

export function TableRegion({
  label,
  children,
  layout = "table",
}: {
  label: string;
  children: ReactNode;
  layout?: "table" | "board";
}) {
  return (
    <section className="ghds-table-region" data-layout={layout} aria-label={label}>
      {children}
    </section>
  );
}
