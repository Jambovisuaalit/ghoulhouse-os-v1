import "server-only";

import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";

import { ACTIVE_ORGANIZATION, loadWorkspace } from "./context";

export async function workspaceContext() {
  const client = await createClient();
  const selected = (await cookies()).get(ACTIVE_ORGANIZATION)?.value;
  return { client, ...(await loadWorkspace(client, selected)) };
}
