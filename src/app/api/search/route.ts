import { NextRequest } from "next/server";
import { getReports, getArticles, getLives } from "@/lib/queries";
import { ARTICLE_TYPES } from "@/lib/format";
import { ensureInit } from "@/lib/init";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await ensureInit();
  const q = (req.nextUrl.searchParams.get("q") || "").trim().slice(0, 60);
  if (q.length < 2) return Response.json({ hits: [] });
  const [reps, arts, lvs] = await Promise.all([getReports({ q, limit: 6 }), getArticles({ q, limit: 6 }), getLives()]);
  const hits = [
    ...reps.map((r) => ({ type: "گزارش", title: r.title, href: `/reports/${r.id}`, sub: r.description.slice(0, 70) })),
    ...arts.map((a) => ({ type: ARTICLE_TYPES[a.type], title: a.title, href: `/sokhannegar/${a.id}`, sub: a.description.slice(0, 70) })),
    ...lvs.filter((l) => l.title.includes(q) || (l.description || "").includes(q)).slice(0, 4).map((l) => ({ type: "پخش زنده", title: l.title, href: `/live/${l.id}`, sub: (l.description || "").slice(0, 70) })),
  ];
  return Response.json({ hits });
}
