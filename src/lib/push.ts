import * as webpushNS from "web-push";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const webpush: typeof webpushNS = (webpushNS as any).default ?? webpushNS;
import { db } from "@/db";
import { lives, pushSubscriptions, pushDeliveries } from "@/db/schema";
import { and, eq, isNull } from "drizzle-orm";
import { getSecrets } from "./secrets";

let configured = false;
function configure() {
  if (configured) return;
  const s = getSecrets();
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", s.vapidPublic, s.vapidPrivate);
  configured = true;
}

/** Sends a push notification for a live stream to every active subscriber exactly once (dedupe via push_deliveries). */
export async function notifyLive(liveId: number, origin?: string) {
  configure();
  // Atomically claim the notification so concurrent calls never send duplicates
  const claimed = await db
    .update(lives)
    .set({ notifiedAt: new Date() })
    .where(and(eq(lives.id, liveId), isNull(lives.notifiedAt), eq(lives.enabled, true)))
    .returning();
  const live = claimed[0];
  if (!live) return { sent: 0 };

  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.active, true));
  const base = origin || process.env.SITE_URL || "";
  const payload = JSON.stringify({
    title: `پخش زنده: ${live.title}`,
    body: live.description?.slice(0, 120) || "پخش زنده جدید آغاز شد؛ برای مشاهده کلیک کنید.",
    url: `${base}/live/${live.id}`,
    tag: `live-${live.id}`,
  });
  let sent = 0;
  await Promise.allSettled(
    subs.map(async (sub) => {
      const ins = await db.insert(pushDeliveries).values({ liveId: live.id, subscriptionId: sub.id }).onConflictDoNothing().returning();
      if (!ins.length) return; // already delivered
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 3600 });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id));
      }
    })
  );
  return { sent };
}
