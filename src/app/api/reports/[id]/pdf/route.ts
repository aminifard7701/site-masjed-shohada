import { NextRequest } from "next/server";
import { buildReportPdf } from "@/lib/pdf";
import { getUser, logActivity } from "@/lib/auth";
import { ensureInit } from "@/lib/init";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await ensureInit();
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return Response.json({ error: "نامعتبر" }, { status: 400 });
  const wantAdmin = req.nextUrl.searchParams.get("admin") === "1";
  let admin = false;
  if (wantAdmin) {
    const user = await getUser();
    if (!user || user.role !== "super") return Response.json({ error: "فقط مدیر اصلی" }, { status: 403 });
    admin = true;
    await logActivity(user, "pdf-admin", "report", id, "تولید PDF مدیریتی");
  }
  try {
    const pdf = await buildReportPdf(id, { admin });
    if (!pdf) return Response.json({ error: "گزارش یافت نشد" }, { status: 404 });
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="report-${id}${admin ? "-admin" : ""}.pdf"`,
        "Cache-Control": admin ? "no-store" : "public, max-age=300",
      },
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "خطا در تولید PDF" }, { status: 500 });
  }
}
