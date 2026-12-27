import fs from "node:fs";
import { Readable } from "node:stream";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { media } from "@/db/schema";
import { eq } from "drizzle-orm";
import { mediaPath, MIME_BY_EXT } from "@/lib/media";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

function disposition(name: string, download: boolean) {
  const safe = encodeURIComponent(name);
  return `${download ? "attachment" : "inline"}; filename*=UTF-8''${safe}`;
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string; variant: string }> }) {
  const { id, variant } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const [m] = await db.select().from(media).where(eq(media.id, id)).limit(1);
  if (!m) return new Response("Not found", { status: 404 });

  const download = req.nextUrl.searchParams.get("download") === "1";
  let file: string;
  let mime: string;
  let immutable = false;
  let forceName: string | null = null;

  const user = await getUser();
  const isStaff = !!user;

  switch (variant) {
    case "display":
      if (m.kind !== "image" || !m.hasDisplay) return new Response("Not found", { status: 404 });
      file = mediaPath(id, m.ext === "gif" ? "display.gif" : "display.webp");
      mime = m.ext === "gif" ? "image/gif" : "image/webp";
      immutable = true;
      break;
    case "thumb":
      if (!m.hasThumb) return new Response("Not found", { status: 404 });
      file = mediaPath(id, "thumb.webp");
      mime = "image/webp";
      immutable = true;
      break;
    case "poster":
      if (!m.hasPoster) return new Response("Not found", { status: 404 });
      file = mediaPath(id, "poster.jpg");
      mime = "image/jpeg";
      immutable = true;
      break;
    case "video":
      if (m.kind !== "video") return new Response("Not found", { status: 404 });
      if (m.hasVideo) {
        file = mediaPath(id, "video.mp4");
        mime = "video/mp4";
      } else {
        file = mediaPath(id, `original.${m.ext}`);
        mime = m.mime;
      }
      break;
    case "file":
    case "original":
      if (variant === "file" && m.kind !== "file" && !download) return new Response("Not found", { status: 404 });
      if ((variant === "original" || download) && !(m.allowDownload || isStaff)) {
        return new Response("دانلود این فایل مجاز نیست", { status: 403 });
      }
      file = mediaPath(id, `original.${m.ext}`);
      mime = MIME_BY_EXT[m.ext] || m.mime;
      forceName = m.originalName;
      break;
    default:
      return new Response("Not found", { status: 404 });
  }

  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(file);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const headers: Record<string, string> = {
    "Content-Type": mime,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": immutable ? "public, max-age=31536000, immutable" : "private, max-age=3600",
  };
  if (forceName) headers["Content-Disposition"] = disposition(forceName, download);
  if (mime.startsWith("text/html")) return new Response("Forbidden", { status: 403 });

  const range = req.headers.get("range");
  if (range) {
    const mt = /bytes=(\d*)-(\d*)/.exec(range);
    if (mt) {
      let start = mt[1] ? parseInt(mt[1], 10) : 0;
      let end = mt[2] ? parseInt(mt[2], 10) : stat.size - 1;
      if (!mt[1] && mt[2]) {
        start = Math.max(0, stat.size - parseInt(mt[2], 10));
        end = stat.size - 1;
      }
      end = Math.min(end, stat.size - 1);
      if (start > end || start >= stat.size) {
        return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
      }
      const stream = Readable.toWeb(fs.createReadStream(file, { start, end })) as ReadableStream;
      return new Response(stream, {
        status: 206,
        headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Content-Length": String(end - start + 1) },
      });
    }
  }
  const stream = Readable.toWeb(fs.createReadStream(file)) as ReadableStream;
  return new Response(stream, { headers: { ...headers, "Content-Length": String(stat.size) } });
}
