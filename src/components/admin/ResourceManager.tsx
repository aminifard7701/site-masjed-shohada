/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Icon } from "../Icon";
import { SingleMedia, MediaList } from "./MediaFields";
import { PERMISSIONS } from "@/lib/perms";
import { formatDate, formatBytes, toFa, STATUS_LABEL } from "@/lib/format";

export type Option = { value: string | number; label: string };
export type FieldDef = {
  name: string;
  label: string;
  type: "text" | "textarea" | "number" | "checkbox" | "select" | "datetime" | "password" | "media" | "mediaList" | "perms";
  options?: Option[];
  required?: boolean;
  help?: string;
  rows?: number;
  ltr?: boolean;
  placeholder?: string;
  media?: { scope: string; accept: string; require169?: boolean; isFile?: boolean; thumbKey?: string };
  showIf?: (form: any) => boolean;
  loadFile?: boolean;
  half?: boolean;
  createOnly?: boolean;
};
export type ColumnDef = { key: string; label: string; type?: "thumb" | "badge" | "date" | "bool" | "text" | "size" | "datetime"; map?: Record<string, string>; hideSm?: boolean };
export type RowAction = { label: string; href?: string; icon?: string; danger?: boolean; run?: (row: any, reload: () => void, rows: any[]) => Promise<void> | void; show?: boolean };
export type Config = {
  resource: string;
  query?: string;
  title: string;
  singular: string;
  columns: ColumnDef[];
  fields: FieldDef[];
  defaults: Record<string, any>;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  loadOnEdit?: boolean;
  rowActions?: (row: any) => RowAction[];
  header?: (reload: () => void) => ReactNode;
  poll?: (rows: any[]) => boolean;
  hideAddButton?: boolean;
  intro?: string;
};

const toLocalInput = (iso: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const STATUS_STYLE: Record<string, string> = {
  published: "bg-emerald-500/15 text-emerald-600",
  active: "bg-red-500/15 text-red-600",
  ready: "bg-emerald-500/15 text-emerald-600",
  pending: "bg-amber-500/15 text-amber-600",
  processing: "bg-amber-500/15 text-amber-600",
  scheduled: "bg-sky-500/15 text-sky-600",
  draft: "bg-neutral-500/15 text-neutral-500",
  ended: "bg-neutral-500/15 text-neutral-500",
  failed: "bg-red-500/15 text-red-600",
};


function Cell({ col, row }: { col: ColumnDef; row: any }) {
  const v = row[col.key];
  switch (col.type) {
    case "thumb":
      return v ? <img src={v} alt="" className="h-12 w-16 rounded-lg bg-black object-cover" /> : <span className="flex h-12 w-16 items-center justify-center rounded-lg bg-surface2 text-muted"><Icon name="image" className="h-5 w-5" /></span>;
    case "badge":
      return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLE[v] || "bg-surface2"}`}>{col.map?.[v] || STATUS_LABEL[v] || v}</span>;
    case "date":
      return <span className="text-xs">{formatDate(v)}</span>;
    case "datetime":
      return <span className="text-xs">{v ? formatDate(v, true) : "—"}</span>;
    case "bool":
      return v ? <Icon name="check" className="h-4 w-4 text-emerald-500" /> : <span className="text-muted">—</span>;
    case "size":
      return <span className="text-xs">{formatBytes(v)}</span>;
    default:
      return <span dir="auto" className="line-clamp-2">{col.map ? col.map[v] ?? v : (v ?? "—")}</span>;
  }
}

export function ResourceManager({ cfg }: { cfg: Config }) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [editing, setEditing] = useState<{ id: number | string | null } | null>(null);
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState("");

  const reload = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/${cfg.resource}${cfg.query ? `?${cfg.query}` : ""}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setRows(j.items);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [cfg.resource, cfg.query]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    if (!rows || !cfg.poll?.(rows)) return;
    const t = setTimeout(reload, 5000);
    return () => clearTimeout(t);
  }, [rows, cfg, reload]);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 3500);
  };

  async function openForm(row?: any) {
    setFormErr("");
    if (!row) {
      setForm({ ...cfg.defaults });
      setEditing({ id: null });
      return;
    }
    let data = row;
    if (cfg.loadOnEdit) {
      const r = await fetch(`/api/admin/${cfg.resource}/${row.id}`);
      const j = await r.json();
      if (!r.ok) return flash(j.error || "خطا");
      data = j.item;
    }
    const f: any = { ...cfg.defaults, ...data };
    for (const fd of cfg.fields) {
      if (fd.type === "datetime") f[fd.name] = toLocalInput(f[fd.name]);
      if (fd.type === "media" && fd.media?.thumbKey) f[`__thumb_${fd.name}`] = data[fd.media.thumbKey] ?? row.thumb ?? null;
      if (fd.type === "password") f[fd.name] = "";
      if (f[fd.name] === null || f[fd.name] === undefined) f[fd.name] = fd.type === "checkbox" ? false : fd.type === "mediaList" ? [] : "";
    }
    setForm(f);
    setEditing({ id: row.id });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormErr("");
    const body: any = { ...form };
    for (const k of Object.keys(body)) if (k.startsWith("__")) delete body[k];
    for (const fd of cfg.fields) {
      if (fd.type === "datetime") body[fd.name] = form[fd.name] ? new Date(form[fd.name]).toISOString() : "";
      if (fd.type === "number") body[fd.name] = form[fd.name] === "" ? null : Number(form[fd.name]);
    }
    try {
      const isNew = editing?.id === null;
      const r = await fetch(`/api/admin/${cfg.resource}${isNew ? "" : `/${editing!.id}`}`, {
        method: isNew ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "خطا در ذخیره");
      setEditing(null);
      flash(isNew ? "با موفقیت ثبت شد" : "تغییرات ذخیره شد");
      reload();
    } catch (err) {
      setFormErr((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: any) {
    if (!confirm(`آیا از حذف «${row.title || row.name || row.username || row.id}» مطمئن هستید؟ این عمل قابل بازگشت نیست.`)) return;
    const r = await fetch(`/api/admin/${cfg.resource}/${row.id}`, { method: "DELETE" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return flash(j.error || "خطا در حذف");
    flash("حذف شد");
    reload();
  }

  const set = (name: string, v: any) => setForm((f: any) => ({ ...f, [name]: v }));

  function renderField(fd: FieldDef) {
    if (fd.showIf && !fd.showIf(form)) return null;
    if (fd.createOnly && editing?.id !== null) return null;
    const v = form[fd.name];
    const common = { id: `f-${fd.name}`, required: fd.required && fd.type !== "media" };
    let input: ReactNode;
    switch (fd.type) {
      case "textarea":
        input = (
          <>
            <textarea {...common} className="input" rows={fd.rows || 4} value={v ?? ""} dir={fd.ltr ? "ltr" : undefined} placeholder={fd.placeholder} onChange={(e) => set(fd.name, e.target.value)} />
            {fd.loadFile && (
              <label className="btn btn-ghost btn-sm mt-2 cursor-pointer">
                <Icon name="upload" className="h-4 w-4" /> بارگذاری متن از فایل (txt / md)
                <input type="file" accept=".txt,.md,text/plain" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) set(fd.name, await f.text()); e.target.value = ""; }} />
              </label>
            )}
          </>
        );
        break;
      case "select":
        input = (
          <select {...common} className="input" value={v ?? ""} onChange={(e) => set(fd.name, e.target.value)}>
            {fd.options?.map((o) => <option key={String(o.value)} value={o.value}>{o.label}</option>)}
          </select>
        );
        break;
      case "checkbox":
        input = (
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm">
            <input type="checkbox" checked={!!v} onChange={(e) => set(fd.name, e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" /> {fd.help || "فعال"}
          </label>
        );
        break;
      case "media":
        input = (
          <SingleMedia
            value={v || ""} thumb={form[`__thumb_${fd.name}`]} scope={fd.media!.scope} accept={fd.media!.accept} require169={fd.media!.require169} isFile={fd.media!.isFile} label={fd.label}
            onChange={(id, thumb) => setForm((f: any) => ({ ...f, [fd.name]: id, [`__thumb_${fd.name}`]: thumb }))}
          />
        );
        break;
      case "mediaList":
        input = <MediaList items={v || []} onChange={(items) => set(fd.name, items)} />;
        break;
      case "perms":
        input = (
          <div className="grid gap-2 sm:grid-cols-2">
            {PERMISSIONS.map((p) => (
              <label key={p.key} className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm">
                <input type="checkbox" checked={!!v?.[p.key]} onChange={(e) => set(fd.name, { ...(v || {}), [p.key]: e.target.checked })} className="h-4 w-4 accent-[var(--primary)]" /> {p.label}
              </label>
            ))}
          </div>
        );
        break;
      default:
        input = (
          <input {...common} className="input" type={fd.type === "datetime" ? "datetime-local" : fd.type === "number" ? "number" : fd.type} value={v ?? ""} dir={fd.ltr ? "ltr" : undefined} placeholder={fd.placeholder} autoComplete="off" onChange={(e) => set(fd.name, e.target.value)} />
        );
    }
    return (
      <div key={fd.name} className={fd.half ? "sm:col-span-1" : "sm:col-span-2"}>
        {fd.type !== "checkbox" && fd.type !== "media" && <label htmlFor={`f-${fd.name}`} className="mb-1 block text-sm font-bold">{fd.label}{fd.required && <span className="text-red-500"> *</span>}</label>}
        {fd.type === "checkbox" && <div className="mb-1 text-sm font-bold">{fd.label}</div>}
        {input}
        {fd.help && fd.type !== "checkbox" && <p className="mt-1 text-xs text-muted">{fd.help}</p>}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">{cfg.title}</h1>
          {cfg.intro && <p className="mt-1 text-sm text-muted">{cfg.intro}</p>}
        </div>
        {cfg.canCreate && !cfg.hideAddButton && (
          <button className="btn btn-primary" onClick={() => openForm()}><Icon name="plus" className="h-4 w-4" /> افزودن {cfg.singular}</button>
        )}
      </div>
      {cfg.header?.(reload)}
      {toast && <div className="fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-2xl bg-black px-5 py-3 text-sm text-white shadow-2xl" style={{ animation: "pageIn .3s" }} role="status">{toast}</div>}
      {error && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-600">{error}</p>}
      {rows === null && !error && <p className="p-8 text-center text-muted">در حال بارگذاری...</p>}
      {rows && rows.length === 0 && <p className="rounded-3xl border border-dashed border-border p-10 text-center text-muted">موردی ثبت نشده است.</p>}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto rounded-3xl border border-border bg-surface">
          <table className="w-full min-w-[640px] text-right text-sm">
            <thead className="bg-surface2 text-xs text-muted">
              <tr>
                {cfg.columns.map((c) => <th key={c.key} className={`px-3 py-3 font-bold ${c.hideSm ? "max-md:hidden" : ""}`}>{c.label}</th>)}
                <th className="px-3 py-3 font-bold">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const actions = cfg.rowActions?.(row).filter((a) => a.show !== false) || [];
                return (
                  <tr key={row.id} className="border-t border-border transition hover:bg-surface2/50">
                    {cfg.columns.map((c) => <td key={c.key} className={`px-3 py-2.5 ${c.hideSm ? "max-md:hidden" : ""}`}><Cell col={c} row={row} /></td>)}
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {cfg.canEdit && <button className="btn btn-ghost btn-sm" onClick={() => openForm(row)}><Icon name="edit" className="h-4 w-4" /> ویرایش</button>}
                        {actions.map((a, i) =>
                          a.href ? (
                            <a key={i} href={a.href} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">{a.icon && <Icon name={a.icon} className="h-4 w-4" />} {a.label}</a>
                          ) : (
                            <button key={i} className={`btn btn-sm ${a.danger ? "btn-ghost text-red-500" : "btn-ghost"}`} onClick={async () => { try { await a.run?.(row, reload, rows); } catch (e) { flash((e as Error).message); } }}>{a.icon && <Icon name={a.icon} className="h-4 w-4" />} {a.label}</button>
                          )
                        )}
                        {cfg.canDelete && <button className="btn btn-ghost btn-sm text-red-500" onClick={() => remove(row)} aria-label="حذف"><Icon name="trash" className="h-4 w-4" /></button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {rows && rows.length > 0 && <p className="mt-2 text-xs text-muted">{toFa(rows.length)} مورد</p>}

      {editing && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-sm sm:p-8" onClick={() => !saving && setEditing(null)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl rounded-3xl border border-border bg-bg p-5 shadow-2xl sm:p-7" style={{ animation: "pageIn .3s" }}>
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-extrabold">{editing.id === null ? `افزودن ${cfg.singular}` : `ویرایش ${cfg.singular}`}</h2>
              <button type="button" onClick={() => setEditing(null)} className="rounded-full p-2 hover:bg-surface" aria-label="بستن"><Icon name="close" /></button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">{cfg.fields.map(renderField)}</div>
            {formErr && <p className="mt-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-600" role="alert">{formErr}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)} disabled={saving}>انصراف</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "در حال ذخیره..." : "ذخیره"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
