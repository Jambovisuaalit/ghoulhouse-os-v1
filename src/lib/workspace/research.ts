export type ResearchCompany = {
  name: string;
  businessId: string;
  phoneCandidate: boolean;
};

export function parseResearchBatch(description: string | null) {
  if (!description) return null;
  const header = /^GH_CALL50_(\d{8})_B([1-5]) · /u.exec(description);
  if (!header) return null;
  const day = header[1];
  const batch = Number(header[2]);
  const companies: ResearchCompany[] = [];
  const seen = new Set<string>();
  for (const line of description.split(/\r?\n/u)) {
    const row = /^\s*\d{1,2}\. ([^|@\r\n]{1,160}) \| (\d{7}-\d) \| ([P?])\s*$/u.exec(line);
    if (!row || seen.has(row[2])) continue;
    seen.add(row[2]);
    companies.push({ name: row[1].trim(), businessId: row[2], phoneCandidate: row[3] === "P" });
  }
  return { day, batch, companies: companies.slice(0, 10) };
}

export function uniqueResearchBatches<T extends { day: string; batch: number; companies: ResearchCompany[] }>(rows: T[]) {
  const batches = new Set<string>();
  const companies = new Set<string>();
  return rows.flatMap((row) => {
    const batchKey = row.day + ":" + row.batch;
    if (batches.has(batchKey)) return [];
    batches.add(batchKey);
    return [
      {
        ...row,
        companies: row.companies.filter((company) => {
          const key = row.day + ":" + company.businessId;
          if (companies.has(key)) return false;
          companies.add(key);
          return true;
        }),
      },
    ];
  });
}
