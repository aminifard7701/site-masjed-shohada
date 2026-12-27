import { NextRequest } from "next/server";
import crypto from "node:crypto";
import { db } from "@/db";
import { pageViews } from "@/db/schema";
import { ensureInit } from "@/lib/init";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  await ensureInit();
  const body = await req.json().catch(() => null);
  const p = String(body?.path || "").slice(0, 200);
  if (!p.startsWith("/") || p.startsWith("/admin") || p.startsWith("/api")) return Response.json({ ok: true });
  let vid = req.cookies.get("vid")?.value;
  const isNew = !vid;
  if (!vid) vid = crypto.randomBytes(12).toString("hex");
  let kind: string | null = null;
  let refId: number | null = null;
  const m = /^\/(reports|sokhannegar|live)\/(\d+)$/.exec(p);
  if (m) {
    kind = m[1] === "reports" ? "report" : m[1] === "sokhannegar" ? "article" : "live";
    refId = Number(m[2]);
  }
  await db.insert(pageViews).values({ path: p, kind, refId, visitor: vid });
  const res = Response.json({ ok: true });
  if (isNew) res.headers.append("Set-Cookie", `vid=${vid}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly`);
  return res;
}
