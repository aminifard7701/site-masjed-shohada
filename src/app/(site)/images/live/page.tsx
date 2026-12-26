/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { Metadata } from "next";
import { getLives } from "@/lib/queries";
import { SectionTitle } from "@/components/SectionTitle";
import { Icon } from "@/components/Icon";
import { PushToggle, MiniShare } from "@/components/LiveClient";
import { LIVE_STATUS, formatDate, toFa } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "پخش زنده" };

export default async function LivePage() {
  const all = await getLives();
  const active = all.filter((l) => l.status === "active");
  const rest = all.filter((l) => l.status !== "active");
  const card = (l: (typeof all)[number], i: number) => (
    <article key={l.id} className="fade-up card-lift group overflow-hidden rounded-3xl border border-border bg-surface" style={{ "--d": `${i * 70}ms` } as React.CSSProperties}>
      <Link href={`/live/${l.id}`} className="relative block aspect-video overflow-hidden bg-gradient-to-br from-rose-700 to-black">
        {l.cover && <img src={l.cover} alt={l.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />}
        <span className={`absolute right-3 top-3 flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white ${l.status === "active" ? "bg-red-600" : l.status === "scheduled" ? "bg-amber-600" : "bg-neutral-600"}`}>
          {l.status === "active" && <span className="pulse-dot h-2 w-2 rounded-full bg-white" />}
          {LIVE_STATUS[l.status]}
        </span>
        <span className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition group-hover:opacity-100">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-red-600"><Icon name="play" fill className="h-7 w-7" /></span>
        </span>
      </Link>
      <div className="space-y-2 p-4">
        <Link href={`/live/${l.id}`}><h3 className="text-lg font-extrabold group-hover:text-primary">{l.title}</h3></Link>
        {l.description && <p className="line-clamp-2 text-sm text-muted">{l.description}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="flex items-center gap-1 text-xs text-muted"><Icon name="calendar" className="h-4 w-4" /> {formatDate(l.scheduledAt || l.createdAt, true)}</span>
          <div className="flex gap-2">
            <MiniShare path={`/live/${l.id}`} title={l.title} />
            <Link href={`/live/${l.id}`} className="btn btn-primary btn-sm">ورود به پخش</Link>
          </div>
        </div>
      </div>
    </article>
  );
  return (
    <div className="mx-auto max-w-6xl px-3 py-8 sm:px-5">
      <SectionTitle title="پخش زنده" sub="مشاهده مراسم و برنامه‌ها به‌صورت زنده" icon="live" />
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-l from-rose-600/15 to-primary/10 p-5 ring-1 ring-border">
        <div className="flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-600 text-white"><Icon name="live" className="h-7 w-7" /></span>
          <div>
            <div className="text-2xl font-extrabold">{toFa(active.length)}</div>
            <div className="text-sm text-muted">پخش زنده فعال در حال حاضر</div>
          </div>
        </div>
        <PushToggle />
      </div>
      {active.length > 0 && <div className="mb-10 grid gap-5 md:grid-cols-2">{active.map(card)}</div>}
      {active.length === 0 && <p className="mb-10 rounded-2xl border border-dashed border-border p-8 text-center text-muted">در حال حاضر پخش زنده‌ای فعال نیست. اعلان را فعال کنید تا با شروع پخش بعدی مطلع شوید.</p>}
      {rest.length > 0 && (
        <>
          <h2 className="mb-4 text-lg font-extrabold">برنامه‌های زمان‌بندی‌شده و گذشته</h2>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{rest.map(card)}</div>
        </>
      )}
    </div>
  );
}
