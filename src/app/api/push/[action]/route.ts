import { NextRequest } from "next/server";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSecrets } from "@/lib/secrets";
import { assertSameOrigin, handle, ApiError } from "@/lib/api";
import { ensureInit } from "@/lib/init";

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: NextRequest, ctx: { params: Promise<{ action: string }> }) => {
  const { action } = await ctx.params;
  if (action !== "key") throw new ApiError(404, "یافت نشد");
  await ensureInit();
  return Response.json({ key: getSecrets().vapidPublic });
});

export const POST = handle(async (req: NextRequest, ctx: { params: Promise<{ action: string }> }) => {
  const { action } = await ctx.params;
  await assertSameOrigin();
  const body = await req.json().catch(() => null);
  const endpoint = String(body?.endpoint || "");
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000) throw new ApiError(400, "اشتراک نامعتبر است");

  if (action === "subscribe") {
    const p256dh = String(body?.keys?.p256dh || "");
    const auth = String(body?.keys?.auth || "");
    if (!p256dh || !auth) throw new ApiError(400, "کلیدهای اشتراک نامعتبر است");
    await db
      .insert(pushSubscriptions)
      .values({ endpoint, p256dh, auth, active: true, userAgent: (req.headers.get("user-agent") || "").slice(0, 200) })
      .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { p256dh, auth, active: true } });
    return Response.json({ ok: true });
  }
  if (action === "unsubscribe") {
    await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
    return Response.json({ ok: true });
  }
  throw new ApiError(404, "یافت نشد");
});
