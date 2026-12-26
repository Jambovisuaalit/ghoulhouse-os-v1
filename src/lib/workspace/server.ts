import "server-only";

import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";

import { ACTIVE_ORGANIZATION, loadWorkspace, WorkspaceDenied } from "./context";

export async function workspaceContext(requireSelectedOrganization = true) {
  const client = await createClient();
  const selected = (await cookies()).get(ACTIVE_ORGANIZATION)?.value;
  const context = await loadWorkspace(client, selected);
  if (requireSelectedOrganization && !context.active) throw new WorkspaceDenied();
  return { client, ...context };
}
