import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { WorkspaceConflict, WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";

import { opportunityUpdate } from "./workflow";

const id = z.uuid();
const timestamp = z.string().refine((value) => Number.isFinite(Date.parse(value)));
const currentSchema = z.object({
  id,
  organization_id: id,
  prospect_id: id,
  assigned_to: id,
  stage_id: id,
  updated_at: timestamp,
});

// Preflight for the existing mutation, not another stage writer. Database triggers remain authoritative.
export async function updateOpportunity(
  client: SupabaseClient,
  organization: string,
  userId: string,
  form: Record<string, string>,
) {
  for (const permission of ["sales.read", "sales.update"] as const) {
    const identity = await requirePermission(client, organization, permission).catch(() => {
      throw new WorkspaceDenied();
    });
    if (identity.userId !== userId) throw new WorkspaceDenied();
  }
  const opportunityId = id.parse(form.opportunity_id);
  const prospectId = id.parse(form.prospect_id);
  const input = opportunityUpdate.parse(form);
  const result = await client
    .from("sales_opportunities")
    .select("id,organization_id,prospect_id,assigned_to,stage_id,updated_at")
    .eq("organization_id", organization)
    .eq("prospect_id", prospectId)
    .eq("assigned_to", userId)
    .eq("id", opportunityId)
    .maybeSingle();
  if (result.error) throw new WorkspaceUnavailable();
  const current = currentSchema.safeParse(result.data);
  if (
    !current.success ||
    current.data.id !== opportunityId ||
    current.data.organization_id !== organization ||
    current.data.prospect_id !== prospectId ||
    current.data.assigned_to !== userId
  )
    throw new WorkspaceDenied();
  if (
    (form.expected_stage_id && id.parse(form.expected_stage_id) !== current.data.stage_id) ||
    (form.expected_updated_at && timestamp.parse(form.expected_updated_at) !== current.data.updated_at)
  ) {
    throw new WorkspaceConflict();
  }
  const target = await client
    .from("sales_pipeline_stages")
    .select("id,organization_id,active")
    .eq("organization_id", organization)
    .eq("id", input.stage_id)
    .eq("active", true)
    .maybeSingle();
  if (target.error) throw new WorkspaceUnavailable();
  const parsed = z.object({ id, organization_id: id, active: z.literal(true) }).safeParse(target.data);
  if (!parsed.success || parsed.data.id !== input.stage_id || parsed.data.organization_id !== organization) {
    throw new Error("Active target stage required");
  }
  if (current.data.stage_id !== input.stage_id) {
    const transition = await client
      .from("sales_stage_transitions")
      .select("from_stage_id,to_stage_id")
      .eq("organization_id", organization)
      .eq("from_stage_id", current.data.stage_id)
      .eq("to_stage_id", input.stage_id)
      .maybeSingle();
    if (transition.error) throw new WorkspaceUnavailable();
    if (transition.data?.from_stage_id !== current.data.stage_id || transition.data?.to_stage_id !== input.stage_id) {
      throw new Error("Stage transition not allowed");
    }
  }
  // The same atomic UPDATE triggers the existing immutable company_events audit. A stale/no-op retry
  // cannot report a second success or overwrite a newer action. RLS and DB eligibility are NOT replaced.
  const updated = await client
    .from("sales_opportunities")
    .update(input)
    .eq("organization_id", organization)
    .eq("prospect_id", prospectId)
    .eq("assigned_to", userId)
    .eq("id", opportunityId)
    .eq("stage_id", current.data.stage_id)
    .eq("updated_at", current.data.updated_at)
    .select("id")
    .single();
  if (!updated.data && (!updated.error || updated.error.code === "PGRST116")) throw new WorkspaceConflict();
  return updated;
}
