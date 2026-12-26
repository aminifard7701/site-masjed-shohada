import { NextRequest } from "next/server";
import { db } from "@/db";
import { users, sessions } from "@/db/schema";
import { and, eq, ne } from "drizzle-orm";
import { assertSameOrigin, handle, ApiError } from "@/lib/api";
import { createSession, destroySession, getUser, logActivity, throttle, resetThrottle, clientIp } from "@/lib/auth";
import { hashPassword, verifyPassword, encrypt } from "@/lib/secrets";
import { ensureInit } from "@/lib/init";
import { cookies } from "next/headers";
import crypto from "node:crypto";

export const dynamic = "force-dynamic";
const DUMMY = hashPassword("dummy-password-for-timing");

export const POST = handle(async (req: NextRequest, ctx: { params: Promise<{ action: string }> }) => {
  const { action } = await ctx.params;
  await assertSameOrigin();
  await ensureInit();
  const body = await req.json().catch(() => ({}));

  if (action === "login") {
    const username = String(body.username || "").trim().slice(0, 64);
    const password = String(body.password || "").slice(0, 200);
    const key = `${await clientIp()}|${username.toLowerCase()}`;
    if (!throttle(key)) throw new ApiError(429, "تلاش‌های ناموفق زیاد بود. چند دقیقه بعد دوباره تلاش کنید.");
    const [u] = await db.select().from(users).where(eq(users.username, username));
    const ok = verifyPassword(password, u?.passwordHash || DUMMY) && !!u;
    if (!ok) {
      await logActivity(null, "login-failed", "user", undefined, username);
      throw new ApiError(401, "نام کاربری یا رمز عبور اشتباه است");
    }
    if (!u.active) throw new ApiError(403, "حساب کاربری شما غیرفعال شده است");
    if (u.role === "member" && !u.permissions?.panel) throw new ApiError(403, "مجوز ورود به پنل برای شما فعال نیست");
    resetThrottle(key);
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id));
    await createSession(u.id);
    await logActivity({ id: u.id, username: u.username }, "login", "user", u.id);
    return Response.json({ ok: true, next: u.profileCompleted ? "/admin" : "/admin/complete-profile" });
  }

  if (action === "logout") {
    const user = await getUser();
    await destroySession();
    if (user) await logActivity(user, "logout", "user", user.id);
    return Response.json({ ok: true });
  }

  const user = await getUser();
  if (!user) throw new ApiError(401, "ابتدا وارد شوید");

  if (action === "password") {
    const current = String(body.current || "");
    const next = String(body.next || "");
    if (next.length < 8) throw new ApiError(400, "رمز جدید حداقل ۸ نویسه باشد");
    const [u] = await db.select().from(users).where(eq(users.id, user.id));
    if (!verifyPassword(current, u.passwordHash)) throw new ApiError(400, "رمز فعلی اشتباه است");
    await db.update(users).set({ passwordHash: hashPassword(next) }).where(eq(users.id, user.id));
    // invalidate other sessions
    const jar = await cookies();
    const t = jar.get("sid")?.value;
    const keep = t ? crypto.createHash("sha256").update(t).digest("hex") : "";
    await db.delete(sessions).where(and(eq(sessions.userId, user.id), ne(sessions.id, keep)));
    await logActivity(user, "change-password", "user", user.id);
    return Response.json({ ok: true });
  }

  if (action === "profile") {
    const firstName = String(body.firstName || "").trim().slice(0, 60);
    const lastName = String(body.lastName || "").trim().slice(0, 60);
    const birthDate = String(body.birthDate || "").trim().slice(0, 20);
    const phone = String(body.phone || "").replace(/\s/g, "").slice(0, 20);
    const nationalId = String(body.nationalId || "").replace(/\s/g, "").slice(0, 10);
    if (!firstName || !lastName || !birthDate) throw new ApiError(400, "نام، نام خانوادگی و تاریخ تولد الزامی است");
    if (!/^(\+98|0)?9\d{9}$|^0\d{10}$/.test(phone.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))))) throw new ApiError(400, "شماره تماس معتبر نیست");
    const nid = nationalId.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
    if (!/^\d{10}$/.test(nid)) throw new ApiError(400, "کد ملی باید ۱۰ رقم باشد");
    await db.update(users).set({ firstName, lastName, birthDateEnc: encrypt(birthDate), phoneEnc: encrypt(phone), nationalIdEnc: encrypt(nid), profileCompleted: true }).where(eq(users.id, user.id));
    await logActivity(user, "complete-profile", "user", user.id);
    return Response.json({ ok: true });
  }

  throw new ApiError(404, "یافت نشد");
});
