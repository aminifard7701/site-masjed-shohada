import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { NextRequest } from "next/server";
import { handle, requireUser, ApiError } from "@/lib/api";
import { STORAGE_DIR } from "@/lib/secrets";
import { logActivity } from "@/lib/auth";

export const dynamic = "force-dynamic";
const DIR = path.join(STORAGE_DIR, "backups");

function dump(file: string): Promise<boolean> {
  return new Promise((resolve) => {
    const p = spawn("pg_dump", ["--no-owner", "--clean", "--if-exists", "-f", file, process.env.DATABASE_URL || ""]);
    p.on("error", () => resolve(false));
    p.on("close", (c) => resolve(c === 0));
  });
}

export const GET = handle(async (req: NextRequest) => {
  await requireUser({ super: true });
  await fs.promises.mkdir(DIR, { recursive: true });
  const file = req.nextUrl.searchParams.get("file");
  if (file) {
    if (!/^backup-[\w.-]+\.sql$/.test(file)) throw new ApiError(400, "نام فایل نامعتبر است");
    const p = path.join(DIR, file);
    if (!fs.existsSync(p)) throw new ApiError(404, "یافت نشد");
    return new Response(new Uint8Array(await fs.promises.readFile(p)), { headers: { "Content-Type": "application/sql", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "no-store" } });
  }
  const names = (await fs.promises.readdir(DIR)).filter((n) => n.endsWith(".sql")).sort().reverse();
  const items = await Promise.all(names.slice(0, 20).map(async (n) => ({ name: n, size: (await fs.promises.stat(path.join(DIR, n))).size })));
  return Response.json({ items });
});

export const POST = handle(async () => {
  const user = await requireUser({ super: true, write: true });
  await fs.promises.mkdir(DIR, { recursive: true });
  const name = `backup-${new Date().toISOString().replace(/[:.]/g, "-")}.sql`;
  const ok = await dump(path.join(DIR, name));
  if (!ok) throw new ApiError(500, "pg_dump روی سرور در دسترس نیست. از دستور pg_dump خارج از برنامه استفاده کنید.");
  await logActivity(user, "backup", "database", undefined, name);
  return Response.json({ ok: true, name });
});
