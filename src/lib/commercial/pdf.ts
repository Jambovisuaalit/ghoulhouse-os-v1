import { PDFDocument, StandardFonts } from "pdf-lib";

import type { OfferDocument } from "./persistence";
import { money } from "./persistence";

// Only persisted immutable snapshots; never client-provided totals or remote assets.
// Finnish Latin text is supported. Unsupported WinAnsi characters fail, never
// silently substitute contractual content; Unicode font expansion is a release gate.
export async function commercialPdf(offer: OfferDocument, approved: boolean, contractId?: string) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.setTitle(contractId ? "Sopimusluonnos" : "Tarjous");
  pdf.setAuthor("GhoulHouse OS");
  pdf.setCreationDate(new Date(offer.created_at));
  pdf.setModificationDate(new Date(offer.created_at));
  let page = pdf.addPage([595.28, 841.89]);
  let y = 790;
  const write = (value: string) => {
    for (const paragraph of value.split(/\r?\n/)) {
      let line = "";
      for (const character of paragraph) {
        font.encodeText(character);
        if (font.widthOfTextAtSize(line + character, 11) > 490) {
          if (y < 55) {
            page = pdf.addPage([595.28, 841.89]);
            y = 790;
          }
          page.drawText(line, { x: 50, y, size: 11, font });
          y -= 16;
          line = "";
        }
        line += character;
      }
      if (y < 55) {
        page = pdf.addPage([595.28, 841.89]);
        y = 790;
      }
      page.drawText(line, { x: 50, y, size: 11, font });
      y -= 18;
    }
  };
  let heading = "TARJOUSLUONNOS - EI HYVÄKSYTTY";
  if (approved) heading = "TARJOUS - SISÄISESTI HYVÄKSYTTY";
  if (contractId) heading = "SOPIMUSLUONNOS - EI ALLEKIRJOITETTU";
  write(heading);
  write(`Tarjous ${offer.id} / versio ${offer.version}`);
  if (contractId) write(`Sopimusluonnos ${contractId}`);
  write(offer.title);
  write(`${offer.snapshot.company_name} / Y-tunnus ${offer.snapshot.business_id}`);
  for (const line of offer.snapshot.lines) {
    write(`${line.name} / ${line.quantity} ${line.unit} / ${money(line.net_unit_cents)} (ilman ALV)`);
    write(line.description);
    write(
      `Netto ${money(line.net_cents)} / ALV ${(line.tax_basis_points / 100).toLocaleString("fi-FI")} %: ${money(line.tax_cents)}`,
    );
  }
  write(`Yhteensä ilman ALV: ${money(offer.snapshot.net_cents)}`);
  write(`ALV yhteensä: ${money(offer.snapshot.tax_cents)}`);
  write(`Yhteensä: ${money(offer.snapshot.total_cents)}`);
  write("Versioon tallennetut ehdot:");
  write(offer.snapshot.terms);
  write("ALV pyöristetään riveittäin lähimpään senttiin, puolikas ylöspäin.");
  write("Sisäinen hyväksyntä ei ole asiakkaan hyväksyntä tai allekirjoitus.");
  return pdf.save({ useObjectStreams: false });
}
