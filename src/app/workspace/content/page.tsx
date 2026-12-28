import Link from "next/link";
import { redirect } from "next/navigation";

import {
  CalendarDays,
  ChartColumn,
  ClipboardList,
  FileCheck2,
  Image,
  MessageSquare,
  Sparkles,
  Target,
} from "lucide-react";

import { KpiCard, PageHeader, StatusBadge, ViewState } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import {
  type ContentCompany,
  type ContentPost,
  type ContentTab,
  channelLabels,
  channels,
  contentHref,
  date,
  dayOffset,
  formatLabels,
  formats,
  monthDays,
  type Strategy,
  selectedMonth,
  shiftMonth,
  stageLabels,
  tabLabels,
  tabs,
  todayHelsinki,
  weekMonday,
} from "@/lib/content/planning";
import { loadContentWorkspace } from "@/lib/content/planning.server";
import { workspaceContext } from "@/lib/workspace/server";

import { ContentAssistant } from "./assistant";
import { randomUUID } from "node:crypto";

const mobileTabLabels: Record<ContentTab, string> = {
  overview: "Yleiskuva",
  strategy: "Strategia",
  calendar: "Kalenteri",
  assistant: "AI-avustaja",
  materials: "Materiaalit",
  approvals: "Hyväksynnät",
  reporting: "Raportointi",
};
const icons = {
  overview: ClipboardList,
  strategy: Target,
  calendar: CalendarDays,
  assistant: Sparkles,
  materials: Image,
  approvals: FileCheck2,
  reporting: ChartColumn,
};
const control = "mt-1 w-full min-w-0 min-h-11 rounded-md border bg-background px-3 py-2 text-sm";
const formClass = "space-y-3";
const panel = "ghds-panel min-w-0 space-y-4";
const title = (month: string) =>
  new Intl.DateTimeFormat("fi-FI", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(month + "-01T12:00:00Z"),
  );
const dateLabel = (d: string) =>
  new Intl.DateTimeFormat("fi-FI", { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" }).format(
    new Date(d + "T12:00:00Z"),
  );
const value = (n: number | null) => (n === null ? "Ei tietoa" : new Intl.NumberFormat("fi-FI").format(n));
function Input({
  name,
  label,
  defaultValue = "",
  type = "text",
  maxLength = 500,
  required = false,
  min,
  max,
}: {
  name: string;
  label: string;
  defaultValue?: string | number;
  type?: string;
  maxLength?: number;
  required?: boolean;
  min?: number;
  max?: number;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        className={control}
        name={name}
        defaultValue={defaultValue}
        type={type}
        maxLength={maxLength}
        required={required}
        min={min}
        max={max}
      />
    </label>
  );
}
function Text({
  name,
  label,
  defaultValue = "",
  rows = 3,
  maxLength = 1000,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  rows?: number;
  maxLength?: number;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <textarea className={control} name={name} defaultValue={defaultValue} rows={rows} maxLength={maxLength} />
    </label>
  );
}
function Select({
  name,
  label,
  defaultValue,
  options,
}: {
  name: string;
  label: string;
  defaultValue: string;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <select className={control} name={name} defaultValue={defaultValue}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
function SafeLink({ href, label }: { href: string; label: string }) {
  return href ? (
    <a
      className="inline-flex min-h-11 items-center gap-1 font-medium underline break-all"
      href={href}
      target="_blank"
      rel="noreferrer noopener"
    >
      {label} ↗
    </a>
  ) : (
    <span className="text-muted-foreground text-sm">Ei linkkiä: {label}</span>
  );
}
function Fields({
  action,
  company,
  id,
  revision,
  tab,
  month,
}: {
  action: string;
  company: string;
  id: string;
  revision?: number;
  tab: ContentTab;
  month: string;
}) {
  return (
    <>
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="company_id" value={company} />
      <input type="hidden" name="id" value={id} />
      {revision !== undefined && <input type="hidden" name="revision" value={revision} />}
      <input type="hidden" name="return_tab" value={tab} />
      <input type="hidden" name="return_month" value={month} />
    </>
  );
}
function StrategyEditor({
  company,
  strategy,
  month,
  canWrite,
}: {
  company: ContentCompany;
  strategy?: Strategy;
  month: string;
  canWrite: boolean;
}) {
  return (
    <section className={panel}>
      <h2 className="text-xl font-semibold">{company.name} · sisältöstrategia</h2>
      <p className="text-sm text-muted-foreground">
        Suunnittelukiintiö ja sen peruste erotetaan vahvistetusta sopimus- tai toteumatiedosta. Säilytä lähdeviite.
      </p>
      {!canWrite ? (
        <div className="space-y-2">
          <p>{strategy?.objective || "Strategiaa ei ole tallennettu."}</p>
          <p>{strategy?.audience}</p>
          <p>{strategy?.tone}</p>
          <p>{strategy?.pillars}</p>
        </div>
      ) : (
        <form action="/workspace/content/save" method="post" className={formClass}>
          <Fields
            action={strategy ? "strategy-update" : "strategy-create"}
            company={company.id}
            id={strategy?.id ?? randomUUID()}
            revision={strategy?.revision}
            tab="strategy"
            month={month}
          />
          <Text name="objective" label="Tavoite ja CTA" defaultValue={strategy?.objective} />
          <Text name="audience" label="Kohderyhmä" defaultValue={strategy?.audience} />
          <Text name="tone" label="Äänensävy ja visuaalinen suunta" defaultValue={strategy?.tone} />
          <Text name="pillars" label="Sisältöpilarit ja teemat" defaultValue={strategy?.pillars} maxLength={2000} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              name="monthly_quota"
              label="Suunniteltu pääsisältökiintiö / kk"
              defaultValue={strategy?.monthly_quota ?? ""}
              type="number"
              min={1}
              max={200}
            />
            <Text
              name="quota_notes"
              label="Kiintiön peruste / vahvistustila"
              defaultValue={strategy?.quota_notes}
              rows={2}
            />
          </div>
          <Input
            name="source_url"
            label="Strategian lähdedokumentti (HTTPS)"
            defaultValue={strategy?.source_url}
            type="url"
            maxLength={1000}
          />
          <Input
            name="brand_url"
            label="Brändiohje (HTTPS)"
            defaultValue={strategy?.brand_url}
            type="url"
            maxLength={1000}
          />
          <Input
            name="material_url"
            label="Materiaalikansio tai Canva (HTTPS)"
            defaultValue={strategy?.material_url}
            type="url"
            maxLength={1000}
          />
          <Text
            name="notes"
            label="Tarkistettavat asiat, ohjeet ja mittarit"
            defaultValue={strategy?.notes}
            maxLength={2000}
          />
          <button className="gh-primary-action" type="submit">
            Tallenna strategia
          </button>
        </form>
      )}
    </section>
  );
}
function PostEditor({ company, post, month }: { company: ContentCompany; post?: ContentPost; month: string }) {
  return (
    <form className={formClass} action="/workspace/content/save" method="post">
      <Fields
        action={post ? "post-update" : "post-create"}
        company={company.id}
        id={post?.id ?? randomUUID()}
        revision={post?.revision}
        tab="calendar"
        month={month}
      />
      <Input name="title" label="Julkaisun otsikko" defaultValue={post?.title} maxLength={200} required />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input name="pillar" label="Sisältöpilari" defaultValue={post?.pillar} maxLength={200} />
        <Select
          name="channel"
          label="Kanava"
          defaultValue={post?.channel ?? "instagram_facebook"}
          options={channels.map((value) => ({ value, label: channelLabels[value] }))}
        />
        <Select
          name="format"
          label="Formaatti"
          defaultValue={post?.format ?? "image"}
          options={formats.map((value) => ({ value, label: formatLabels[value] }))}
        />
        <Select
          name="is_adaptation"
          label="Sisältölaji"
          defaultValue={String(post?.is_adaptation ?? false)}
          options={[
            { value: "false", label: "Pääsisältö (kiintiöön)" },
            { value: "true", label: "Mukautus (ei kiintiöön)" },
          ]}
        />
        <Input name="scheduled_on" label="Suunniteltu päivä" type="date" defaultValue={post?.scheduled_on ?? ""} />
        <Input
          name="scheduled_time"
          label="Kellonaika (Suomi)"
          type="time"
          defaultValue={post?.scheduled_time ?? "18:00"}
          required
        />
      </div>
      <Text
        name="caption"
        label="Luonnos: kuvateksti ja hashtagit"
        defaultValue={post?.caption}
        rows={5}
        maxLength={3500}
      />
      <Text name="cta" label="CTA" defaultValue={post?.cta} rows={2} maxLength={500} />
      <Text
        name="requirements"
        label="Kuva- ja materiaalitarve / avoimet luvat"
        defaultValue={post?.requirements}
        maxLength={2000}
      />
      <Input
        name="canva_url"
        label="Canva-esikatselu / materiaali (HTTPS)"
        defaultValue={post?.canva_url}
        type="url"
        maxLength={1000}
      />
      <Input
        name="source_url"
        label="Lähde tai sisältösuunnitelma (HTTPS)"
        defaultValue={post?.source_url}
        type="url"
        maxLength={1000}
      />
      <Select
        name="stage"
        label="Luonnoksen tila"
        defaultValue={post?.stage === "review" ? "review" : "draft"}
        options={[
          { value: "draft", label: "Luonnos" },
          { value: "review", label: "Tarkistettava" },
        ]}
      />
      {post && (
        <p className="text-sm text-muted-foreground">
          Sisällön muutos palauttaa kuva- ja hyväksyntätiedot tarkistettaviksi.
        </p>
      )}
      <button type="submit" className="gh-primary-action">
        {post ? "Tallenna muutokset" : "Lisää sisältöluonnos"}
      </button>
    </form>
  );
}
function ReviewForm({ post, month, tab }: { post: ContentPost; month: string; tab: ContentTab }) {
  if (post.stage === "published") return null;
  if (post.stage === "approved" || post.stage === "cancelled")
    return (
      <form method="post" action="/workspace/content/save">
        <Fields
          action="reopen"
          company={post.company_id}
          id={post.id}
          revision={post.revision}
          tab={tab}
          month={month}
        />
        <button className="gh-secondary-action" type="submit">
          Palauta luonnokseksi (hyväksyntä nollautuu)
        </button>
      </form>
    );
  return (
    <form action="/workspace/content/save" method="post" className={formClass}>
      <Fields action="review" company={post.company_id} id={post.id} revision={post.revision} tab={tab} month={month} />
      <Select
        name="stage"
        label="Sisäinen hyväksyntäseuranta"
        defaultValue={post.stage}
        options={["draft", "review", "waiting", "approved", "cancelled"].map((x) => ({
          value: x,
          label: stageLabels[x as keyof typeof stageLabels],
        }))}
      />
      <Input
        name="review_ref"
        label="Tarkistuksen / hyväksyntäpyynnön lähde (pakollinen odottaessa)"
        defaultValue={post.review_ref}
      />
      <Input
        name="approval_ref"
        label="Todennettava asiakkaan hyväksyntä ja päivä (pakollinen hyväksytylle)"
        defaultValue={post.approval_ref}
      />
      <Select
        name="rights_status"
        label="Kuvalupa / materiaalioikeus"
        defaultValue={post.rights_status}
        options={[
          { value: "pending", label: "Varmistamatta" },
          { value: "confirmed", label: "Dokumentoitu lupa" },
        ]}
      />
      <Input name="rights_ref" label="Luvan lähde / hyväksyjä ja päivä" defaultValue={post.rights_ref} />
      <p className="text-sm text-muted-foreground">
        Kirjaa hyväksyntä vain todennettavan lähteen perusteella. Tämä ei lähetä hyväksyntäpyyntöä tai julkaise
        sisältöä.
      </p>
      <button type="submit" className="gh-primary-action">
        Tallenna tarkistustila
      </button>
    </form>
  );
}
function PostSummary({ post }: { post: ContentPost }) {
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">
          {post.scheduled_on ? dateLabel(post.scheduled_on) + " klo " + post.scheduled_time : "Ei suunniteltua päivää"}
        </span>
        <StatusBadge
          tone={
            post.stage === "published" || post.stage === "approved"
              ? "success"
              : post.stage === "waiting"
                ? "warning"
                : "neutral"
          }
        >
          {stageLabels[post.stage]}
        </StatusBadge>
        {post.is_adaptation && <span className="text-xs">Mukautus</span>}
      </div>
      <h3 className="font-semibold break-words">{post.title}</h3>
      <p className="text-muted-foreground text-xs">
        {channelLabels[post.channel]} · {formatLabels[post.format]}
        {post.pillar ? " · " + post.pillar : ""}
      </p>
    </div>
  );
}
function PostDetails({
  post,
  company,
  month,
  canWrite,
}: {
  post: ContentPost;
  company: ContentCompany;
  month: string;
  canWrite: boolean;
}) {
  return (
    <details id={"post-" + post.id} className="rounded-lg border p-3 scroll-mt-24">
      <summary className="cursor-pointer min-h-11 list-none flex gap-2 justify-between items-center">
        <PostSummary post={post} />
        <span aria-hidden="true">⌄</span>
      </summary>
      <div className="pt-3 border-t mt-3 space-y-3">
        {post.caption && <p className="text-sm whitespace-pre-wrap break-words">{post.caption}</p>}
        {post.cta && <p className="text-sm">CTA: {post.cta}</p>}
        {post.requirements && <p className="text-sm">Materiaalit: {post.requirements}</p>}
        <div className="flex flex-wrap gap-4">
          <SafeLink href={post.canva_url} label="Canva" />
          <SafeLink href={post.source_url} label="Lähde" />
        </div>
        {canWrite && ["draft", "review", "waiting"].includes(post.stage) && (
          <details className="border rounded-md p-3">
            <summary className="cursor-pointer font-semibold min-h-11">Muokkaa suunnitelmaa</summary>
            <PostEditor company={company} post={post} month={month} />
          </details>
        )}
        {post.stage === "approved" && canWrite && (
          <form method="post" action="/workspace/content/save" className={formClass}>
            <Fields
              action="publication"
              id={post.id}
              company={post.company_id}
              revision={post.revision}
              tab="calendar"
              month={month}
            />
            <p className="text-sm font-semibold">Kirjaa todennettu julkaisu (ei automaattinen julkaisu)</p>
            <Input name="published_on" label="Todellinen julkaisupäivä" type="date" required />
            <Input name="publication_url" label="Julkaisun linkki (HTTPS)" type="url" maxLength={1000} required />
            <button className="gh-primary-action" type="submit">
              Kirjaa julkaisu
            </button>
          </form>
        )}
        <Link
          href={contentHref("approvals", company.id, month)}
          className="inline-flex min-h-11 items-center underline"
        >
          Tarkista hyväksyntä ja kuvalupa
        </Link>
      </div>
    </details>
  );
}
function Calendar({
  posts,
  company,
  month,
  view,
  week,
  canWrite,
}: {
  posts: ContentPost[];
  company: ContentCompany;
  month: string;
  view: string;
  week: string;
  canWrite: boolean;
}) {
  const first = month + "-01",
    last = month + "-" + String(monthDays(month)).padStart(2, "0");
  const weekStart = weekMonday(week),
    weekEnd = dayOffset(weekStart, 6);
  const start = view === "week" ? weekStart : weekMonday(first),
    end = view === "week" ? weekEnd : dayOffset(weekMonday(last), 6);
  const days: string[] = [];
  for (let d = start; d <= end && days.length < 42; d = dayOffset(d, 1)) days.push(d);
  const visible = posts.filter(
    (p) =>
      p.scheduled_on !== null &&
      (view === "week" ? p.scheduled_on >= weekStart && p.scheduled_on <= weekEnd : p.scheduled_on.startsWith(month)),
  );
  const undated = posts.filter((p) => !p.scheduled_on);
  return (
    <section className={panel}>
      <div className="flex justify-between gap-2 flex-wrap items-center">
        <h2 className="text-xl font-semibold">
          {view === "week" ? dateLabel(weekStart) + " – " + dateLabel(weekEnd) : title(month)}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Link
            className="gh-secondary-action"
            href={
              view === "week"
                ? contentHref(
                    "calendar",
                    company.id,
                    dayOffset(weekStart, -7).slice(0, 7),
                    "week",
                    dayOffset(weekStart, -7),
                  )
                : contentHref("calendar", company.id, shiftMonth(month, -1), "month")
            }
          >
            ‹ Edellinen
          </Link>
          <Link
            className="gh-secondary-action"
            href={
              view === "week"
                ? contentHref(
                    "calendar",
                    company.id,
                    dayOffset(weekStart, 7).slice(0, 7),
                    "week",
                    dayOffset(weekStart, 7),
                  )
                : contentHref("calendar", company.id, shiftMonth(month, 1), "month")
            }
          >
            Seuraava ›
          </Link>
        </div>
      </div>
      <nav aria-label="Kalenterin näkymä" className="flex gap-2">
        <Link
          className={view === "month" ? "gh-primary-action" : "gh-secondary-action"}
          href={contentHref("calendar", company.id, month, "month")}
        >
          Kuukausi
        </Link>
        <Link
          className={view === "week" ? "gh-primary-action" : "gh-secondary-action"}
          href={contentHref("calendar", company.id, month, "week", week)}
        >
          Viikko
        </Link>
      </nav>
      <p className="text-sm text-muted-foreground">Suomen aika · suunniteltu julkaisupäivä, ei toteutunut ajastus.</p>
      {canWrite && (
        <details className="border rounded-lg p-3">
          <summary className="cursor-pointer font-semibold min-h-11">+ Lisää julkaisu</summary>
          <PostEditor company={company} month={month} />
        </details>
      )}
      <div className="hidden md:grid grid-cols-7 border rounded-lg overflow-hidden">
        {["Ma", "Ti", "Ke", "To", "Pe", "La", "Su"].map((d) => (
          <div key={d} className="p-2 text-xs font-semibold bg-muted">
            {d}
          </div>
        ))}
        {days.map((d) => (
          <div
            className={"min-w-0 border-t border-r min-h-24 p-2 text-xs " + (d.startsWith(month) ? "" : "bg-muted/40")}
            key={d}
          >
            <span className="font-semibold">{Number(d.slice(8))}</span>
            {visible
              .filter((x) => x.scheduled_on === d)
              .map((p) => (
                <a key={p.id} href={"#post-" + p.id} className="block rounded bg-muted border mt-1 p-1 break-words">
                  {p.scheduled_time} {p.title}
                </a>
              ))}
          </div>
        ))}
      </div>
      <div className="space-y-2">
        <h3 className="font-semibold">Suunnitellut julkaisut ({visible.length})</h3>
        {visible.length === 0 && (
          <p className="text-muted-foreground text-sm">Tälle jaksolle ei ole tallennettu suunnitelmia.</p>
        )}
        {visible.map((post) => (
          <PostDetails key={post.id} post={post} company={company} month={month} canWrite={canWrite} />
        ))}
      </div>
      {undated.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold">Aikatauluttamattomat ({undated.length})</h3>
          {undated.map((post) => (
            <PostDetails key={post.id} post={post} company={company} month={month} canWrite={canWrite} />
          ))}
        </div>
      )}
    </section>
  );
}
function Materials({
  strategy,
  posts,
  company,
  month,
  canWrite,
}: {
  strategy?: Strategy;
  posts: ContentPost[];
  company: ContentCompany;
  month: string;
  canWrite: boolean;
}) {
  return (
    <section className={panel}>
      <h2 className="text-xl font-semibold">Materiaalit ja brändiohjeet</h2>
      <div className="grid sm:grid-cols-2 gap-2">
        <SafeLink href={strategy?.brand_url ?? ""} label="Brändiohjeet" />
        <SafeLink href={strategy?.material_url ?? ""} label="Materiaalikansio" />
        <SafeLink href={strategy?.source_url ?? ""} label="Sisältöstrategian lähde" />
      </div>
      <Link href={contentHref("strategy", company.id, month)} className="inline-flex min-h-11 items-center underline">
        Muokkaa lähde- ja brändilinkkejä strategiassa
      </Link>
      <p className="text-sm text-muted-foreground">
        Vain dokumentoidun luvan aineistoa voi merkitä hyväksytyksi. Linkki ei itsessään anna käyttöoikeutta.
      </p>
      {posts.map((post) => (
        <details key={post.id} className="border rounded-lg p-3">
          <summary className="cursor-pointer min-h-11">
            <PostSummary post={post} />
          </summary>
          <p className="mt-2 text-sm">{post.requirements || "Materiaalitarvetta ei ole kirjattu."}</p>
          <SafeLink href={post.canva_url} label="Canva-aineisto" />
          <p className="text-sm">
            Kuvalupa: {post.rights_status === "confirmed" ? "Dokumentoitu" : "Varmistamatta"}
            {post.rights_ref ? " · " + post.rights_ref : ""}
          </p>
          {canWrite && ["draft", "review", "waiting"].includes(post.stage) && (
            <ReviewForm post={post} month={month} tab="materials" />
          )}
        </details>
      ))}
    </section>
  );
}
function Approvals({ posts, month, canWrite }: { posts: ContentPost[]; month: string; canWrite: boolean }) {
  const list = posts.filter((p) => p.stage !== "published" && p.stage !== "cancelled");
  return (
    <section className={panel}>
      <h2 className="text-xl font-semibold">Hyväksynnät</h2>
      <p className="text-sm text-muted-foreground">
        Sisäinen seuranta. Luonnos ei tarkoita asiakkaalle lähetettyä tai hyväksyttyä julkaisua. Kirjaa todennettava
        hyväksyntä ja kuvaoikeus.
      </p>
      <KpiCard label="Hyväksyntää odottaa / tarkistettava" value={list.filter((p) => p.stage !== "approved").length} />
      {list.length === 0 && <p>Ei avoimia sisältöjä.</p>}
      {list.map((post) => (
        <details key={post.id} className="border rounded-lg p-3">
          <summary className="cursor-pointer min-h-11">
            <PostSummary post={post} />
          </summary>
          <p className="text-sm mt-2">Hyväksyntäviite: {post.approval_ref || "Ei kirjattu"}</p>
          <p className="text-sm">
            Materiaalilupa: {post.rights_status === "confirmed" ? "Dokumentoitu" : "Varmistamatta"}
          </p>
          <SafeLink href={post.canva_url} label="Esikatselu" />
          {canWrite && <ReviewForm post={post} month={month} tab="approvals" />}
        </details>
      ))}
    </section>
  );
}
function Reporting({ posts, month, canWrite }: { posts: ContentPost[]; month: string; canWrite: boolean }) {
  const published = posts.filter((p) => p.stage === "published" && p.published_on?.startsWith(month));
  const metrics = [
    ["reach", "Tavoittavuus"],
    ["engagement", "Sitoutumiset"],
    ["clicks", "Klikkaukset"],
    ["leads", "Liidit"],
  ] as const;
  return (
    <section className={panel}>
      <h2 className="text-xl font-semibold">Raportointi · {title(month)}</h2>
      <p className="text-sm text-muted-foreground">
        Vain lähdeviitteellä kirjatut toteumat. Luvut ovat julkaisukohtaisten mittarien summia, eivät deduplikoituja
        yleisöjä. Ei automaattista some- tai GA4-synkronointia. Puuttuva mittari ei ole nolla.
      </p>
      <KpiCard label="Kirjatut toteutuneet julkaisut" value={published.length} />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {metrics.map(([key, label]) => {
          const measured = published.filter((p) => p[key] !== null);
          return (
            <KpiCard
              key={key}
              label={label}
              value={measured.length ? value(measured.reduce((sum, p) => sum + (p[key] ?? 0), 0)) : null}
              description={measured.length + "/" + published.length + " julkaisua mitattu"}
            />
          );
        })}
      </div>
      {published.length === 0 && <p className="text-sm">Tältä kuukaudelta ei ole todennettuja julkaisutallenteita.</p>}
      {published.map((post) => (
        <div className="rounded-lg border p-3 space-y-3" key={post.id}>
          <PostSummary post={post} />
          <SafeLink href={post.publication_url} label="Toteutunut julkaisu" />
          <p className="text-sm">Julkaisupäivä: {post.published_on}</p>
          {canWrite && (
            <form action="/workspace/content/save" method="post" className={formClass}>
              <Fields
                action="metrics"
                company={post.company_id}
                id={post.id}
                revision={post.revision}
                tab="reporting"
                month={month}
              />
              <div className="grid grid-cols-2 gap-2">
                {metrics.map(([key, label]) => (
                  <Input
                    key={key}
                    name={key}
                    label={label}
                    defaultValue={post[key] ?? ""}
                    type="number"
                    min={0}
                    max={2147483647}
                  />
                ))}
              </div>
              <Input
                name="metrics_source"
                label="Mittarien lähde ja tarkistuspäivä"
                defaultValue={post.metrics_source}
              />
              <button className="gh-primary-action" type="submit">
                Tallenna mitatut toteumat
              </button>
            </form>
          )}
        </div>
      ))}
    </section>
  );
}
type Query = { tab?: string; company?: string; month?: string; view?: string; week?: string };
export default async function ContentPage({ searchParams }: { searchParams: Promise<Query> }) {
  const ctx = await workspaceContext().catch(() => null);
  if (!ctx?.active) redirect("/403");
  const org = ctx.active.id;
  const read = await requirePermission(ctx.client, org, "management.read").catch(() => null);
  if (read?.userId !== ctx.userId) redirect("/403");
  const canWrite =
    (await requirePermission(ctx.client, org, "management.write").catch(() => null))?.userId === ctx.userId;
  const data = await loadContentWorkspace(ctx.client, org).catch(() => null);
  if (!data)
    return (
      <ViewState
        kind="error"
        title="Sisältötyökalu ei ole käytettävissä"
        description="Tietoja ei voitu varmentaa. Mahdollista tietokantavirhettä ei näytetä tyhjänä suunnitelmana."
      />
    );
  const q = await searchParams;
  const tab = tabs.find((x) => x === q.tab) ?? "overview";
  const company =
    data.companies.find((c) => c.id === q.company) ??
    data.companies.find((c) => c.id === data.strategies[0]?.company_id) ??
    data.companies[0];
  const strategy = data.strategies.find((x) => x.company_id === company?.id);
  const posts = data.posts.filter((x) => x.company_id === company?.id);
  const today = todayHelsinki();
  const next = posts.find((p) => p.scheduled_on && p.scheduled_on >= today && p.stage !== "cancelled");
  const month = selectedMonth.safeParse(q.month).success
    ? q.month!
    : (next?.scheduled_on?.slice(0, 7) ?? today.slice(0, 7));
  const firstPlannedDay = posts.find((p) => p.scheduled_on?.startsWith(month) && p.stage !== "cancelled")?.scheduled_on;
  const defaultWeek = month === today.slice(0, 7) ? today : (firstPlannedDay ?? month + "-01");
  const week = date.safeParse(q.week).success && q.week?.startsWith(month) ? q.week : defaultWeek;
  const view = q.view === "week" ? "week" : "month";
  const monthPosts = posts.filter((p) => p.scheduled_on?.startsWith(month) && p.stage !== "cancelled");
  const main = monthPosts.filter((p) => !p.is_adaptation);
  return (
    <div className="space-y-4 min-w-0">
      <PageHeader
        title="Sisältösuunnittelu"
        description="Oma sisältötyötila · sisäinen suunnittelu, ei automaattista julkaisua"
        action={
          <Link href="/workspace" className="gh-secondary-action">
            Oma työpöytä
          </Link>
        }
      />
      <nav aria-label="Sisältötyökalun välilehdet" className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = icons[t];
          return (
            <Link
              key={t}
              href={contentHref(t, company?.id, month, view, week)}
              aria-current={tab === t ? "page" : undefined}
              aria-label={tabLabels[t]}
              className={
                (tab === t ? "gh-primary-action" : "gh-secondary-action") + " min-w-0 gap-1.5 !px-2 text-xs sm:text-sm"
              }
            >
              <Icon size={16} className="shrink-0" aria-hidden="true" />
              <span className="sm:hidden min-w-0">{mobileTabLabels[t]}</span>
              <span className="hidden sm:inline">{tabLabels[t]}</span>
            </Link>
          );
        })}
      </nav>
      {!company && (
        <ViewState kind="empty" title="Ei suunnittelukohteita" description="Yritysrekisteristä ei löytynyt kohteita." />
      )}
      {company && (
        <>
          <form
            action="/workspace/content"
            method="get"
            className="ghds-panel grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] items-end"
          >
            <input type="hidden" name="tab" value={tab} />
            <input type="hidden" name="view" value={view} />
            <label className="block min-w-0 text-sm font-medium">
              Suunnittelukohde (CRM:n yhteinen identiteetti)
              <select name="company" className={control} defaultValue={company.id}>
                {data.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block min-w-0 text-sm font-medium">
              Kuukausi
              <input name="month" type="month" className={control} defaultValue={month} />
            </label>
            <button className="gh-secondary-action" type="submit">
              Vaihda
            </button>
          </form>
          {data.postCount > data.posts.length && (
            <p role="alert">
              Suunnitelmien lista on rajattu {data.posts.length}/{data.postCount} tietueeseen. Yhteismäärät eivät ole
              täydelliset.
            </p>
          )}
          {tab === "overview" && (
            <section className={panel}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-semibold">
                  {company.name} · {title(month)}
                </h2>
                <Link href={contentHref("calendar", company.id, month)} className="gh-primary-action">
                  Avaa julkaisukalenteri
                </Link>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiCard
                  label="Suunnitellut pääsisällöt"
                  value={data.postCount === data.posts.length ? main.length : null}
                />
                <KpiCard
                  label="Kuukausikiintiö (suunniteltu)"
                  value={strategy?.monthly_quota ?? null}
                  description={strategy?.quota_notes || "Ei vahvistettua perustetta"}
                />
                <KpiCard
                  label="Hyväksyntä avoinna"
                  value={
                    data.postCount === data.posts.length
                      ? monthPosts.filter((p) => ["draft", "review", "waiting"].includes(p.stage)).length
                      : null
                  }
                />
                <KpiCard
                  label="Lisämukautukset"
                  value={data.postCount === data.posts.length ? monthPosts.filter((p) => p.is_adaptation).length : null}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                CRM:n vahvistetut aktiiviset sopimusasiakkaat: {data.activeCount ?? "Ei saatavilla"}. Suunnittelukohde
                ei yksinään vahvista asiakkuutta tai kontaktointilupaa.
              </p>
              <h3 className="font-semibold">Seuraavat suunnitellut sisällöt</h3>
              {posts
                .filter((p) => p.stage !== "published" && p.stage !== "cancelled")
                .slice(0, 5)
                .map((post) => (
                  <PostSummary key={post.id} post={post} />
                ))}
              {posts.length === 0 && <p>Ei sisältöluonnoksia. Luo strategia tai lisää ensimmäinen julkaisu.</p>}
              <div className="flex flex-wrap gap-2">
                <Link href={contentHref("strategy", company.id, month)} className="gh-secondary-action">
                  Strategia
                </Link>
                <Link href={contentHref("approvals", company.id, month)} className="gh-secondary-action">
                  Hyväksynnät
                </Link>
                <Link href={contentHref("reporting", company.id, month)} className="gh-secondary-action">
                  Raportointi
                </Link>
              </div>
            </section>
          )}
          {tab === "strategy" && (
            <StrategyEditor company={company} strategy={strategy} canWrite={canWrite} month={month} />
          )}
          {tab === "calendar" && (
            <Calendar posts={posts} company={company} month={month} view={view} week={week} canWrite={canWrite} />
          )}
          {tab === "assistant" && <ContentAssistant company={company} strategy={strategy} />}
          {tab === "materials" && (
            <Materials strategy={strategy} posts={monthPosts} company={company} month={month} canWrite={canWrite} />
          )}
          {tab === "approvals" && <Approvals posts={posts} month={month} canWrite={canWrite} />}
          {tab === "reporting" && <Reporting posts={posts} month={month} canWrite={canWrite} />}
        </>
      )}
    </div>
  );
}
