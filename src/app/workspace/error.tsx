"use client";
import Link from "next/link";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <Alert>
      <AlertTitle>Työtilan lataaminen epäonnistui</AlertTitle>
      <AlertDescription>
        <p>
          Tietoja tai käyttöoikeuksia ei voitu varmentaa. Tallennuksen onnistumista ei voi päätellä tästä näkymästä.
          Tarkista tietue ennen saman muutoksen lähettämistä uudelleen.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Button type="button" variant="outline" onClick={reset}>
            Yritä ladata uudelleen
          </Button>
          <Button asChild variant="outline">
            <Link href="/workspace">Palaa työpöydälle</Link>
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
