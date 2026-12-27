const faDigits = "۰۱۲۳۴۵۶۷۸۹";

export function toFa(n: number | string): string {
  return String(n).replace(/\d/g, (d) => faDigits[Number(d)]);
}

export function formatDate(d: Date | string | null | undefined, withTime = false): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  if (isNaN(date.getTime())) return "";
  const opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" };
  if (withTime) {
    opts.hour = "2-digit";
    opts.minute = "2-digit";
  }
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", { ...opts, timeZone: "Asia/Tehran" }).format(date);
}

export function formatBytes(n: number | null | undefined): string {
  let v = Number(n || 0);
  const units = ["بایت", "کیلوبایت", "مگابایت", "گیگابایت", "ترابایت"];
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${toFa(v.toFixed(i ? 1 : 0))} ${units[i]}`;
}

export const ARTICLE_TYPES: Record<string, string> = {
  text: "متن",
  article: "مقاله",
  narration: "روایت",
  story: "داستان",
  book: "کتاب PDF",
  file: "فایل",
};

export const LIVE_STATUS: Record<string, string> = {
  active: "فعال",
  ended: "پایان‌یافته",
  scheduled: "زمان‌بندی‌شده",
};

export const CROP_MODES: Record<string, string> = {
  center: "وسط تصویر",
  top: "بالای تصویر",
  bottom: "پایین تصویر",
  left: "چپ تصویر",
  right: "راست تصویر",
  contain: "بدون برش (نمایش کامل)",
};

export function cropStyle(mode: string | null | undefined): { objectFit: "cover" | "contain"; objectPosition: string } {
  if (mode === "contain") return { objectFit: "contain", objectPosition: "center" };
  return { objectFit: "cover", objectPosition: mode && mode !== "center" ? mode : "center" };
}

export const STATUS_LABEL: Record<string, string> = {
  published: "منتشرشده", draft: "پیش‌نویس", pending: "در انتظار تأیید", active: "فعال", ended: "پایان‌یافته", scheduled: "زمان‌بندی‌شده",
  ready: "آماده", processing: "در حال پردازش", failed: "ناموفق",
};
