import type { Metadata } from "next";
import { db } from "@/db";
import { media, reports, reportItems } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { MediaGrid, type GridItem } from "@/components/MediaGrid";
import { SectionTitle } from "@/components/SectionTitle";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "تصاویر" };

export default async function ImagesPage() {
  const [gallery, fromReports] = await Promise.all([
    db.select().from(media).where(and(eq(media.kind, "image"), eq(media.scope, "gallery"), eq(media.published, true))).orderBy(desc(media.createdAt)).limit(200),
    db
      .select({ m: media, r: reports.title, rid: reports.id, at: reports.createdAt })
      .from(reportItems)
      .innerJoin(reports, eq(reports.id, reportItems.reportId))
      .innerJoin(media, eq(media.id, reportItems.mediaId))
      .where(and(eq(reports.status, "published"), eq(media.kind, "image")))
      .orderBy(desc(reports.createdAt), reportItems.sortOrder)
      .limit(200),
  ]);
  const items: (GridItem & { at: number })[] = [
    ...gallery.map((m) => ({ id: m.id, kind: "image" as const, thumb: m.hasThumb ? `/media/${m.id}/thumb` : `/media/${m.id}/display`, full: `/media/${m.id}/display`, poster: null, title: m.title || "", allowDownload: m.allowDownload, w: m.width, h: m.height, at: m.createdAt.getTime() })),
    ...fromReports.map(({ m, r, rid, at }) => ({ id: m.id, kind: "image" as const, thumb: m.hasThumb ? `/media/${m.id}/thumb` : `/media/${m.id}/display`, full: `/media/${m.id}/display`, poster: null, title: r, href: `/reports/${rid}`, allowDownload: m.allowDownload, w: m.width, h: m.height, at: at.getTime() })),
  ].sort((a, b) => b.at - a.at);
  return (
    <div className="mx-auto max-w-6xl px-3 py-8 sm:px-5">
      <SectionTitle title="تصاویر" sub="مجموعه تصاویر منتشرشده؛ با حفظ نسبت اصلی هر تصویر" icon="image" />
      {items.length ? <MediaGrid items={items} variant="masonry" /> : <p className="rounded-2xl border border-dashed border-border p-10 text-center text-muted">هنوز تصویری منتشر نشده است.</p>}
    </div>
  );
}
