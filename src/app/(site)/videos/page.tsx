import type { Metadata } from "next";
import { db } from "@/db";
import { media, reports, reportItems } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { MediaGrid, type GridItem } from "@/components/MediaGrid";
import { SectionTitle } from "@/components/SectionTitle";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "ویدئوها" };

export default async function VideosPage() {
  const [gallery, fromReports] = await Promise.all([
    db.select().from(media).where(and(eq(media.kind, "video"), eq(media.scope, "gallery"), eq(media.published, true), eq(media.status, "ready"))).orderBy(desc(media.createdAt)).limit(100),
    db
      .select({ m: media, r: reports.title, rid: reports.id, at: reports.createdAt })
      .from(reportItems)
      .innerJoin(reports, eq(reports.id, reportItems.reportId))
      .innerJoin(media, eq(media.id, reportItems.mediaId))
      .where(and(eq(reports.status, "published"), eq(media.kind, "video"), eq(media.status, "ready")))
      .orderBy(desc(reports.createdAt))
      .limit(100),
  ]);
  const mk = (m: typeof media.$inferSelect, title: string, at: Date, href?: string): GridItem & { at: number } => ({
    id: m.id, kind: "video", thumb: m.hasPoster ? `/media/${m.id}/poster` : "", full: `/media/${m.id}/video`, poster: m.hasPoster ? `/media/${m.id}/poster` : null,
    title, href, allowDownload: m.allowDownload, w: m.width, h: m.height, at: at.getTime(),
  });
  const items = [...gallery.map((m) => mk(m, m.title || m.originalName, m.createdAt)), ...fromReports.map(({ m, r, rid, at }) => mk(m, r, at, `/reports/${rid}`))].sort((a, b) => b.at - a.at);
  return (
    <div className="mx-auto max-w-6xl px-3 py-8 sm:px-5">
      <SectionTitle title="ویدئوها" sub="ویدئوهای منتشرشده" icon="video" />
      {items.length ? <MediaGrid items={items} variant="video" /> : <p className="rounded-2xl border border-dashed border-border p-10 text-center text-muted">هنوز ویدئویی منتشر نشده است.</p>}
    </div>
  );
}
