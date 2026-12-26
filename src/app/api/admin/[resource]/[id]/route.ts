import { NextRequest } from "next/server";
import { handle, requireUser, ApiError } from "@/lib/api";
import { RESOURCES } from "@/lib/admin-resources";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ resource: string; id: string }> };

function resolve(name: string) {
  const r = RESOURCES[name];
  if (!r) throw new ApiError(404, "منبع یافت نشد");
  return r;
}

export const GET = handle(async (_req: NextRequest, ctx: Ctx) => {
  const { resource, id } = await ctx.params;
  const r = resolve(resource);
  const user = await requireUser({ super: r.superOnly });
  const item = r.get ? await r.get(user, id) : null;
  if (!item) throw new ApiError(404, "یافت نشد");
  return Response.json({ item });
});

export const PUT = handle(async (req: NextRequest, ctx: Ctx) => {
  const { resource, id } = await ctx.params;
  const r = resolve(resource);
  const user = await requireUser({ super: r.superOnly, write: true });
  const body = await req.json().catch(() => ({}));
  return Response.json({ item: await r.update(user, id, body) });
});

export const DELETE = handle(async (_req: NextRequest, ctx: Ctx) => {
  const { resource, id } = await ctx.params;
  const r = resolve(resource);
  const user = await requireUser({ super: r.superOnly, write: true });
  await r.remove(user, id);
  return Response.json({ ok: true });
});
