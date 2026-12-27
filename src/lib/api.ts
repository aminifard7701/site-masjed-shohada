import { headers } from "next/headers";
import { getUser } from "./auth";
import { can, type SessionUser } from "./perms";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Same-origin check for state-changing requests (CSRF defence in addition to SameSite cookies). */
export async function assertSameOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin) return;
  const host = h.get("x-forwarded-host") || h.get("host");
  try {
    if (new URL(origin).host !== host) throw new ApiError(403, "درخواست نامعتبر است");
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(403, "درخواست نامعتبر است");
  }
}

export async function requireUser(opts: { super?: boolean; perm?: string; write?: boolean } = {}): Promise<SessionUser> {
  if (opts.write) await assertSameOrigin();
  const user = await getUser();
  if (!user) throw new ApiError(401, "ابتدا وارد شوید");
  if (!user.profileCompleted && user.role !== "super") throw new ApiError(403, "ابتدا مشخصات خود را تکمیل کنید");
  if (user.role === "member" && !user.permissions.panel) throw new ApiError(403, "دسترسی ورود به پنل ندارید");
  if (opts.super && user.role !== "super") throw new ApiError(403, "این بخش فقط برای مدیر اصلی است");
  if (opts.perm && !can(user, opts.perm)) throw new ApiError(403, "مجوز لازم را ندارید");
  return user;
}

export function handle<T extends unknown[]>(fn: (...args: T) => Promise<Response>) {
  return async (...args: T): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: "خطای داخلی سرور" }, { status: 500 });
    }
  };
}
