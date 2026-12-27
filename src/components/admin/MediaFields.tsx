"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";

export type Uploaded = { id: string; kind: string; name: string; status: string; statusNote?: string | null; thumb: string | null };

export function uploadFile(file: File, fields: Record<string, string>, onProgress?: (p: number) => void): Promise<Uploaded> {
  return new Promise((resolve, reject) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    fd.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/upload");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      try {
        const j = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(j.item);
        else reject(new Error(j.error || "خطا در بارگذاری"));
      } catch {
        reject(new Error(xhr.status === 413 ? "حجم فایل بیش از حد مجاز است" : "خطا در بارگذاری"));
      }
    };
    xhr.onerror = () => reject(new Error("خطای شبکه در بارگذاری"));
    xhr.send(fd);
  });
}

export function SingleMedia({
  value, thumb, onChange, scope, accept, require169, label, isFile,
}: {
  value: string; thumb?: string | null; onChange: (id: string, thumb: string | null, name?: string) => void;
  scope: string; accept: string; require169?: boolean; label: string; isFile?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [err, setErr] = useState("");
  const [name, setName] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function pick(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    setErr("");
    setPct(0);
    try {
      const m = await uploadFile(f, { scope, require169: require169 ? "1" : "0" }, setPct);
      setName(m.name);
      onChange(m.id, m.thumb, m.name);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="rounded-2xl border border-dashed border-border bg-surface2/50 p-3">
      <div className="flex flex-wrap items-center gap-3">
        {!isFile && (
          <div className={`flex items-center justify-center overflow-hidden rounded-xl bg-black/80 ${require169 ? "aspect-video w-40" : "h-24 w-36"}`}>
            {thumb ? <img src={thumb} alt="" className="h-full w-full object-contain" /> : <Icon name="image" className="h-8 w-8 text-white/50" />}
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="text-sm font-bold">{label}</div>
          {isFile && value && <div className="truncate text-xs text-primary" dir="auto">فایل بارگذاری شد{name ? `: ${name}` : ""}</div>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => input.current?.click()}>
              <Icon name="upload" className="h-4 w-4" /> {value ? "تغییر فایل" : "انتخاب فایل"}
            </button>
            {value && !busy && <button type="button" className="btn btn-sm text-red-500" onClick={() => onChange("", null)}>حذف</button>}
          </div>
          {busy && (
            <div className="h-2 overflow-hidden rounded-full bg-border">
              <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
            </div>
          )}
          {err && <p className="text-xs text-red-500">{err}</p>}
          {require169 && <p className="text-xs text-muted">فقط تصویر افقی دقیقاً با نسبت ۱۶:۹ (مثل ۱۹۲۰×۱۰۸۰) پذیرفته می‌شود؛ سیستم کاور را خودکار نمی‌سازد.</p>}
        </div>
      </div>
      <input ref={input} type="file" accept={accept} hidden onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}

export type ReportItem = { mediaId: string; caption: string; kind: string; thumb: string | null; status: string; name: string; note?: string | null };

export function MediaList({ items, onChange }: { items: ReportItem[]; onChange: (v: ReportItem[]) => void }) {
  const [busy, setBusy] = useState<string>("");
  const [pct, setPct] = useState(0);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const ref = useRef(items);
  ref.current = items;

  // poll processing videos
  useEffect(() => {
    if (!items.some((i) => i.kind === "video" && i.status === "processing")) return;
    const t = setInterval(async () => {
      const next = await Promise.all(
        ref.current.map(async (i) => {
          if (i.kind !== "video" || i.status !== "processing") return i;
          try {
            const r = await fetch(`/api/admin/media/${i.mediaId}`);
            const j = (await r.json()).item;
            return { ...i, status: j.status, note: j.statusNote, thumb: j.thumb || i.thumb };
          } catch {
            return i;
          }
        })
      );
      onChange(next);
    }, 4000);
    return () => clearInterval(t);
  }, [items, onChange]);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setErr("");
    const added: ReportItem[] = [];
    for (const f of Array.from(files)) {
      setBusy(f.name);
      setPct(0);
      try {
        const m = await uploadFile(f, { scope: "report" }, setPct);
        added.push({ mediaId: m.id, caption: "", kind: m.kind, thumb: m.thumb, status: m.status, name: m.name, note: m.statusNote });
        onChange([...ref.current, ...added]);
      } catch (e) {
        setErr(`${f.name}: ${(e as Error).message}`);
      }
    }
    setBusy("");
    if (input.current) input.current.value = "";
  }

  const move = (i: number, d: number) => {
    const a = [...items];
    const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    onChange(a);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-dashed border-border bg-surface2/50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => input.current?.click()}>
          <Icon name="upload" className="h-4 w-4" /> افزودن تصویر / ویدئو
        </button>
        <span className="text-xs text-muted">هر نسبت و اندازه‌ای مجاز است؛ تصاویر و ویدئوها خودکار بهینه می‌شوند و فایل اصلی حفظ می‌شود.</span>
      </div>
      {busy && (
        <div>
          <div className="mb-1 truncate text-xs" dir="auto">در حال بارگذاری: {busy}</div>
          <div className="h-2 overflow-hidden rounded-full bg-border"><div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} /></div>
        </div>
      )}
      {err && <p className="text-xs text-red-500">{err}</p>}
      <ul className="space-y-2">
        {items.map((it, i) => (
          <li key={it.mediaId} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-2">
            <div className="relative flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black">
              {it.thumb ? <img src={it.thumb} alt="" className="h-full w-full object-cover" /> : <Icon name={it.kind === "video" ? "video" : "image"} className="h-6 w-6 text-white/60" />}
              {it.kind === "video" && <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[0.6rem] text-white">ویدئو</span>}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <input className="input !py-1.5 text-xs" placeholder="عنوان / توضیح کوتاه (اختیاری)" value={it.caption} onChange={(e) => onChange(items.map((x, k) => (k === i ? { ...x, caption: e.target.value } : x)))} />
              <div className="truncate text-[0.7rem] text-muted" dir="auto">
                {it.name}
                {it.kind === "video" && (
                  <span className={`mr-2 ${it.status === "ready" ? "text-primary" : it.status === "failed" ? "text-red-500" : "text-amber-600"}`}>
                    {it.status === "ready" ? "● آماده" : it.status === "failed" ? "● ناموفق" : `● در حال پردازش${it.note ? ` (${it.note})` : ""}`}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" className="btn btn-ghost btn-sm !px-2" onClick={() => move(i, -1)} aria-label="بالا"><Icon name="arrowUp" className="h-4 w-4" /></button>
              <button type="button" className="btn btn-ghost btn-sm !px-2" onClick={() => move(i, 1)} aria-label="پایین"><Icon name="arrowDown" className="h-4 w-4" /></button>
              <button type="button" className="btn btn-ghost btn-sm !px-2 text-red-500" onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label="حذف"><Icon name="trash" className="h-4 w-4" /></button>
            </div>
          </li>
        ))}
      </ul>
      <input ref={input} type="file" multiple hidden accept=".jpg,.jpeg,.png,.webp,.gif,.avif,.mp4,.mov,.webm,.mkv,.m4v" onChange={(e) => addFiles(e.target.files)} />
    </div>
  );
}

export function UploadBar({ scope, accept, label, onDone }: { scope: string; accept: string; label: string; onDone: () => void }) {
  const [busy, setBusy] = useState("");
  const [pct, setPct] = useState(0);
  const [err, setErr] = useState("");
  const [dl, setDl] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  async function go(files: FileList | null) {
    if (!files?.length) return;
    setErr("");
    for (const f of Array.from(files)) {
      setBusy(f.name);
      setPct(0);
      try {
        await uploadFile(f, { scope, allowDownload: dl ? "1" : "0", title: f.name.replace(/\.[^.]+$/, "") }, setPct);
        onDone();
      } catch (e) {
        setErr(`${f.name}: ${(e as Error).message}`);
      }
    }
    setBusy("");
    if (input.current) input.current.value = "";
  }
  return (
    <div className="mb-4 rounded-3xl border border-dashed border-primary/50 bg-primary/5 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-primary" disabled={!!busy} onClick={() => input.current?.click()}><Icon name="upload" className="h-4 w-4" /> {label}</button>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={dl} onChange={(e) => setDl(e.target.checked)} /> مجاز بودن دانلود</label>
        <span className="text-xs text-muted">فشرده‌سازی خودکار طبق تنظیمات سایت انجام می‌شود.</span>
      </div>
      {busy && (
        <div className="mt-3">
          <div className="mb-1 truncate text-xs" dir="auto">{busy}</div>
          <div className="h-2 overflow-hidden rounded-full bg-border"><div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} /></div>
        </div>
      )}
      {err && <p className="mt-2 text-xs text-red-500">{err}</p>}
      <input ref={input} type="file" multiple hidden accept={accept} onChange={(e) => go(e.target.files)} />
    </div>
  );
}
