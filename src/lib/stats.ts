import fs from "node:fs";
import { db } from "@/db";
import { reports, articles, posters, media, users, lives, pageViews, activityLogs, pushSubscriptions } from "@/db/schema";
import { desc, eq, sql, and, gte } from "drizzle-orm";
import { STORAGE_DIR } from "./secrets";

const count = async (q: PromiseLike<{ n: number }[]>) => (await q)[0]?.n ?? 0;

export async function superStats() {
  const [nReports, nReportsPub, nArticles, nPosters, nImages, nVideos, nFiles, nMembers, nLives, nLivesActive, nSubs, visits, uniq] = await Promise.all([
    count(db.select({ n: sql<number>`count(*)::int` }).from(reports)),
    count(db.select({ n: sql<number>`count(*)::int` }).from(reports).where(eq(reports.status, "published"))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(articles)),
    count(db.select({ n: sql<number>`count(*)::int` }).from(posters)),
    count(db.select({ n: sql<number>`count(*)::int` }).from(media).where(eq(media.kind, "image"))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(media).where(eq(media.kind, "video"))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(media).where(eq(media.kind, "file"))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(users).where(eq(users.role, "member"))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(lives)),
    count(db.select({ n: sql<number>`count(*)::int` }).from(lives).where(eq(lives.status, "active"))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(pushSubscriptions).where(eq(pushSubscriptions.active, true))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(pageViews)),
    count(db.select({ n: sql<number>`count(distinct visitor)::int` }).from(pageViews)),
  ]);

  const since = new Date(Date.now() - 13 * 864e5);
  since.setHours(0, 0, 0, 0);
  const daily = await db
    .select({ d: sql<string>`to_char(date_trunc('day', ${pageViews.createdAt}), 'YYYY-MM-DD')`, n: sql<number>`count(*)::int`, u: sql<number>`count(distinct visitor)::int` })
    .from(pageViews)
    .where(gte(pageViews.createdAt, since))
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  const top = await db
    .select({ kind: pageViews.kind, refId: pageViews.refId, n: sql<number>`count(*)::int` })
    .from(pageViews)
    .where(and(sql`${pageViews.kind} is not null`))
    .groupBy(pageViews.kind, pageViews.refId)
    .orderBy(sql`3 desc`)
    .limit(8);
  const topNamed = await Promise.all(
    top.map(async (t) => {
      let title = "";
      if (t.kind === "report") title = (await db.select({ t: reports.title }).from(reports).where(eq(reports.id, t.refId!)))[0]?.t || "";
      if (t.kind === "article") title = (await db.select({ t: articles.title }).from(articles).where(eq(articles.id, t.refId!)))[0]?.t || "";
      if (t.kind === "live") title = (await db.select({ t: lives.title }).from(lives).where(eq(lives.id, t.refId!)))[0]?.t || "";
      return { ...t, title: title || "(حذف‌شده)", label: t.kind === "report" ? "گزارش" : t.kind === "article" ? "سخن‌نگار" : "پخش زنده" };
    })
  );

  const activities = await db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(12);
  const [sizes] = await db.select({ o: sql<number>`coalesce(sum(${media.size}),0)::bigint`, p: sql<number>`coalesce(sum(${media.processedSize}),0)::bigint` }).from(media);
  let disk: { total: number; free: number } | null = null;
  try {
    const st = await fs.promises.statfs(STORAGE_DIR);
    disk = { total: Number(st.blocks) * Number(st.bsize), free: Number(st.bavail) * Number(st.bsize) };
  } catch {}

  return {
    nReports, nReportsPub, nArticles, nPosters, nImages, nVideos, nFiles, nMembers, nLives, nLivesActive, nSubs, visits, uniq,
    total: nReports + nArticles + nPosters, daily, top: topNamed, activities, original: Number(sizes.o), processed: Number(sizes.p), disk,
  };
}

export async function memberStats(userId: number) {
  const [r, a, p, m, pending] = await Promise.all([
    count(db.select({ n: sql<number>`count(*)::int` }).from(reports).where(eq(reports.publisherId, userId))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(articles).where(eq(articles.publisherId, userId))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(posters).where(eq(posters.authorId, userId))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(media).where(eq(media.uploaderId, userId))),
    count(
      db
        .select({ n: sql<number>`(select count(*) from reports where publisher_id = ${userId} and status = 'pending') + (select count(*) from articles where publisher_id = ${userId} and status = 'pending')` })
        .from(sql`(select 1) t`)
    ),
  ]);
  const activities = await db.select().from(activityLogs).where(eq(activityLogs.userId, userId)).orderBy(desc(activityLogs.createdAt)).limit(10);
  return { reports: r, articles: a, posters: p, media: m, pending, activities };
}
