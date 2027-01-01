import { NextRequest } from "next/server";

import { requestClient } from "../../src/lib/supabase/core";
import { startAuthFixture } from "./fixture";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import { after, before, test } from "node:test";

// Route handlers import the "server-only" guard; this Node test runs outside the React Server bundle.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return { shortCircuit: true, url: new URL("../../node_modules/server-only/empty.js", import.meta.url).href };
    }
    return nextResolve(specifier, context);
  },
});

let fixture: Awaited<ReturnType<typeof startAuthFixture>>;
let saveTask: (request: NextRequest) => Promise<Response>;
const origin = "http://127.0.0.1:3100";

before(async () => {
  ({ POST: saveTask } = await import("../../src/app/workspace/work-task/save/route"));
  fixture = await startAuthFixture();
  process.env.GH_OS_AUTH_ENABLED = "true";
  process.env.GH_OS_APP_ORIGIN = origin;
  process.env.NEXT_PUBLIC_SUPABASE_URL = fixture.url;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = fixture.key;
});
after(async () => fixture.stop());

const control = (body: Record<string, unknown>) =>
  fetch(`${fixture.url}/_control`, { method: "POST", body: JSON.stringify(body) });

async function workspace(taskOutcomes: boolean) {
  await control({ reset: true });
  const account = await fetch(`${fixture.url}/_fixture`).then((response) => response.json());
  const jar = new Map<string, string>();
  const client = requestClient({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: (updates) => {
      for (const cookie of updates) jar.set(cookie.name, cookie.value);
    },
  });
  const { error } = await client.auth.signInWithPassword({ email: account.email, password: account.password });
  assert.equal(error, null);
  await control({ roleHomeData: true, taskOutcomes, permissions: ["management.read", "management.write"] });
  const post = (form: Record<string, string>) =>
    saveTask(
      new NextRequest(`${origin}/workspace/work-task/save`, {
        method: "POST",
        headers: {
          origin,
          "content-type": "application/x-www-form-urlencoded",
          cookie:
            [...jar].map(([name, value]) => `${name}=${value}`).join("; ") +
            `; gh-os-active-organization=${account.orgA}`,
        },
        body: new URLSearchParams(form),
      }),
    );
  const row = async (id: string) => {
    const result = await client
      .from("work_tasks")
      .select("*")
      .eq("organization_id", account.orgA)
      .eq("assigned_to", account.userId);
    assert.equal(result.error, null);
    return (result.data as Record<string, unknown>[]).find((entry) => entry.id === id);
  };
  return { post, row, account };
}

async function startedTask(post: (form: Record<string, string>) => Promise<Response>) {
  const id = randomUUID();
  assert.equal(
    (await post({ action: "create", id, title: "Testitehtävä", description: "", priority: "3", due: "" })).status,
    303,
  );
  assert.equal((await post({ action: "transition", id, status: "open", next: "in_progress" })).status, 303);
  return id;
}

test("done requires a recorded outcome and evidence once the completion columns exist", async () => {
  const { post, row } = await workspace(true);
  const id = await startedTask(post);
  const done = (fields: Record<string, string>) =>
    post({ action: "transition", id, status: "in_progress", next: "done", ...fields });

  assert.equal((await done({})).status, 400);
  assert.equal((await done({ outcome: "Toimitus luovutettu" })).status, 400);
  assert.equal((await done({ outcome: "  ", evidence: "Asiakas hyväksyi" })).status, 400);
  assert.equal((await done({ outcome: "Toimitus luovutettu", evidence: "javascript:alert(1)" })).status, 400);
  assert.equal((await done({ outcome: "Toimitus luovutettu", evidence: "ftp://example.invalid/file" })).status, 400);
  assert.equal((await done({ outcome: "Toimitus luovutettu", evidence: " " })).status, 400);

  // Nothing was completed by the refused attempts.
  const pending = await row(id);
  assert.equal(pending?.status, "in_progress");
  assert.equal(pending?.completed_at ?? null, null);
  assert.equal(pending?.completion_outcome ?? null, null);

  const accepted = await done({
    outcome: "Toimitus luovutettu asiakkaalle",
    evidence: "Asiakas hyväksyi sähköpostilla 31.12.",
  });
  assert.equal(accepted.status, 303);
  const completed = await row(id);
  assert.equal(completed?.status, "done");
  assert.equal(typeof completed?.completed_at, "string");
  assert.equal(completed?.completion_outcome, "Toimitus luovutettu asiakkaalle");
  assert.equal(completed?.completion_evidence, "Asiakas hyväksyi sähköpostilla 31.12.");

  // A completed task cannot be completed again with different evidence.
  assert.equal((await done({ outcome: "Toinen tulos", evidence: "https://example.com/todiste" })).status, 409);
});

test("plain references labelled with a colon are accepted as text", async () => {
  const { post } = await workspace(true);
  for (const evidence of ["Ref: 2025-01", "Email: customer approved", "Slack: message 123"]) {
    const id = await startedTask(post);
    const response = await post({
      action: "transition",
      id,
      status: "in_progress",
      next: "done",
      outcome: "Toimitus luovutettu",
      evidence,
    });
    assert.equal(response.status, 303, evidence);
  }
});

test("an evidence link must be a valid http(s) URL and is stored as the reference", async () => {
  const { post, row } = await workspace(true);
  const id = await startedTask(post);
  const done = (fields: Record<string, string>) =>
    post({ action: "transition", id, status: "in_progress", next: "done", ...fields });

  assert.equal((await done({ outcome: "Julkaisu valmistui", evidence: "https://" })).status, 400);
  assert.equal((await done({ outcome: "Julkaisu valmistui", evidence: "https://example.com/todiste" })).status, 303);
  assert.equal((await row(id))?.completion_evidence, "https://example.com/todiste");
});

test("without the completion columns the basic completion path stays unchanged", async () => {
  const { post, row } = await workspace(false);
  const id = await startedTask(post);
  assert.equal((await post({ action: "transition", id, status: "in_progress", next: "done" })).status, 303);
  const completed = await row(id);
  assert.equal(completed?.status, "done");
  assert.equal(typeof completed?.completed_at, "string");
  assert.equal(completed?.completion_outcome ?? null, null);
});

test("a recorded completion hands off to the workspace naming the task, and keeps focus mode", async () => {
  const { post } = await workspace(true);
  const id = await startedTask(post);
  const finished = await post({
    action: "transition",
    id,
    status: "in_progress",
    next: "done",
    outcome: "Toimitus luovutettu",
    evidence: "Asiakas hyväksyi",
  });
  assert.equal(finished.status, 303);
  const handoff = new URL(finished.headers.get("location") ?? "", origin);
  assert.equal(handoff.pathname, "/workspace");
  assert.equal(handoff.searchParams.get("valmis"), id);
  assert.equal(handoff.searchParams.get("focus"), null);

  const focusId = randomUUID();
  assert.equal(
    (
      await post({
        action: "create",
        id: focusId,
        title: "Fokustehtävä",
        description: "",
        priority: "2",
        due: "",
      })
    ).status,
    303,
  );
  const started = await post({
    action: "transition",
    id: focusId,
    status: "open",
    next: "in_progress",
    from: "focus",
  });
  assert.equal(started.status, 303);
  const startedURL = new URL(started.headers.get("location") ?? "", origin);
  assert.equal(startedURL.pathname, "/workspace");
  assert.equal(startedURL.searchParams.get("focus"), "1");
  assert.equal(startedURL.searchParams.get("valmis"), null);

  const focusFinished = await post({
    action: "transition",
    id: focusId,
    status: "in_progress",
    next: "done",
    outcome: "Julkaisu valmistui",
    evidence: "https://example.com/todiste",
    from: "focus",
  });
  assert.equal(focusFinished.status, 303);
  const focusHandoff = new URL(focusFinished.headers.get("location") ?? "", origin);
  assert.equal(focusHandoff.pathname, "/workspace");
  assert.equal(focusHandoff.searchParams.get("valmis"), focusId);
  assert.equal(focusHandoff.searchParams.get("focus"), "1");
});

test("an unverified completion schema fails closed instead of completing blindly", async () => {
  const { post, row } = await workspace(true);
  const id = await startedTask(post);
  await control({ roleHomeUnavailable: true });
  assert.equal(
    (
      await post({
        action: "transition",
        id,
        status: "in_progress",
        next: "done",
        outcome: "Toimitus luovutettu",
        evidence: "Asiakas hyväksyi",
      })
    ).status,
    503,
  );
  await control({ roleHomeUnavailable: false });
  assert.equal((await row(id))?.status, "in_progress");
});
