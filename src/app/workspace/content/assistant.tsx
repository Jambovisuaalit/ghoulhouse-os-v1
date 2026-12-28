"use client";
import { useState } from "react";

import { type ContentCompany, contentPrompt, type Strategy } from "@/lib/content/planning";

export function ContentAssistant({ company, strategy }: { company?: ContentCompany; strategy?: Strategy }) {
  const [request, setRequest] = useState("12 yksilöllistä julkaisuehdotusta kuukaudelle");
  const [copied, setCopied] = useState("");
  const prompt = contentPrompt(company, strategy, request);
  return (
    <section className="ghds-panel min-w-0 space-y-4">
      <h2 className="text-xl font-semibold">AI-sisältöavustaja</h2>
      <p className="text-sm text-muted-foreground">
        Muodosta valmiiksi asiakasstrategiaan perustuva pyyntö. Automaattista AI-rajapintaa ei ole kytketty; avaa
        ChatGPT ja liitä pyyntö itse. Sisältö ei poistu tästä sovelluksesta automaattisesti.
      </p>
      <label className="block text-sm font-medium">
        Mitä suunnitellaan?
        <select
          value={request}
          onChange={(event) => {
            setRequest(event.target.value);
            setCopied("");
          }}
          className="w-full bg-background rounded-md border p-3 mt-2"
        >
          <option>12 yksilöllistä julkaisuehdotusta kuukaudelle</option>
          <option>valmis luonnos julkaisun kuvatekstiksi ja CTA:ksi</option>
          <option>viikon julkaisusuunnitelma kanavineen</option>
          <option>karusellin sivukohtainen rakenne ja visuaalinen ohje</option>
          <option>Reelin käsikirjoitus ja kuvaustarpeet</option>
        </select>
      </label>
      <label className="block text-sm font-medium">
        Valmis AI-ohje
        <textarea rows={9} className="w-full bg-background rounded-md border p-3 mt-2" value={prompt} readOnly />
      </label>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="gh-primary-action"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(prompt);
              setCopied("AI-ohje kopioitu.");
            } catch {
              setCopied("Valitse ja kopioi ohje tekstikentästä.");
            }
          }}
        >
          Kopioi AI-ohje
        </button>
        <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer" className="gh-secondary-action">
          Avaa ChatGPT
        </a>
      </div>
      <p role="status" className="text-sm">
        {copied}
      </p>
      <p className="text-sm text-muted-foreground">
        Tarkista luonnoksen faktat, tekijänoikeudet ja lupa-asioiden tila. Tallenna hyväksyttäväksi valmisteltu luonnos
        julkaisukalenteriin.
      </p>
    </section>
  );
}
