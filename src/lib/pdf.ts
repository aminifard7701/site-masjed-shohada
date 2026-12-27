import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import sharp from "sharp";
import { db } from "@/db";
import { reports, reportItems, media, users } from "@/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { getSettings } from "./settings";
import { mediaPath } from "./media";
import { formatDate, toFa } from "./format";

const FONT_DIR = path.join(process.cwd(), "fonts");
const GOLD = "#b3862a";
const GREEN = "#0d6e4f";

/** Prepares Persian text for pdfkit: Persian digits, mirrored brackets, Latin runs pre-reversed (fontkit reverses whole RTL runs). */
function fa(text: string): string {
  let t = toFa(text);
  if (!/[\u0600-\u06FF]/.test(t)) return t;
  t = t.replace(/[()[\]«»<>]/g, (c) => ({ "(": ")", ")": "(", "[": "]", "]": "[", "«": "»", "»": "«", "<": ">", ">": "<" })[c]!);
  return t.replace(/[A-Za-z\u06F0-\u06F9][A-Za-z0-9\u06F0-\u06F9]*(?:[ .\-_:/][A-Za-z0-9\u06F0-\u06F9]+)*/g, (m) => [...m].reverse().join(""));
}

async function readImage(id: string, preferOriginal: boolean, ext: string) {
  const candidates = preferOriginal ? [`original.${ext}`, "display.webp", "display.gif", "poster.jpg"] : ["poster.jpg", "display.webp"];
  for (const c of candidates) {
    const p = mediaPath(id, c);
    if (fs.existsSync(p)) {
      try {
        // original kept for print quality (max 2400px edge), aspect ratio never altered
        const { data, info } = await sharp(p)
          .rotate()
          .flatten({ background: "#ffffff" })
          .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 88 })
          .toBuffer({ resolveWithObject: true });
        return { data, w: info.width, h: info.height };
      } catch {}
    }
  }
  return null;
}

export async function buildReportPdf(reportId: number, opts: { admin: boolean }): Promise<Buffer | null> {
  const conds = [eq(reports.id, reportId)];
  if (!opts.admin) conds.push(eq(reports.status, "published"));
  const [r] = await db.select().from(reports).where(and(...conds)).limit(1);
  if (!r) return null;
  const items = await db
    .select({ it: reportItems, m: media })
    .from(reportItems)
    .innerJoin(media, eq(media.id, reportItems.mediaId))
    .where(eq(reportItems.reportId, reportId))
    .orderBy(asc(reportItems.sortOrder), asc(reportItems.id));
  const s = await getSettings();

  let publisher = "";
  if (opts.admin && r.publisherId) {
    const [u] = await db.select().from(users).where(eq(users.id, r.publisherId)).limit(1);
    if (u) publisher = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username;
  }

  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 60, bottom: 70, left: 50, right: 50 },
    bufferPages: true,
    info: { Title: r.title, Author: s.siteName, Producer: s.siteName, Creator: s.siteName },
  });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));
  doc.registerFont("fa", path.join(FONT_DIR, "Vazirmatn-Regular.ttf"));
  doc.registerFont("fa-bold", path.join(FONT_DIR, "Vazirmatn-Bold.ttf"));

  const W = doc.page.width;
  const L = 50;
  const CW = W - 100;
  const bottomLimit = () => doc.page.height - 75;
  const rtl = (txt: string, x = L, y?: number, opt: PDFKit.Mixins.TextOptions = {}) =>
    doc.text(fa(txt), x, y ?? doc.y, { width: CW, align: "right", features: ["rtla"], ...opt });

  // ---- Header band ----
  doc.rect(0, 0, W, 92).fill("#0b0d0c");
  doc.rect(0, 92, W, 4).fill(GOLD);
  doc.fillColor("#ffffff").font("fa-bold").fontSize(18);
  rtl(s.siteName, L, 28, { lineBreak: false });
  doc.fillColor("#e0b657").font("fa").fontSize(10);
  rtl("گزارش تصویری", L, 56, { lineBreak: false });
  doc.y = 120;

  // ---- Title / meta / description ----
  doc.fillColor("#14201a").font("fa-bold").fontSize(22);
  rtl(r.title, L, 120, { lineGap: 6 });
  doc.moveDown(0.5);
  doc.fillColor(GREEN).font("fa").fontSize(11);
  rtl(`تاریخ انتشار: ${formatDate(r.createdAt)}`);
  if (opts.admin) {
    doc.moveDown(0.3);
    doc.fillColor("#b3262b").font("fa-bold").fontSize(10);
    rtl(`نسخه مدیریتی (محرمانه) — منتشرکننده: ${publisher || "نامشخص"}`);
  }
  doc.moveDown(0.8);
  if (r.description) {
    doc.fillColor("#2b3a33").font("fa").fontSize(12.5);
    rtl(r.description, L, doc.y, { lineGap: 7, paragraphGap: 6 });
    doc.moveDown(1);
  }
  doc.moveTo(L, doc.y).lineTo(W - L, doc.y).lineWidth(0.8).strokeColor(GOLD).stroke();
  doc.moveDown(1);

  // ---- Media ----
  let imgNo = 0;
  for (const { it, m } of items) {
    const isVideo = m.kind === "video";
    const img = await readImage(m.id, !isVideo, m.ext);
    const caption = it.caption || "";
    if (!img) {
      if (isVideo) {
        if (doc.y + 60 > bottomLimit()) doc.addPage();
        doc.fillColor("#2b3a33").font("fa").fontSize(11);
        rtl(`ویدئو: ${caption || m.title || m.originalName}`);
        doc.moveDown(0.8);
      }
      continue;
    }
    let w = CW;
    let h = (w * img.h) / img.w;
    const maxH = bottomLimit() - 60 - 70;
    if (h > maxH) {
      h = maxH;
      w = (h * img.w) / img.h;
    }
    const need = h + (caption || isVideo ? 34 : 14);
    if (doc.y + need > bottomLimit()) doc.addPage();
    if (doc.y > bottomLimit() - need) doc.y = 60;
    const y = doc.y;
    const x = L + (CW - w) / 2;
    doc.image(img.data, x, y, { width: w, height: h });
    doc.roundedRect(x, y, w, h, 2).lineWidth(0.6).strokeColor("#d9d2bd").stroke();
    if (isVideo) {
      // play badge over the video preview; the video file itself is NOT embedded
      const cx = x + w / 2;
      const cy = y + h / 2;
      doc.save().fillOpacity(0.7).circle(cx, cy, 26).fill("#000000").restore();
      doc.save().fillColor("#ffffff").moveTo(cx - 8, cy - 13).lineTo(cx + 14, cy).lineTo(cx - 8, cy + 13).fill().restore();
    } else {
      imgNo++;
    }
    doc.y = y + h + 6;
    doc.fillColor("#55635a").font("fa").fontSize(10);
    const label = isVideo ? `ویدئو: ${caption || m.title || m.originalName}` : caption ? `${imgNo}. ${caption}` : "";
    if (label) rtl(label);
    doc.y += 16;
  }

  // ---- Last page: logo ----
  doc.addPage();
  const cx = W / 2;
  const boxW = 210;
  const boxH = 290;
  const bx = cx - boxW / 2;
  const by = 190;
  doc.roundedRect(bx, by, boxW, boxH, 22).fill("#000000");
  let drewCustom = false;
  if (s.logoMediaId) {
    try {
      const p = mediaPath(s.logoMediaId, "display.webp");
      const png = await sharp(p).png().toBuffer();
      doc.image(png, bx + 14, by + 14, { fit: [boxW - 28, boxH - 28], align: "center", valign: "center" });
      drewCustom = true;
    } catch {}
  }
  if (!drewCustom) {
    doc.save();
    doc.translate(bx + 5, by + 5).scale((boxH - 10) / 280);
    doc.path("M26 258V132C26 84 66 60 100 40c34 20 74 44 74 92v126z").lineWidth(7).lineJoin("round").strokeColor("#ffffff").stroke();
    doc.path("M100 8c3 9 11 10 11 19 0 5-4 8-8 7 3 3 1 7-3 7s-6-4-3-7c-4 1-8-2-8-7 0-9 8-10 11-19z").fill("#ffffff");
    doc.fillColor("#ffffff").font("fa-bold");
    doc.fontSize(19).text(fa("ماهشهر"), 0, 72, { width: 200, align: "center", features: ["rtla"] });
    doc.fontSize(19).text(fa("بندر"), 0, 98, { width: 200, align: "center", features: ["rtla"] });
    doc.fontSize(50).text(fa("شهداء"), 0, 150, { width: 200, align: "center", features: ["rtla"] });
    doc.restore();
  }
  doc.fillColor("#14201a").font("fa-bold").fontSize(20);
  doc.text(fa(s.siteName), L, by + boxH + 30, { width: CW, align: "center", features: ["rtla"] });
  doc.fillColor("#55635a").font("fa").fontSize(11);
  doc.text(fa(s.siteTagline), L, doc.y + 8, { width: CW, align: "center", features: ["rtla"] });
  doc.fillColor(GREEN).fontSize(10.5);
  doc.text(fa(`تاریخ تولید این فایل: ${formatDate(new Date(), true)}`), L, doc.y + 18, { width: CW, align: "center", features: ["rtla"] });

  // ---- Footer: site name + page number on every page ----
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    const prevBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const fy = doc.page.height - 48;
    doc.moveTo(L, fy - 8).lineTo(W - L, fy - 8).lineWidth(0.5).strokeColor("#d9d2bd").stroke();
    doc.fillColor("#55635a").font("fa").fontSize(9);
    doc.text(fa(s.siteName), L, fy, { width: CW, align: "right", features: ["rtla"], lineBreak: false });
    doc.text(fa(`صفحه ${toFa(i + 1)} از ${toFa(range.count)}`), L, fy, { width: CW, align: "left", features: ["rtla"], lineBreak: false });
    doc.page.margins.bottom = prevBottom;
  }

  doc.end();
  return done;
}
