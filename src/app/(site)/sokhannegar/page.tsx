/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { Metadata } from "next";
import { SectionTitle } from "@/components/SectionTitle";
import { Icon } from "@/components/Icon";
import { getArticles } from "@/lib/queries";
import { ARTICLE_TYPES, formatDate } from "@/lib/format";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { asc } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "سخن‌نگار" };

export default async function Sokhannegar({ searchParams }: { searchParams: Promise<{ type?: string; cat?: string; q?: string }> }) {
  const sp = await searchParams;
  const type = sp.type && ARTICLE_TYPES[sp.type] ? sp.type : undefined;
  const cat = Number(sp.cat) || undefined;
  const [items, cats] = await Promise.all([
    getArticles({ type, categoryId: cat, q: sp.q?.slice(0, 80), limit: 60 }),
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
  ]);
  const link = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ type: sp.type, cat: sp.cat, ...o })) if (v) p.set(k, v);
    const s = p.toString();
    return `/sokhannegar${s ? `?${s}` : ""}`;
  };
  return (
    <div className="mx-auto max-w-6xl px-3 py-8 sm:px-5">
      <SectionTitle title="سخن‌نگار" sub="کتابخانه متن، مقاله، روایت، داستان و کتاب" icon="pen" />
      <div className="mb-3 flex flex-wrap gap-2">
        <Link href={link({ type: undefined })} className={`btn btn-sm ${!type ? "btn-primary" : "btn-ghost"}`}>همه</Link>
        {Object.entries(ARTICLE_TYPES).map(([k, v]) => (
          <Link key={k} href={link({ type: k })} className={`btn btn-sm ${type === k ? "btn-primary" : "btn-ghost"}`}>{v}</Link>
        ))}
      </div>
      <div className="mb-6 flex flex-wrap gap-2">
        {cats.map((c) => (
          <Link key={c.id} href={link({ cat: cat === c.id ? undefined : String(c.id) })} className={`rounded-full border px-3 py-0.5 text-xs transition ${cat === c.id ? "border-gold bg-gold/20 font-bold" : "border-border text-muted hover:border-gold"}`}>{c.name}</Link>
        ))}
      </div>
      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-10 text-center text-muted">محتوایی یافت نشد.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
          {items.map((a, i) => (
            <Link key={a.id} href={`/sokhannegar/${a.id}`} className="fade-up card-lift group overflow-hidden rounded-3xl border border-border bg-surface" style={{ "--d": `${(i % 6) * 60}ms` } as React.CSSProperties}>
              <div className="relative aspect-video overflow-hidden bg-surface2">
                {a.cover ? (
                  <img src={a.cover} alt={a.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted"><Icon name="book" className="h-10 w-10" /></div>
                )}
                <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2.5 py-0.5 text-[0.7rem] text-white backdrop-blur">{ARTICLE_TYPES[a.type]}</span>
              </div>
              <div className="p-3 sm:p-4">
                <h3 className="line-clamp-2 font-extrabold leading-7 group-hover:text-primary">{a.title}</h3>
                <div className="mt-1 text-[0.7rem] text-muted">{formatDate(a.createdAt)}</div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
