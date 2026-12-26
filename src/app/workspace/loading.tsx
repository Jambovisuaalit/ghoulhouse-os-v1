import { Skeleton } from "@/components/ui/skeleton";

export default function LoadingWorkspace() {
  return (
    <section aria-busy="true" className="flex flex-col gap-5">
      <p role="status">Varmennetaan työtilan tietoja…</p>
      <Skeleton className="h-9 w-60" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {["one", "two", "three", "four"].map((key) => (
          <Skeleton className="h-28" key={key} />
        ))}
      </div>
      <Skeleton className="h-64 w-full" />
    </section>
  );
}
