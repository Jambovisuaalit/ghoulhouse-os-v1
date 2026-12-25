import { Card } from "@/components/ui/card";

export function Showcase() {
  return (
    <section aria-label="Sovelluksen esikatselu">
      <Card className="rounded-lg p-6">
        <h2 className="text-xl font-semibold">GhoulHouse OS</h2>
        <p className="text-muted-foreground text-sm">Kehitysympäristö</p>
      </Card>
    </section>
  );
}
