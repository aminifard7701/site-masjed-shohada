import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import sharp from "sharp";
import ffmpegPath from "ffmpeg-static";
import ffprobe from "ffprobe-static";
import { db } from "@/db";
import { media } from "@/db/schema";
import { eq } from "drizzle-orm";
import { STORAGE_DIR } from "./secrets";
import { getSettings } from "./settings";
import { ApiError } from "./api";

export const MEDIA_DIR = path.join(STORAGE_DIR, "media");

export const LIMITS = {
  image: 30 * 1024 * 1024,
  video: 300 * 1024 * 1024,
  file: 100 * 1024 * 1024,
};

const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "gif", "avif"];
const VIDEO_EXT = ["mp4", "mov", "webm", "mkv", "m4v"];
const FILE_EXT = ["pdf", "txt", "md", "doc", "docx", "rtf", "epub", "odt", "woff", "woff2", "ttf"];

export const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif",
  mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska",
  pdf: "application/pdf", txt: "text/plain; charset=utf-8", md: "text/markdown; charset=utf-8",
  doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  rtf: "application/rtf", epub: "application/epub+zip", odt: "application/vnd.oasis.opendocument.text",
  woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf",
};

export function mediaPath(id: string, name: string) {
  return path.join(MEDIA_DIR, id, name);
}

export function kindOfExt(ext: string): "image" | "video" | "file" | null {
  if (IMAGE_EXT.includes(ext)) return "image";
  if (VIDEO_EXT.includes(ext)) return "video";
  if (FILE_EXT.includes(ext)) return "file";
  return null;
}

/** Validates file signature (magic bytes) so renamed/malicious files are rejected. */
function checkMagic(ext: string, b: Buffer): boolean {
  const hex = b.subarray(0, 12).toString("hex");
  const ascii = b.subarray(0, 12).toString("latin1");
  switch (ext) {
    case "jpg": case "jpeg": return hex.startsWith("ffd8ff");
    case "png": return hex.startsWith("89504e47");
    case "gif": return ascii.startsWith("GIF8");
    case "webp": return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP";
    case "avif": return ascii.slice(4, 8) === "ftyp";
    case "mp4": case "m4v": case "mov": return ascii.slice(4, 8) === "ftyp" || ascii.slice(4, 8) === "moov" || ascii.slice(4, 8) === "wide" || ascii.slice(4, 8) === "free";
    case "webm": case "mkv": return hex.startsWith("1a45dfa3");
    case "pdf": return ascii.startsWith("%PDF");
    case "docx": case "odt": case "epub": return hex.startsWith("504b0304");
    case "doc": return hex.startsWith("d0cf11e0");
    case "rtf": return ascii.startsWith("{\\rtf");
    case "woff": return ascii.startsWith("wOFF");
    case "woff2": return ascii.startsWith("wOF2");
    case "ttf": return hex.startsWith("00010000") || ascii.startsWith("OTTO") || ascii.startsWith("true");
    case "txt": case "md": return !b.subarray(0, 4096).includes(0);
    default: return false;
  }
}

function run(bin: string, args: string[]): Promise<{ code: number; out: string; err: string }> {
  return new Promise((resolve) => {
    const p = spawn(bin, args);
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d.toString().slice(-2000)));
    p.on("error", (e) => resolve({ code: -1, out, err: String(e) }));
    p.on("close", (code) => resolve({ code: code ?? -1, out, err }));
  });
}

let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(fn: () => Promise<T>) {
  const p = queue.then(fn, fn);
  queue = p.catch(() => {});
  return p;
}

export type UploadOpts = {
  scope: string;
  uploaderId: number;
  allowDownload?: boolean;
  require169?: boolean;
  allowedKinds?: ("image" | "video" | "file")[];
  title?: string;
  cropMode?: string;
  published?: boolean;
};

export async function saveUpload(file: File, opts: UploadOpts) {
  const name = file.name || "file";
  const ext = (name.split(".").pop() || "").toLowerCase();
  const kind = kindOfExt(ext);
  if (!kind) throw new ApiError(400, "نوع فایل مجاز نیست");
  if (opts.allowedKinds && !opts.allowedKinds.includes(kind)) throw new ApiError(400, "این نوع فایل در این بخش مجاز نیست");
  if (file.size > LIMITS[kind]) throw new ApiError(400, `حجم فایل بیش از حد مجاز است (حداکثر ${Math.round(LIMITS[kind] / 1048576)} مگابایت)`);
  if (file.size === 0) throw new ApiError(400, "فایل خالی است");
  const buf = Buffer.from(await file.arrayBuffer());
  if (!checkMagic(ext, buf)) throw new ApiError(400, "محتوای فایل با نوع آن مطابقت ندارد");

  const settings = await getSettings();
  const id = crypto.randomUUID();
  const dir = path.join(MEDIA_DIR, id);
  await fs.promises.mkdir(dir, { recursive: true });
  const row = {
    id,
    kind,
    scope: opts.scope,
    originalName: name.slice(0, 200),
    mime: MIME_BY_EXT[ext] || "application/octet-stream",
    ext,
    size: file.size,
    allowDownload: !!opts.allowDownload,
    uploaderId: opts.uploaderId,
    title: opts.title || null,
    cropMode: opts.cropMode || "center",
    published: opts.published ?? true,
  };

  try {
    if (kind === "image") {
      const original = path.join(dir, `original.${ext}`);
      let w = 0, h = 0;
      try {
        const meta = await sharp(buf).metadata();
        const rotated = (meta.orientation || 1) >= 5;
        w = (rotated ? meta.height : meta.width) || 0;
        h = (rotated ? meta.width : meta.height) || 0;
      } catch {
        throw new ApiError(400, "تصویر معتبر نیست");
      }
      if (opts.require169) {
        const ratio = w / h;
        if (Math.abs(ratio - 16 / 9) > 0.03) throw new ApiError(400, "کاور باید تصویر افقی با نسبت ۱۶:۹ باشد (مثلاً ۱۹۲۰×۱۰۸۰). تصویر به‌صورت خودکار برش داده نمی‌شود.");
      }
      await fs.promises.writeFile(original, buf);
      const compress = settings.compressImages === "1";
      const isLogo = opts.scope === "logo";
      const animated = ext === "gif";
      let processedSize = 0;
      let hasDisplay = false;
      if (animated) {
        await fs.promises.copyFile(original, path.join(dir, "display.gif"));
        processedSize = file.size;
        hasDisplay = true;
      } else {
        const maxEdge = isLogo ? 600 : compress ? 1920 : 3000;
        const q = compress ? 80 : 95;
        const info = await sharp(buf)
          .rotate()
          .resize({ width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true })
          .webp({ quality: q })
          .toFile(path.join(dir, "display.webp"));
        processedSize = info.size;
        hasDisplay = true;
        await sharp(buf)
          .rotate()
          .resize({ width: 520, height: 520, fit: "inside", withoutEnlargement: true })
          .webp({ quality: 72 })
          .toFile(path.join(dir, "thumb.webp"));
      }
      const [m] = await db
        .insert(media)
        .values({ ...row, width: w, height: h, status: "ready", compressed: compress && !animated, hasDisplay, hasThumb: !animated, processedSize })
        .returning();
      return m;
    }

    if (kind === "video") {
      const original = path.join(dir, `original.${ext}`);
      await fs.promises.writeFile(original, buf);
      const compress = settings.compressVideos === "1";
      const [m] = await db
        .insert(media)
        .values({ ...row, status: "processing", statusNote: "در صف پردازش", compressed: false })
        .returning();
      // Background processing (poster, metadata, compression) — does not block the upload response
      void enqueue(() => processVideo(id, original, dir, compress));
      return m;
    }

    await fs.promises.writeFile(path.join(dir, `original.${ext}`), buf);
    const [m] = await db.insert(media).values({ ...row, status: "ready" }).returning();
    return m;
  } catch (e) {
    await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
    throw e;
  }
}

async function processVideo(id: string, original: string, dir: string, compress: boolean) {
  try {
    await db.update(media).set({ statusNote: "تحلیل ویدئو و ساخت تصویر پیش‌نمایش" }).where(eq(media.id, id));
    const probe = await run(ffprobe.path, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", original]);
    let width: number | null = null, height: number | null = null, duration: number | null = null;
    try {
      const j = JSON.parse(probe.out);
      width = j.streams?.[0]?.width ?? null;
      height = j.streams?.[0]?.height ?? null;
      duration = j.format?.duration ? Math.round(Number(j.format.duration)) : null;
    } catch {}
    if (probe.code !== 0 || !width) throw new Error("ویدئو معتبر نیست");

    const posterOut = path.join(dir, "poster.jpg");
    const ffm = ffmpegPath as unknown as string;
    let ok = false;
    for (const ss of [duration && duration > 2 ? "1" : "0", "0"]) {
      const r = await run(ffm, ["-y", "-ss", ss, "-i", original, "-frames:v", "1", "-vf", "scale='min(1280,iw)':-2", "-q:v", "4", posterOut]);
      if (r.code === 0 && fs.existsSync(posterOut)) { ok = true; break; }
    }
    await db.update(media).set({ width, height, duration, hasPoster: ok }).where(eq(media.id, id));

    const ext = path.extname(original).slice(1);
    const browserSafe = ["mp4", "m4v", "webm"].includes(ext);
    if (compress) {
      await db.update(media).set({ statusNote: "در حال فشرده‌سازی و تبدیل به MP4 (H.264)" }).where(eq(media.id, id));
      const out = path.join(dir, "video.mp4");
      const r = await run(ffm, ["-y", "-i", original, "-vf", "scale='min(1280,iw)':-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", out]);
      if (r.code === 0 && fs.existsSync(out)) {
        const st = await fs.promises.stat(out);
        await db.update(media).set({ status: "ready", statusNote: "پردازش کامل شد", hasVideo: true, compressed: true, processedSize: st.size }).where(eq(media.id, id));
        return;
      }
      if (!browserSafe) throw new Error("تبدیل ویدئو ناموفق بود: " + r.err.slice(-200));
    }
    if (!browserSafe && !compress) {
      // Non web-safe format and compression disabled: still convert so it can be played in browsers
      const out = path.join(dir, "video.mp4");
      const r = await run(ffm, ["-y", "-i", original, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", out]);
      if (r.code !== 0) throw new Error("تبدیل فرمت ناموفق بود");
      const st = await fs.promises.stat(out);
      await db.update(media).set({ status: "ready", statusNote: "تبدیل فرمت انجام شد", hasVideo: true, processedSize: st.size }).where(eq(media.id, id));
      return;
    }
    await db.update(media).set({ status: "ready", statusNote: compress ? "فشرده‌سازی ممکن نبود؛ فایل اصلی استفاده شد" : "فشرده‌سازی غیرفعال؛ فایل اصلی استفاده شد" }).where(eq(media.id, id));
  } catch (e) {
    await db.update(media).set({ status: "failed", statusNote: e instanceof Error ? e.message.slice(0, 200) : "خطا در پردازش" }).where(eq(media.id, id));
  }
}

export async function deleteMediaFiles(id: string) {
  await fs.promises.rm(path.join(MEDIA_DIR, id), { recursive: true, force: true }).catch(() => {});
}

export async function deleteMedia(id: string) {
  await db.delete(media).where(eq(media.id, id));
  await deleteMediaFiles(id);
}

export function urls(m: { id: string; kind: string; hasDisplay: boolean; hasThumb: boolean; hasPoster: boolean; hasVideo: boolean }) {
  return {
    display: m.kind === "image" ? `/media/${m.id}/display` : null,
    thumb: m.kind === "image" ? (m.hasThumb ? `/media/${m.id}/thumb` : `/media/${m.id}/display`) : m.hasPoster ? `/media/${m.id}/poster` : null,
    video: m.kind === "video" ? `/media/${m.id}/video` : null,
    poster: m.hasPoster ? `/media/${m.id}/poster` : null,
  };
}
