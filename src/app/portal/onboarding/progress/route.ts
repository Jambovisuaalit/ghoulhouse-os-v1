import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { authForm } from "@/lib/auth/forms";
import { authRedirect, privateResponse, routeClient, sameOriginPost } from "@/lib/auth/http";
import { verifiedPasswordUser } from "@/lib/auth/session";
import { portalLocale, portalPath } from "@/lib/portal/guide-content";
import { authConfig } from "@/lib/supabase/config";

export async function POST(request: NextRequest) {
  try {
    if (!sameOriginPost(request)) return privateResponse(new NextResponse("Pyyntö estetty.", { status: 403 }));
    const response = authRedirect("/portal/onboarding");
    const client = routeClient(request, response);
    const { intent, lang, expected_step } = await authForm(request);
    const locale = portalLocale(lang);
    response.headers.set("Location", new URL(portalPath("/portal/onboarding", locale), authConfig().origin).toString());
    if (!["back", "next", "skip"].includes(intent))
      return privateResponse(new NextResponse("Virheellinen pyyntö.", { status: 400 }));
    const user = await verifiedPasswordUser(client);
    if (!user?.email) return authRedirect("/portal/sign-in");
    const { data: access, error: accessError } = await client
      .from("customer_portal_access")
      .select("id")
      .eq("user_id", user.id)
      .eq("invited_email", user.email.trim().toLowerCase())
      .eq("status", "active")
      .is("revoked_at", null)
      .limit(2);
    if (accessError || access?.length !== 1)
      return privateResponse(new NextResponse("Pääsy estetty.", { status: 403 }));
    const accessId = access[0].id;
    const { data: current, error } = await client
      .from("customer_portal_onboarding")
      .select("current_step, completed_at, skipped_at, updated_at")
      .eq("access_id", accessId)
      .eq("onboarding_version", 1)
      .maybeSingle();
    if (error) throw error;
    if (current?.completed_at || current?.skipped_at) {
      response.headers.set("Location", new URL(portalPath("/portal", locale), authConfig().origin).toString());
      return response;
    }
    const step = current?.current_step ?? 1;
    if (!/^[1-5]$/.test(expected_step ?? "") || Number(expected_step) !== step) return response;
    const skip = intent === "skip";
    const complete = intent === "next" && step === 5;
    const next = skip ? step : complete ? 5 : Math.max(1, Math.min(5, step + (intent === "back" ? -1 : 1)));
    const now = new Date().toISOString();
    const values = { current_step: next, completed_at: complete ? now : null, skipped_at: skip ? now : null };
    const write = current
      ? await client
          .from("customer_portal_onboarding")
          .update(values)
          .eq("access_id", accessId)
          .eq("onboarding_version", 1)
          .eq("updated_at", current.updated_at)
          .is("completed_at", null)
          .is("skipped_at", null)
          .select("access_id")
          .single()
      : await client
          .from("customer_portal_onboarding")
          .insert({ access_id: accessId, onboarding_version: 1, ...values })
          .select("access_id")
          .single();
    if (write.error || !write.data) throw new Error("Progress not saved");
    if (complete || skip)
      response.headers.set("Location", new URL(portalPath("/portal", locale), authConfig().origin).toString());
    return response;
  } catch {
    return privateResponse(new NextResponse("Etenemistä ei voitu tallentaa. Yritä uudelleen.", { status: 503 }));
  }
}
