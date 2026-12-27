import { db } from "@/db";
import { reports, reportItems, media, posters, articles, categories, lives, menuItems } from "@/db/schema";
import { and, desc, eq, inArray, ilike, or, asc, sql } from "drizzle-orm";

export type Slide = {
  id: string;
  kind: "image" | "video";
  src: string; // display image or poster
  full: string; // large display (image) / video url
  video: string | null;
  poster: string | null;
  width: number | null;
  height: number | null;
  cropMode: string;
  caption: string;
  allowDownload: boolean;
  originalName: string;
  status: string;
};

export type ReportCard = {
  id: number;
  title: string;
  description: string;
  createdAt: Date;
  cropMode: string;
  category: string | null;
  slides: Slide[];
};

type MediaRow = typeof media.$inferSelect;

export function toSlide(m: MediaRow, caption = ""): Slide | null {
  if (m.kind === "image") {
    return {
      id: m.id, kind: "image",
      src: m.hasThumb ? `/media/${m.id}/thumb` : `/media/${m.id}/display`,
      full: `/media/${m.id}/display`,
      video: null, poster: null, width: m.width, height: m.height, cropMode: m.cropMode,
      caption, allowDownload: m.allowDownload, originalName: m.originalName, status: m.status,
    };
  }
  if (m.kind === "video") {
    return {
      id: m.id, kind: "video",
      src: m.hasPoster ? `/media/${m.id}/poster` : "",
      full: `/media/${m.id}/video`,
      video: m.status === "ready" ? `/media/${m.id}/video` : null,
      poster: m.hasPoster ? `/media/${m.id}/poster` : null,
      width: m.width, height: m.height, cropMode: m.cropMode,
      caption, allowDownload: m.allowDownload, originalName: m.originalName, status: m.status,
    };
  }
  return null;
}

/** Card images use the larger display version for the sliders (sharper) */
function cardSlide(s: Slide): Slide {
  return s.kind === "image" ? { ...s, src: s.full } : s;
}

export async function getPosters(limit = 5) {
  const rows = await db
    .select({ p: posters, m: media })
    .from(posters)
    .innerJoin(media, eq(media.id, posters.mediaId))
    .where(and(eq(posters.active, true), eq(posters.status, "published")))
    .orderBy(desc(posters.createdAt), desc(posters.id))
    .limit(limit);
  return rows.map(({ p, m }) => ({ id: p.id, title: p.title, link: p.link || "", src: `/media/${m.id}/display` }));
}

async function attachSlides(rows: (typeof reports.$inferSelect)[], max = 12): Promise<ReportCard[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const items = await db
    .select({ it: reportItems, m: media })
    .from(reportItems)
    .innerJoin(media, eq(media.id, reportItems.mediaId))
    .where(inArray(reportItems.reportId, ids))
    .orderBy(asc(reportItems.sortOrder), asc(reportItems.id));
  const cats = await db.select().from(categories);
  const catMap = new Map(cats.map((c) => [c.id, c.name]));
  return rows.map((r) => {
    const slides = items
      .filter((x) => x.it.reportId === r.id && x.m.status !== "failed")
      .map((x) => toSlide(x.m, x.it.caption || ""))
      .filter((s): s is Slide => !!s)
      .slice(0, max)
      .map(cardSlide);
    return {
      id: r.id, title: r.title, description: r.description || "", createdAt: r.createdAt,
      cropMode: r.cropMode, category: r.categoryId ? catMap.get(r.categoryId) || null : null, slides,
    };
  });
}

export async function getReports(opts: { limit?: number; offset?: number; categoryId?: number; q?: string } = {}) {
  const conds = [eq(reports.status, "published")];
  if (opts.categoryId) conds.push(eq(reports.categoryId, opts.categoryId));
  if (opts.q) conds.push(or(ilike(reports.title, `%${opts.q}%`), ilike(reports.description, `%${opts.q}%`))!);
  const rows = await db
    .select()
    .from(reports)
    .where(and(...conds))
    .orderBy(desc(reports.createdAt), desc(reports.id))
    .limit(opts.limit ?? 50)
    .offset(opts.offset ?? 0);
  return attachSlides(rows);
}

export async function countReports() {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(reports).where(eq(reports.status, "published"));
  return n;
}

export async function getReport(id: number) {
  const [r] = await db.select().from(reports).where(and(eq(reports.id, id), eq(reports.status, "published"))).limit(1);
  if (!r) return null;
  const items = await db
    .select({ it: reportItems, m: media })
    .from(reportItems)
    .innerJoin(media, eq(media.id, reportItems.mediaId))
    .where(eq(reportItems.reportId, id))
    .orderBy(asc(reportItems.sortOrder), asc(reportItems.id));
  const slides = items.map((x) => toSlide(x.m, x.it.caption || "")).filter((s): s is Slide => !!s);
  const [cat] = r.categoryId ? await db.select().from(categories).where(eq(categories.id, r.categoryId)) : [];
  // NOTE: publisherId intentionally not returned
  return {
    id: r.id, title: r.title, description: r.description || "", createdAt: r.createdAt,
    allowDownload: r.allowDownload, cropMode: r.cropMode, category: cat?.name || null, categoryId: r.categoryId, slides,
  };
}

export async function getRelatedReports(id: number, categoryId: number | null, limit = 4) {
  let rows: (typeof reports.$inferSelect)[] = [];
  if (categoryId) {
    rows = await db.select().from(reports)
      .where(and(eq(reports.status, "published"), eq(reports.categoryId, categoryId), sql`${reports.id} <> ${id}`))
      .orderBy(desc(reports.createdAt)).limit(limit);
  }
  if (rows.length < limit) {
    const have = [id, ...rows.map((r) => r.id)];
    const more = await db.select().from(reports)
      .where(and(eq(reports.status, "published"), sql`${reports.id} not in (${sql.join(have.map((h) => sql`${h}`), sql`, `)})`))
      .orderBy(desc(reports.createdAt)).limit(limit - rows.length);
    rows = [...rows, ...more];
  }
  return attachSlides(rows, 1);
}

export type ArticleCard = {
  id: number; type: string; title: string; description: string; createdAt: Date;
  cover: string | null; category: string | null;
};

export async function getArticles(opts: { type?: string; categoryId?: number; q?: string; limit?: number; offset?: number } = {}): Promise<ArticleCard[]> {
  const conds = [eq(articles.status, "published")];
  if (opts.type) conds.push(eq(articles.type, opts.type));
  if (opts.categoryId) conds.push(eq(articles.categoryId, opts.categoryId));
  if (opts.q) conds.push(or(ilike(articles.title, `%${opts.q}%`), ilike(articles.description, `%${opts.q}%`))!);
  const rows = await db
    .select({ a: articles, c: categories.name })
    .from(articles)
    .leftJoin(categories, eq(categories.id, articles.categoryId))
    .where(and(...conds))
    .orderBy(desc(articles.createdAt), desc(articles.id))
    .limit(opts.limit ?? 60)
    .offset(opts.offset ?? 0);
  return rows.map(({ a, c }) => ({
    id: a.id, type: a.type, title: a.title, description: a.description || "", createdAt: a.createdAt,
    cover: a.coverMediaId ? `/media/${a.coverMediaId}/display` : null, category: c,
  }));
}

export async function getArticle(id: number) {
  const [row] = await db
    .select({ a: articles, c: categories.name })
    .from(articles)
    .leftJoin(categories, eq(categories.id, articles.categoryId))
    .where(and(eq(articles.id, id), eq(articles.status, "published")))
    .limit(1);
  if (!row) return null;
  const a = row.a;
  let file: { id: string; name: string; ext: string; size: number } | null = null;
  if (a.fileMediaId) {
    const [m] = await db.select().from(media).where(eq(media.id, a.fileMediaId)).limit(1);
    if (m) file = { id: m.id, name: m.originalName, ext: m.ext, size: m.size };
  }
  return {
    id: a.id, type: a.type, title: a.title, description: a.description || "", body: a.body || "",
    createdAt: a.createdAt, allowDownload: a.allowDownload, category: row.c,
    cover: a.coverMediaId ? `/media/${a.coverMediaId}/display` : null, file,
  };
}

export async function getLives(onlyActive = false) {
  const conds = [eq(lives.enabled, true)];
  if (onlyActive) conds.push(eq(lives.status, "active"));
  const rows = await db
    .select({
      id: lives.id, title: lives.title, description: lives.description, scheduledAt: lives.scheduledAt,
      status: lives.status, coverMediaId: lives.coverMediaId, shareLink: lives.shareLink, createdAt: lives.createdAt,
    })
    .from(lives)
    .where(and(...conds))
    .orderBy(sql`case ${lives.status} when 'active' then 0 when 'scheduled' then 1 else 2 end`, desc(lives.createdAt))
    .limit(60);
  return rows.map((r) => ({ ...r, cover: r.coverMediaId ? `/media/${r.coverMediaId}/display` : null }));
}

export async function getMenu() {
  const rows = await db.select().from(menuItems).where(eq(menuItems.visible, true)).orderBy(asc(menuItems.sortOrder), asc(menuItems.id));
  const top = rows.filter((r) => !r.parentId);
  return top.map((t) => ({
    id: t.id, title: t.title, description: t.description || "", icon: t.icon || "page",
    href: menuHref(t),
    children: rows.filter((c) => c.parentId === t.id).map((c) => ({ id: c.id, title: c.title, href: menuHref(c) })),
  }));
}

export function menuHref(m: { href: string | null; slug: string | null; id: number }) {
  if (m.href) return m.href;
  return m.slug ? `/p/${m.slug}` : `/p/${m.id}`;
}
