import { type NextRequest, NextResponse } from "next/server";

import { requirePermission } from "@/lib/auth/authorization";
import { privateResponse } from "@/lib/auth/http";
import { commercialPdf } from "@/lib/commercial/pdf";
import { offerRow, uuid } from "@/lib/commercial/persistence";
import { workspaceContext } from "@/lib/workspace/server";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  try {
    const context = await workspaceContext();
    if (!context.active) throw Error("Denied");
    await requirePermission(context.client, context.active.id, "sales.read");
    const id = uuid.safeParse(request.nextUrl.searchParams.get("id"));
    if (!id.success) return privateResponse(new NextResponse("Asiakirjaa ei löydy.", { status: 404 }));
    const kind = request.nextUrl.searchParams.get("kind");
    let offerId = id.data;
    let contractId: string | undefined;
    if (kind === "contract") {
      const c = await context.client
        .from("commercial_contract_drafts")
        .select("id,offer_id")
        .eq("organization_id", context.active.id)
        .eq("id", id.data)
        .maybeSingle();
      if (c.error) return privateResponse(new NextResponse("Asiakirjapalvelu ei ole käytettävissä.", { status: 503 }));
      if (!c.data) return privateResponse(new NextResponse("Asiakirjaa ei löydy.", { status: 404 }));
      offerId = uuid.parse(c.data.offer_id);
      contractId = id.data;
    }
    const row = await context.client
      .from("commercial_offers")
      .select("id,company_id,opportunity_id,version,title,created_by,created_at,snapshot")
      .eq("organization_id", context.active.id)
      .eq("id", offerId)
      .maybeSingle();
    if (row.error) return privateResponse(new NextResponse("Asiakirjapalvelu ei ole käytettävissä.", { status: 503 }));
    if (!row.data) return privateResponse(new NextResponse("Asiakirjaa ei löydy.", { status: 404 }));
    const approval = await context.client
      .from("commercial_offer_approvals")
      .select("offer_id")
      .eq("organization_id", context.active.id)
      .eq("offer_id", offerId)
      .maybeSingle();
    if (approval.error) throw Error("Unverified");
    let bytes: Uint8Array;
    try {
      bytes = await commercialPdf(offerRow.parse(row.data), Boolean(approval.data), contractId);
    } catch {
      return privateResponse(
        new NextResponse(
          "PDF-sisältöä ei voitu muodostaa. Tarkista asiakirjan merkit ja sisältö. Tallennettua versiota ei muutettu.",
          { status: 422 },
        ),
      );
    }
    return privateResponse(
      new NextResponse(new Uint8Array(bytes), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="ghoulhouse-${contractId ? "sopimusluonnos" : "tarjous"}-${id.data}.pdf"`,
        },
      }),
    );
  } catch {
    return privateResponse(
      new NextResponse("Asiakirjaa ei voitu muodostaa tai käyttöoikeutta varmentaa.", { status: 403 }),
    );
  }
}
