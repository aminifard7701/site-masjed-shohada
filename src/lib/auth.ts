import { cache } from "react";
import { cookies, headers } from "next/headers";
import crypto from "node:crypto";
import { db } from "@/db";
import { users, sessions, activityLogs } from "@/db/schema";
import { eq, and, gt } from "drizzle-orm";
import { ensureInit } from "./init";
import { can, type SessionUser } from "./perms";

export const COOKIE = "sid";
const SESSION_DAYS = 7;

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "local";
}

export async function createSession(userId: number) {
  const token = crypto.randomBytes(32).toString("hex");
  const h = await headers();
  await db.insert(sessions).values({
    id: sha(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5),
    ip: await clientIp(),
    userAgent: (h.get("user-agent") || "").slice(0, 200),
  });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await db.delete(sessions).where(eq(sessions.id, sha(t)));
  jar.delete(COOKIE);
}

export const getUser = cache(async (): Promise<SessionUser | null> => {
  await ensureInit();
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (!t) return null;
  const rows = await db
    .select({ u: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha(t)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  const u = rows[0]?.u;
  if (!u || !u.active) return null;
  return {
    id: u.id,
    username: u.username,
    role: u.role as "super" | "member",
    permissions: u.permissions || {},
    profileCompleted: u.profileCompleted,
    firstName: u.firstName,
    lastName: u.lastName,
  };
});

export async function logActivity(
  user: { id: number; username: string } | null,
  action: string,
  entity?: string,
  entityId?: string | number,
  details?: string
) {
  try {
    await db.insert(activityLogs).values({
      userId: user?.id ?? null,
      username: user?.username ?? null,
      action,
      entity: entity ?? null,
      entityId: entityId != null ? String(entityId) : null,
      details: details?.slice(0, 500) ?? null,
      ip: await clientIp(),
    });
  } catch {}
}

/** Simple in-memory login throttle (per IP+username). */
const attempts = new Map<string, { n: number; first: number }>();
export function throttle(key: string, max = 6, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || now - a.first > windowMs) {
    attempts.set(key, { n: 1, first: now });
    return true;
  }
  a.n++;
  return a.n <= max;
}
export function resetThrottle(key: string) {
  attempts.delete(key);
}

export { can };
