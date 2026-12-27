
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SingleMedia } from "./MediaFields";
import { Icon } from "../Icon";
import { formatBytes } from "@/lib/format";
import { FontSettings } from "./FontSettings";

function Msg({ ok, text }: { ok: boolean; text: string }) {
  if (!text) return null;
  return <p role={ok ? "status" : "alert"} className={`rounded-xl p-2.5 text-sm ${ok ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600"}`}>{text}</p>;
}

async function post(url: string, body: unknown, method = "POST") {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "خطا");
  return j;
}

export function ProfileForm() {
  const router = useRouter();
  const [f, setF] = useState({ firstName: "", lastName: "", birthDate: "", phone: "", nationalId: "" });
  const [msg, setMsg] = useState({ ok: false, text: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await post("/api/auth/profile", f);
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
      setBusy(false);
    }
  }
  const fld = (k: keyof typeof f, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="mb-1 block text-sm font-bold" htmlFor={k}>{label}</label>
      <input id={k} className="input" required value={f[k]} onChange={(e) => set(k, e.target.value)} {...extra} />
    </div>
  );
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {fld("firstName", "نام")}
        {fld("lastName", "نام خانوادگی")}
        {fld("birthDate", "تاریخ تولد", { placeholder: "مثلاً ۱۳۷۰/۰۱/۱۵" })}
        {fld("phone", "شماره تماس", { dir: "ltr", inputMode: "tel", placeholder: "09xxxxxxxxx" })}
      </div>
      {fld("nationalId", "کد ملی", { dir: "ltr", inputMode: "numeric", maxLength: 10 })}
      <p className="text-xs text-muted">این اطلاعات محرمانه است، به‌صورت رمزنگاری‌شده ذخیره می‌شود و فقط مدیر اصلی به آن دسترسی دارد.</p>
      <Msg {...msg} />
      <button className="btn btn-primary w-full py-3" disabled={busy}>{busy ? "در حال ثبت..." : "ثبت مشخصات و فعال‌سازی حساب"}</button>
    </form>
  );
}

export function PasswordForm() {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [rep, setRep] = useState("");
  const [msg, setMsg] = useState({ ok: false, text: "" });
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== rep) return setMsg({ ok: false, text: "تکرار رمز جدید مطابقت ندارد" });
    try {
      await post("/api/auth/password", { current: cur, next });
      setMsg({ ok: true, text: "رمز عبور با موفقیت تغییر کرد" });
      setCur(""); setNext(""); setRep("");
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
  }
  return (
    <form onSubmit={submit} className="max-w-md space-y-4">
      <div><label className="mb-1 block text-sm font-bold">رمز فعلی</label><input className="input" dir="ltr" type="password" autoComplete="current-password" required value={cur} onChange={(e) => setCur(e.target.value)} /></div>
      <div><label className="mb-1 block text-sm font-bold">رمز جدید (حداقل ۸ نویسه)</label><input className="input" dir="ltr" type="password" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} /></div>
      <div><label className="mb-1 block text-sm font-bold">تکرار رمز جدید</label><input className="input" dir="ltr" type="password" autoComplete="new-password" required value={rep} onChange={(e) => setRep(e.target.value)} /></div>
      <Msg {...msg} />
      <button className="btn btn-primary">تغییر رمز عبور</button>
    </form>
  );
}

type S = Record<string, string>;

export function SettingsForm() {
  const [s, setS] = useState<S | null>(null);
  const [msg, setMsg] = useState({ ok: false, text: "" });
  const [backups, setBackups] = useState<{ name: string; size: number }[]>([]);
  const [busy, setBusy] = useState(false);

  const loadBackups = () => fetch("/api/admin/backup").then((r) => r.json()).then((j) => setBackups(j.items || [])).catch(() => {});

  useEffect(() => {
    fetch("/api/admin/settings").then((r) => r.json()).then((j) => setS(j.settings));
    loadBackups();
  }, []);

  if (!s) return <p className="text-muted">در حال بارگذاری...</p>;

  const set = (k: string, v: string) => setS((p) => ({ ...(p as S), [k]: v }));

  async function save(extra?: S) {
    setBusy(true);
    try {
      const j = await post("/api/admin/settings", { ...s, ...extra }, "PUT");
      setS(j.settings);
      setMsg({ ok: true, text: "تنظیمات ذخیره شد" });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  }

  async function backup() {
    setBusy(true);
    try {
      await post("/api/admin/backup", {});
      setMsg({ ok: true, text: "نسخه پشتیبان ساخته شد" });
      loadBackups();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  }

  const text = (k: string, label: string, dir?: "ltr") => (
    <div><label className="mb-1 block text-sm font-bold">{label}</label><input className="input" dir={dir} value={s[k] || ""} onChange={(e) => set(k, e.target.value)} /></div>
  );

  return (
    <div className="space-y-6">

      <FontSettings />

      <section className="rounded-3xl border border-border bg-surface p-5">
        <h2 className="mb-4 font-extrabold">هویت سایت</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("siteName", "نام سایت")}
          {text("siteTagline", "توضیح کوتاه سایت")}
          {text("contactPhone", "تلفن تماس", "ltr")}
          {text("contactAddress", "نشانی")}
          {text("footerText", "متن پابرگ")}
        </div>
        <div className="mt-5">
          <SingleMedia
            value={s.logoMediaId || ""}
            thumb={s.logoMediaId ? `/media/${s.logoMediaId}/display` : null}
            scope="logo"
            accept=".png,.jpg,.jpeg,.webp,.avif"
            label="لوگوی سایت (اندازه به‌صورت خودکار تنظیم می‌شود)"
            onChange={(id) => { set("logoMediaId", id); save({ logoMediaId: id }); }}
          />
          <p className="mt-1 text-xs text-muted">بدون لوگوی بارگذاری‌شده، لوگوی پیش‌فرض (گنبد و خط‌نوشته «شهداء بندر ماهشهر») نمایش داده می‌شود. نسبت تصویر لوگو حفظ می‌شود و در سربرگ، پابرگ و آخرین صفحه PDF استفاده می‌شود.</p>
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-surface p-5">
        <h2 className="mb-4 font-extrabold">فشرده‌سازی خودکار رسانه</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 rounded-xl border border-border p-3 text-sm"><input type="checkbox" className="accent-[var(--primary)]" checked={s.compressImages === "1"} onChange={(e) => set("compressImages", e.target.checked ? "1" : "0")} /> فشرده‌سازی تصاویر هنگام بارگذاری (WebP ۱۹۲۰px)</label>
          <label className="flex items-center gap-2 rounded-xl border border-border p-3 text-sm"><input type="checkbox" className="accent-[var(--primary)]" checked={s.compressVideos === "1"} onChange={(e) => set("compressVideos", e.target.checked ? "1" : "0")} /> فشرده‌سازی و تبدیل ویدئو به MP4/H.264 (پس‌زمینه)</label>
        </div>
        <p className="mt-2 text-xs text-muted">فایل اصلی در هر حالت نگهداری می‌شود و برای PDF و چاپ از نسخه اصلی استفاده می‌شود.</p>
      </section>

      <Msg {...msg} />
      <button className="btn btn-primary" disabled={busy} onClick={() => save()}>ذخیره تنظیمات</button>

      <section className="rounded-3xl border border-border bg-surface p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-extrabold">پشتیبان‌گیری از پایگاه داده</h2>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={backup}><Icon name="disk" className="h-4 w-4" /> ساخت نسخه پشتیبان</button>
        </div>
        {backups.length === 0 ? <p className="text-sm text-muted">هنوز نسخه پشتیبانی ساخته نشده است.</p> : (
          <ul className="divide-y divide-border text-sm">
            {backups.map((b) => (
              <li key={b.name} className="flex items-center justify-between py-2"><span dir="ltr">{b.name}</span><span className="flex items-center gap-3"><span className="text-xs text-muted">{formatBytes(b.size)}</span><a className="btn btn-ghost btn-sm" href={`/api/admin/backup?file=${b.name}`}><Icon name="download" className="h-4 w-4" /> دانلود</a></span></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
