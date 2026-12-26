import { NextRequest } from "next/server";
import { handle, requireUser, ApiError } from "@/lib/api";
import { RESOURCES } from "@/lib/admin-resources";

export const dynamic = "force-dynamic";

function resolve(name: string) {
  const r = RESOURCES[name];
  if (!r) throw new ApiError(404, "منبع یافت نشد");
  return r;
}

export const GET = handle(async (req: NextRequest, ctx: { params: Promise<{ resource: string }> }) => {
  const r = resolve((await ctx.params).resource);
  const user = await requireUser({ super: r.superOnly });
  return Response.json({ items: await r.list(user, req.nextUrl.searchParams) });
});

export const POST = handle(async (req: NextRequest, ctx: { params: Promise<{ resource: string }> }) => {
  const r = resolve((await ctx.params).resource);
  const user = await requireUser({ super: r.superOnly, write: true });
  const body = await req.json().catch(() => ({}));
  return Response.json({ item: await r.create(user, body) });
});
