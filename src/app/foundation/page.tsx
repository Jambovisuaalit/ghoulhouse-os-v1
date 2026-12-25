import Link from "next/link";

const sections = ["Työpöytä", "Myynti ja CRM", "Asiakkuudet", "Tuotanto", "Talous", "Asetukset"];

export default function FoundationPage() {
  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#111111] lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="bg-[#111111] p-5 text-white">
        <Link className="font-bold text-xl" href="/foundation">GhoulHouse <span className="text-[#F7F4EF]">OS</span></Link>
        <nav aria-label="Työtilan navigaatio" className="mt-6 flex flex-wrap gap-2 lg:flex-col">
          {sections.map((section, index) => (
            <a className="rounded-md px-3 py-3 text-sm hover:bg-white/10 focus-visible:outline-2" href={`#module-${index}`} key={section}>{section}</a>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 p-4 sm:p-8">
        <header className="border-[#E6DFD5] border-b pb-5">
          <p className="font-medium text-[#C9282D] text-sm">KEHITYSYMPÄRISTÖ</p>
          <h1 className="mt-2 font-bold text-3xl">Työpöytä</h1>
          <p className="mt-2 text-sm">Käyttöliittymän tekninen perusta. Ei asiakasdataa tai aktiivisia integraatioita.</p>
        </header>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sections.map((section, index) => (
            <section className="scroll-mt-4 rounded-lg border border-[#E6DFD5] bg-white p-5" id={`module-${index}`} key={section}>
              <h2 className="font-semibold text-lg">{section}</h2>
              <p className="mt-3 text-sm">Moduulin toteutus odottaa hyväksyttyä määrittelyä.</p>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
