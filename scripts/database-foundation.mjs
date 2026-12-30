import { PGlite } from "@electric-sql/pglite";

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// No URL, network connection, production credentials or configurable database target.
// This runner always creates a fresh, disposable in-memory PostgreSQL database.
const root = new URL("../", import.meta.url);
const mode = process.argv[2] ?? "test";
assert.ok(["test", "types", "check-types"].includes(mode), "Unknown mode");
let assertions = 0;
const db = new PGlite();
const notices = {
  onNotice: (notice) => {
    if (notice.message?.startsWith("PASS:")) assertions++;
  },
};
try {
  await db.exec(await readFile(new URL("supabase/tests/rbac/postgres-auth-fixture.sql", root), "utf8"));
  const migrationNames = (await readdir(new URL("supabase/migrations/", root)))
    .filter((name) => /^\d{14}_.+\.sql$/.test(name))
    .sort();
  const manifest = JSON.parse(await readFile(new URL("supabase/migration-manifest.json", root), "utf8"));
  assert.equal(manifest.version, 1, "Unsupported migration manifest");
  assert.deepEqual(
    migrationNames,
    manifest.migrations.map((entry) => entry.file),
    "Migration order differs from reviewed manifest",
  );
  const hashes = [];
  for (const name of migrationNames) {
    const sql = await readFile(new URL(`supabase/migrations/${name}`, root), "utf8");
    const digest = createHash("sha256").update(sql).digest("hex");
    assert.equal(
      digest,
      manifest.migrations.find((entry) => entry.file === name)?.sha256,
      `Migration changed: ${name}`,
    );
    hashes.push(`${name}: ${digest}`);
    if (mode === "test" && name.includes("_revenue_engine_database_v1")) {
      await db.exec(await readFile(new URL("supabase/tests/revenue/upgrade-fixture.sql", root), "utf8"));
    }
    await db.exec(sql);
    if (mode === "test" && name.includes("_revenue_engine_database_v1")) {
      const before = assertions;
      await db.exec(await readFile(new URL("supabase/tests/revenue/revenue-test.sql", root), "utf8"), notices);
      assert.equal(assertions - before, 94, "Existing Revenue Engine regressions must pass before additive upgrade");
    }
    if (mode === "test" && name.includes("_rbac_rls_foundation_v1")) {
      await db.exec(await readFile(new URL("supabase/tests/rbac/foundation-test.sql", root), "utf8"), notices);
    }
    if (mode === "test" && name.includes("_gh_os_database_foundation_v1")) {
      await db.exec(await readFile(new URL("supabase/tests/database/foundation-test.sql", root), "utf8"), notices);
      await db.exec(await readFile(new URL("supabase/tests/eu/tenant-boundaries.sql", root), "utf8"), notices);
      assert.equal(assertions, 632, "Expected the full baseline, metadata and EU tenant assertion set");
    }
  }
  if (mode === "test") {
    const baselineAssertions = assertions;
    await db.exec(await readFile(new URL("supabase/tests/revenue/company-master-test.sql", root), "utf8"), notices);
    assert.equal(assertions - baselineAssertions, 31, "Company master critical acceptance coverage missing");
    const guardAssertions = assertions;
    await db.exec(await readFile(new URL("supabase/tests/database/crm-approval-guard.sql", root), "utf8"), notices);
    assert.equal(assertions - guardAssertions, 3, "Legacy approval regression coverage missing");
    const commercialBefore = assertions;
    await db.exec(await readFile(new URL("supabase/tests/commercial/acceptance.sql", root), "utf8"), notices);
    assert.equal(assertions - commercialBefore, 26, "Commercial acceptance missing");
    const masterDataBefore = assertions;
    await db.exec(
      await readFile(new URL("supabase/tests/commercial/master-data-enforcement.sql", root), "utf8"),
      notices,
    );
    assert.equal(assertions - masterDataBefore, 32, "Master data enforcement acceptance missing");
    const registryBefore = assertions;
    await db.exec(await readFile(new URL("supabase/tests/revenue/company-registry-test.sql", root), "utf8"), notices);
    assert.equal(assertions - registryBefore, 16, "Company registry owner isolation coverage missing");
    const queueBefore = assertions;
    await db.exec(
      await readFile(new URL("supabase/tests/revenue/verified-queue-assignment-test.sql", root), "utf8"),
      notices,
    );
    assert.equal(assertions - queueBefore, 10, "Verified queue allocation coverage missing");
    const followupBefore = assertions;
    await db.exec(await readFile(new URL("supabase/tests/revenue/contact-followup-test.sql", root), "utf8"), notices);
    assert.equal(assertions - followupBefore, 8, "Follow-up idempotency coverage missing");
    const activeBefore = assertions;
    await db.exec(
      await readFile(new URL("supabase/tests/commercial/active-catalog-read-test.sql", root), "utf8"),
      notices,
    );
    assert.equal(assertions - activeBefore, 5, "Active catalog read coverage missing");
    const lifecycleBefore = assertions;
    await db.exec(
      await readFile(new URL("supabase/tests/commercial/contract-lifecycle-test.sql", root), "utf8"),
      notices,
    );
    assert.equal(assertions - lifecycleBefore, 45, "Contract evidence lifecycle coverage missing");
    await db.exec(await readFile(new URL("supabase/audit/database-inventory.sql", root), "utf8"));
    const version = await db.query("select version() as version");
    console.log(version.rows[0].version);
    console.log(
      `PASS ${assertions} PostgreSQL assertions; ${migrationNames.length} migrations applied to disposable memory only`,
    );
  } else {
    const columns =
      await db.query(`select c.table_name,c.column_name,c.is_nullable,c.column_default,c.udt_name,c.is_identity,c.is_generated,t.table_type
      from information_schema.columns c join information_schema.tables t using (table_catalog,table_schema,table_name)
      where c.table_schema='public' order by c.table_name,c.ordinal_position`);
    const tables = [
      ...new Set(columns.rows.filter((row) => row.table_type === "BASE TABLE").map((row) => row.table_name)),
    ];
    const views = [...new Set(columns.rows.filter((row) => row.table_type === "VIEW").map((row) => row.table_name))];
    const quote = (value) => JSON.stringify(value);
    const tsType = (column) => {
      const types = {
        uuid: "string",
        text: "string",
        timestamptz: "string",
        date: "string",
        _text: "string[]",
        bool: "boolean",
        int2: "number",
        int4: "number",
        int8: "number",
        numeric: "number",
        json: "Json",
        jsonb: "Json",
      };
      assert.ok(Object.hasOwn(types, column.udt_name), `Unsupported database type: ${column.udt_name}`);
      return types[column.udt_name] + (column.is_nullable === "YES" ? " | null" : "");
    };
    const foreignKeys = await db.query(`select c.conname as name, a.relname as source, b.relname as target,
      array(select attname from unnest(c.conkey) with ordinality k(num,ord) join pg_attribute on attrelid=c.conrelid and attnum=k.num order by k.ord) as columns,
      array(select attname from unnest(c.confkey) with ordinality k(num,ord) join pg_attribute on attrelid=c.confrelid and attnum=k.num order by k.ord) as targets,
      nb.nspname as target_schema
      from pg_constraint c join pg_class a on a.oid=c.conrelid join pg_namespace na on na.oid=a.relnamespace
      join pg_class b on b.oid=c.confrelid join pg_namespace nb on nb.oid=b.relnamespace
      where c.contype='f' and na.nspname='public' order by a.relname,c.conname`);
    let output = `// GENERATED from a disposable PostgreSQL catalog by scripts/database-foundation.mjs. Do not edit.\n// Source migration SHA-256:\n${hashes.map((hash) => `// ${hash}`).join("\n")}\n// This is the candidate schema, NOT an attestation of the remote database.\nexport type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];\n\nexport type Database = {\n  public: {\n    Tables: {\n`;
    for (const table of tables) {
      const fields = columns.rows.filter((row) => row.table_name === table);
      output += `      ${quote(table)}: {\n`;
      for (const operation of ["Row", "Insert", "Update"]) {
        output += `        ${operation}: {\n`;
        for (const field of fields) {
          if (field.is_generated !== "NEVER" && operation !== "Row") {
            output += `          ${quote(field.column_name)}?: never;\n`;
            continue;
          }
          const optional =
            operation === "Update" ||
            (operation === "Insert" &&
              (field.is_nullable === "YES" || field.column_default !== null || field.is_identity === "YES"));
          output += `          ${quote(field.column_name)}${optional ? "?" : ""}: ${tsType(field)};\n`;
        }
        output += "        };\n";
      }
      output += "        Relationships: [\n";
      for (const fk of foreignKeys.rows.filter((fk) => fk.source === table && fk.target_schema === "public")) {
        output += `          { foreignKeyName: ${quote(fk.name)}; columns: ${JSON.stringify(fk.columns)}; isOneToOne: false; referencedRelation: ${quote(fk.target)}; referencedColumns: ${JSON.stringify(fk.targets)} },\n`;
      }
      output += "        ];\n      };\n";
    }
    const functions = await db.query(`select p.proname,pg_get_function_result(p.oid) as result,p.proargnames as names,
      array(select format_type(t,null) from unnest(p.proargtypes::oid[]) t) as types
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by p.proname`);
    output += "    };\n    Views: {\n";
    for (const view of views) {
      output += `      ${quote(view)}: { Row: {\n`;
      for (const field of columns.rows.filter((row) => row.table_name === view)) {
        output += `          ${quote(field.column_name)}: ${tsType(field)};\n`;
      }
      output += "        }; Relationships: [] };\n";
    }
    output += "    };\n    Functions: {\n";
    const rpcType = (type) => {
      const types = {
        uuid: "string",
        "uuid[]": "string[]",
        text: "string",
        boolean: "boolean",
        jsonb: "Json",
        integer: "number",
        "timestamp with time zone": "string",
      };
      assert.ok(Object.hasOwn(types, type), `Unsupported RPC type: ${type}`);
      return types[type];
    };
    for (const fn of functions.rows) {
      output += `      ${quote(fn.proname)}: { Args: { ${fn.names.map((name, i) => `${quote(name)}: ${rpcType(fn.types[i])}`).join("; ")} }; Returns: ${rpcType(fn.result)} };\n`;
    }
    output += "    };\n    Enums: { [_ in never]: never };\n    CompositeTypes: { [_ in never]: never };\n  };\n};\n";
    const target = new URL("src/types/database.generated.ts", root);
    output = execFileSync(
      process.execPath,
      [
        fileURLToPath(new URL("node_modules/@biomejs/biome/bin/biome", root)),
        "format",
        `--stdin-file-path=${fileURLToPath(target)}`,
      ],
      { input: output, encoding: "utf8", cwd: fileURLToPath(root) },
    );
    if (mode === "check-types") {
      assert.equal(await readFile(target, "utf8"), output, "Generated types have drifted; run npm run db:types");
      console.log("PASS generated types match PostgreSQL catalogs and migration hashes");
    } else {
      await writeFile(target, output);
      console.log(
        `Generated ${tables.length} tables from PostgreSQL catalog: ${fileURLToPath(target).split("/").pop()}`,
      );
    }
  }
} finally {
  await db.close();
}
