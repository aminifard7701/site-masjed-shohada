import { NextRequest } from "next/server";
import { handle, requireUser, ApiError } from "@/lib/api";
import { saveUpload, deleteMedia } from "@/lib/media";
import { can, type SessionUser } from "@/lib/perms";
import { logActivity } from "@/lib/auth";
import { setSetting } from "@/lib/settings";
import { db } from "@/db";
import { media } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function allowed(u: SessionUser, scope: string, kind: "image" | "video" | "file"): boolean {
  if (u.role === "super") return true;
  const any = (...p: string[]) => p.some((x) => can(u, x));
  switch (scope) {
    case "gallery": return kind === "image" ? any("uploadImage") : kind === "video" ? any("uploadVideo") : false;
    case "report": return kind === "image" ? any("addReport", "uploadImage") : kind === "video" ? any("addReport", "uploadVideo") : false;
    case "poster": return kind === "image" && any("addPoster");
    case "cover": return kind === "image" && any("addText", "addArticle", "addStory", "uploadBook");
    case "file": return kind === "file" && any("uploadBook", "addText", "addArticle", "addStory");
    default: return false;
  }
}

export const POST = handle(async (req: NextRequest) => {
  const user = await requireUser({ write: true });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "فایلی ارسال نشده است");
  const scope = String(form.get("scope") || "gallery");
  if (!["gallery", "report", "poster", "cover", "file", "logo"].includes(scope)) throw new ApiError(400, "بخش نامعتبر است");
  if (scope === "logo" && user.role !== "super") throw new ApiError(403, "فقط مدیر اصلی");
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const kind: "image" | "video" | "file" = ["jpg", "jpeg", "png", "webp", "gif", "avif"].includes(ext) ? "image" : ["mp4", "mov", "webm", "mkv", "m4v"].includes(ext) ? "video" : "file";
  if (!allowed(user, scope, kind)) throw new ApiError(403, "مجوز بارگذاری این نوع فایل را ندارید");
  const allowedKinds = scope === "gallery" || scope === "report" ? (["image", "video"] as const) : scope === "file" ? (["file"] as const) : (["image"] as const);
  const m = await saveUpload(file, {
    scope,
    uploaderId: user.id,
    allowDownload: form.get("allowDownload") === "1",
    require169: form.get("require169") === "1" || scope === "cover",
    allowedKinds: [...allowedKinds],
    title: String(form.get("title") || "") || undefined,
    cropMode: String(form.get("cropMode") || "center"),
    published: scope === "gallery" ? (user.role === "super" || can(user, "publish")) : true,
  });
  // logo replacement: remove previous logo
  if (scope === "logo") {
    const old = await db.select().from(media).where(eq(media.scope, "logo"));
    for (const o of old) if (o.id !== m.id) await deleteMedia(o.id);
    await setSetting("logoMediaId", m.id);
  }
  await logActivity(user, "upload", "media", m.id, `${m.originalName} (${scope})`);
  return Response.json({
    item: {
      id: m.id, kind: m.kind, name: m.originalName, status: m.status, statusNote: m.statusNote, width: m.width, height: m.height,
      thumb: m.kind === "image" ? `/media/${m.id}/thumb` : null,
    },
  });
});
