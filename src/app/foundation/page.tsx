const sections = ["Työpöytä", "Myynti ja CRM", "Asiakkuudet", "Tuotanto", "Talous", "Asetukset"];

export default function FoundationPage() {
  return (
    <>
      <header className="border-b border-[#E6DFD5] pb-5">
        <p className="text-sm font-medium text-[#C9282D]">KEHITYSYMPÄRISTÖ</p>
        <h1 className="mt-2 text-3xl font-bold">Työpöytä</h1>
        <p className="mt-2 text-sm">
          Käyttöliittymän tekninen perusta. Ei asiakasdataa tai aktiivisia integraatioita.
        </p>
      </header>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {sections.map((section, index) => (
          <section
            className="scroll-mt-4 rounded-lg border border-[#E6DFD5] bg-white p-5"
            id={`module-${index}`}
            key={section}
          >
            <h2 className="text-lg font-semibold">{section}</h2>
            <p className="mt-3 text-sm">Moduulin toteutus odottaa hyväksyttyä määrittelyä.</p>
          </section>
        ))}
      </div>
    </>
  );
}
