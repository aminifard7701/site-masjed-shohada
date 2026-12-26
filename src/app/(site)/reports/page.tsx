import Link from "next/link";
import type { Metadata } from "next";
import { ReportCardView } from "@/components/ReportCardView";
import { SectionTitle } from "@/components/SectionTitle";
import { Icon } from "@/components/Icon";
import { getReports, countReports } from "@/lib/queries";
import { toCard } from "@/lib/cards";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { asc } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "آرشیو گزارش‌های تصویری" };
const PER = 24;

export default async function ReportsArchive({ searchParams }: { searchParams: Promise<{ page?: string; cat?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const cat = Number(sp.cat) || undefined;
  const [list, total, cats] = await Promise.all([
    getReports({ limit: PER, offset: (page - 1) * PER, categoryId: cat }),
    countReports(),
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER));
  const qs = (p: number) => `/reports?page=${p}${cat ? `&cat=${cat}` : ""}`;
  return (
    <div className="mx-auto max-w-6xl px-3 py-8 sm:px-5">
      <SectionTitle title="آرشیو گزارش‌های تصویری" sub="همه گزارش‌ها از جدید به قدیم" icon="image" />
      <div className="mb-6 flex flex-wrap gap-2">
        <Link href="/reports" className={`btn btn-sm ${!cat ? "btn-primary" : "btn-ghost"}`}>همه</Link>
        {cats.map((c) => (
          <Link key={c.id} href={`/reports?cat=${c.id}`} className={`btn btn-sm ${cat === c.id ? "btn-primary" : "btn-ghost"}`}>{c.name}</Link>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-10 text-center text-muted">گزارشی یافت نشد.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-6">
          {list.map((r, i) => (
            <ReportCardView key={r.id} r={toCard(r)} delay={(i % 2) * 70} />
          ))}
        </div>
      )}
      {pages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-2">
          {page > 1 && <Link href={qs(page - 1)} className="btn btn-ghost btn-sm"><Icon name="chevR" className="h-4 w-4" /> قبلی</Link>}
          <span className="text-sm text-muted">صفحه {page} از {pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="btn btn-ghost btn-sm">بعدی <Icon name="chevL" className="h-4 w-4" /></Link>}
        </div>
      )}
    </div>
  );
}
