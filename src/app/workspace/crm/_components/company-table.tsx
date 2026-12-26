"use client";
import Link from "next/link";

import { type Column, DataTable } from "@/components/entity/data-table";
import { StatusBadge } from "@/components/ghoulhouse/patterns";
import type { Company } from "@/lib/crm/production";

export function CompanyTable({ companies, userId }: { companies: Company[]; userId: string }) {
  const columns: Column<Company>[] = [
    {
      id: "name",
      label: "Yritys",
      value: (c) => c.name,
      render: (c) => (
        <Link className="font-medium underline" href={`/workspace/crm/company?id=${c.id}`}>
          {c.name}
        </Link>
      ),
    },
    { id: "business_id", label: "Y-tunnus", value: (c) => c.business_id },
    {
      id: "industry",
      label: "Toimiala",
      value: (c) => ({ remodeling: "Remontointi", other: "Muu", unknown: "Vahvistamatta" })[c.industry],
    },
    { id: "municipality", label: "Paikkakunta", value: (c) => c.municipality || "Ei tietoa" },
    {
      id: "assigned_to",
      label: "Vastuuhenkilö",
      value: (c) => {
        if (c.assigned_to === userId) return "Sinä";
        return c.assigned_to ? "Organisaation myyjä" : "Vapaa";
      },
    },
    {
      id: "status",
      label: "Kontaktointitila",
      value: (c) => c.status,
      render: (c) => (
        <StatusBadge
          tone={({ ESTO: "danger", OK: "success", HOLD: "neutral", EPÄSELVÄ: "neutral" } as const)[c.status]}
        >
          {c.status}
        </StatusBadge>
      ),
    },
    { id: "icp_score", label: "ICP / 100", value: (c) => c.icp_score },
    { id: "next_action", label: "Seuraava toimenpide", value: (c) => c.next_action || "Ei määritetty" },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-muted-foreground text-xs">
        Taulukon haku, sarakkeet ja lajittelu koskevat nykyistä palvelinsivua (enintään 50 yritystä). Yläpuolen
        rekisterihaku kohdistuu koko sallittuun rekisteriin.
      </p>
      <DataTable rows={companies} columns={columns} pageSize={50} />
    </div>
  );
}
