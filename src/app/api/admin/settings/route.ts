import { NextRequest } from "next/server";
import { handle, requireUser, ApiError } from "@/lib/api";
import { getSettings, setSetting } from "@/lib/settings";
import { logActivity } from "@/lib/auth";
import { db } from "@/db";
import { media } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";
const KEYS = ["siteName", "siteTagline", "footerText", "contactPhone", "contactAddress", "compressImages", "compressVideos", "logoMediaId", "fontMediaId", "fontMediaExt"];

export const GET = handle(async () => {
  await requireUser({ super: true });
  return Response.json({ settings: await getSettings() });
});

export const PUT = handle(async (req: NextRequest) => {
  const user = await requireUser({ super: true, write: true });
  const b = await req.json().catch(() => ({}));
  for (const k of KEYS) {
    if (b[k] === undefined) continue;
    let v = String(b[k]).slice(0, 500);
    if (k === "compressImages" || k === "compressVideos") v = b[k] === true || b[k] === "1" ? "1" : "0";
    if (k === "siteName" && !v.trim()) throw new ApiError(400, "نام سایت نمی‌تواند خالی باشد");
    if (k === "logoMediaId" && v) {
      const [m] = await db.select().from(media).where(eq(media.id, v));
      if (!m || m.kind !== "image") throw new ApiError(400, "لوگو نامعتبر است");
    }
    if (k === "fontMediaId" && v) {
      const [m] = await db.select().from(media).where(eq(media.id, v));
      if (!m || m.kind !== "file" || m.scope !== "font" || !["woff", "woff2", "ttf"].includes(m.ext)) {
        throw new ApiError(400, "فایل فونت نامعتبر است");
      }
    }
    if (k === "fontMediaExt" && v && !["woff", "woff2", "ttf"].includes(v)) {
      throw new ApiError(400, "فرمت فونت نامعتبر است");
    }
    await setSetting(k, v);
  }
  await logActivity(user, "update", "settings", undefined, Object.keys(b).join(","));
  return Response.json({ settings: await getSettings() });
});
