/* eslint-disable @typescript-eslint/no-explicit-any */
import { db } from "@/db";
import { posters, reports, reportItems, articles, lives, categories, menuItems, users, media, sessions } from "@/db/schema";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { ApiError } from "./api";
import { can, ARTICLE_TYPE_PERM, type SessionUser } from "./perms";
import { hashPassword, encrypt, decrypt } from "./secrets";
import { logActivity } from "./auth";
import { deleteMedia } from "./media";
import { notifyLive } from "./push";
import { ARTICLE_TYPES } from "./format";

type Row = Record<string, unknown>;
export type Resource = {
  list: (u: SessionUser, q: URLSearchParams) => Promise<Row[]>;
  get?: (u: SessionUser, id: number | string) => Promise<Row | null>;
  create: (u: SessionUser, b: any) => Promise<Row>;
  update: (u: SessionUser, id: number | string, b: any) => Promise<Row>;
  remove: (u: SessionUser, id: number | string) => Promise<void>;
  /** super-only resource */
  superOnly?: boolean;
};

const str = (v: unknown, max = 5000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const optStr = (v: unknown, max = 5000) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const int = (v: unknown) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Math.trunc(Number(v)));
const bool = (v: unknown) => v === true || v === "true" || v === 1 || v === "1";
const need = (v: string, msg: string) => {
  if (!v) throw new ApiError(400, msg);
  return v;
};
const safeLink = (v: string) => {
  if (!v) return "";
  if (!/^(\/(?!\/)|https?:\/\/)/i.test(v)) throw new ApiError(400, "لینک باید با / یا http(s):// شروع شود");
  return v;
};

function guard(u: SessionUser, ownerId: number | null, action: "edit" | "delete") {
  if (u.role === "super") return;
  if (!can(u, action)) throw new ApiError(403, action === "edit" ? "مجوز ویرایش ندارید" : "مجوز حذف ندارید");
  if (ownerId !== u.id) throw new ApiError(403, "فقط محتوای خودتان را می‌توانید مدیریت کنید");
}

function resolveStatus(u: SessionUser, requested: unknown, current?: string): string {
  const r = ["published", "draft", "pending"].includes(String(requested)) ? String(requested) : current || "published";
  if (u.role === "super") return r === "pending" ? "pending" : r;
  if (r === "draft") return "draft";
  return can(u, "publish") ? "published" : "pending";
}

async function ownMedia(u: SessionUser, ids: string[]) {
  if (!ids.length) return;
  const rows = await db.select().from(media).where(inArray(media.id, ids));
  if (rows.length !== new Set(ids).size) throw new ApiError(400, "فایل رسانه‌ای نامعتبر است");
  if (u.role !== "super" && rows.some((m) => m.uploaderId !== u.id)) throw new ApiError(403, "فقط فایل‌های بارگذاری‌شده توسط خودتان قابل استفاده است");
}

const userName = (u: { firstName: string | null; lastName: string | null; username: string }) => [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username;

async function publisherMap(): Promise<Map<number, string>> {
  const rows = await db.select().from(users);
  return new Map(rows.map((r) => [r.id, userName(r)]));
}

/* ---------------- posters ---------------- */
const postersRes: Resource = {
  async list(u) {
    const rows = await db.select({ p: posters, m: media }).from(posters).leftJoin(media, eq(media.id, posters.mediaId)).orderBy(desc(posters.createdAt));
    const pm = u.role === "super" ? await publisherMap() : null;
    return rows
      .filter(({ p }) => u.role === "super" || p.authorId === u.id)
      .map(({ p, m }) => ({ id: p.id, title: p.title, mediaId: p.mediaId, link: p.link, active: p.active, status: p.status, createdAt: p.createdAt, thumb: m ? `/media/${m.id}/thumb` : null, author: pm && p.authorId ? pm.get(p.authorId) : undefined }));
  },
  async create(u, b) {
    if (!can(u, "addPoster")) throw new ApiError(403, "مجوز افزودن پوستر ندارید");
    const mediaId = need(str(b.mediaId), "تصویر پوستر را بارگذاری کنید");
    await ownMedia(u, [mediaId]);
    const [row] = await db.insert(posters).values({ title: need(str(b.title, 200), "عنوان لازم است"), mediaId, link: safeLink(str(b.link, 500)), active: b.active === undefined ? true : bool(b.active), status: resolveStatus(u, b.status), authorId: u.id }).returning();
    await logActivity(u, "create", "poster", row.id, row.title);
    return row;
  },
  async update(u, id, b) {
    const [cur] = await db.select().from(posters).where(eq(posters.id, Number(id)));
    if (!cur) throw new ApiError(404, "یافت نشد");
    guard(u, cur.authorId, "edit");
    const mediaId = str(b.mediaId) || cur.mediaId;
    if (mediaId !== cur.mediaId) await ownMedia(u, [mediaId]);
    const [row] = await db.update(posters).set({ title: need(str(b.title, 200), "عنوان لازم است"), mediaId, link: safeLink(str(b.link, 500)), active: bool(b.active), status: resolveStatus(u, b.status, cur.status) }).where(eq(posters.id, cur.id)).returning();
    await logActivity(u, "update", "poster", row.id, row.title);
    return row;
  },
  async remove(u, id) {
    const [cur] = await db.select().from(posters).where(eq(posters.id, Number(id)));
    if (!cur) throw new ApiError(404, "یافت نشد");
    guard(u, cur.authorId, "delete");
    await db.delete(posters).where(eq(posters.id, cur.id));
    await logActivity(u, "delete", "poster", cur.id, cur.title);
  },
};

/* ---------------- reports ---------------- */
async function saveReportItems(reportId: number, items: any[], allowDownload: boolean) {
  await db.delete(reportItems).where(eq(reportItems.reportId, reportId));
  if (items.length) {
    await db.insert(reportItems).values(items.map((it, i) => ({ reportId, mediaId: str(it.mediaId), sortOrder: i, caption: str(it.caption, 300) })));
    await db.update(media).set({ allowDownload, scope: "report" }).where(inArray(media.id, items.map((i) => str(i.mediaId))));
  }
}

const reportsRes: Resource = {
  async list(u) {
    const rows = await db.select().from(reports).orderBy(desc(reports.createdAt));
    const mine = rows.filter((r) => u.role === "super" || r.publisherId === u.id);
    if (!mine.length) return [];
    const items = await db.select({ it: reportItems, m: media }).from(reportItems).innerJoin(media, eq(media.id, reportItems.mediaId)).where(inArray(reportItems.reportId, mine.map((r) => r.id))).orderBy(asc(reportItems.sortOrder));
    const cats = await db.select().from(categories);
    const pm = u.role === "super" ? await publisherMap() : null;
    return mine.map((r) => {
      const its = items.filter((x) => x.it.reportId === r.id);
      const first = its[0]?.m;
      return {
        id: r.id, title: r.title, status: r.status, createdAt: r.createdAt, allowDownload: r.allowDownload,
        count: its.length, thumb: first ? (first.kind === "image" ? `/media/${first.id}/thumb` : first.hasPoster ? `/media/${first.id}/poster` : null) : null,
        category: cats.find((c) => c.id === r.categoryId)?.name || "",
        publisher: pm && r.publisherId ? pm.get(r.publisherId) : undefined,
      };
    });
  },
  async get(u, id) {
    const [r] = await db.select().from(reports).where(eq(reports.id, Number(id)));
    if (!r) return null;
    guard(u, r.publisherId, "edit");
    const items = await db.select({ it: reportItems, m: media }).from(reportItems).innerJoin(media, eq(media.id, reportItems.mediaId)).where(eq(reportItems.reportId, r.id)).orderBy(asc(reportItems.sortOrder));
    return {
      id: r.id, title: r.title, description: r.description, categoryId: r.categoryId, allowDownload: r.allowDownload, status: r.status, cropMode: r.cropMode,
      items: items.map(({ it, m }) => ({ mediaId: m.id, caption: it.caption, kind: m.kind, status: m.status, thumb: m.kind === "image" ? `/media/${m.id}/thumb` : m.hasPoster ? `/media/${m.id}/poster` : null, name: m.originalName })),
    };
  },
  async create(u, b) {
    if (!can(u, "addReport")) throw new ApiError(403, "مجوز افزودن گزارش تصویری ندارید");
    const items = Array.isArray(b.items) ? b.items : [];
    if (!items.length) throw new ApiError(400, "حداقل یک تصویر یا ویدئو اضافه کنید");
    await ownMedia(u, items.map((i: any) => str(i.mediaId)));
    const [r] = await db.insert(reports).values({
      title: need(str(b.title, 300), "عنوان لازم است"), description: str(b.description, 20000), categoryId: int(b.categoryId),
      allowDownload: bool(b.allowDownload), status: resolveStatus(u, b.status), cropMode: str(b.cropMode) || "center", publisherId: u.id,
    }).returning();
    await saveReportItems(r.id, items, r.allowDownload);
    await logActivity(u, "create", "report", r.id, r.title);
    return r;
  },
  async update(u, id, b) {
    const [cur] = await db.select().from(reports).where(eq(reports.id, Number(id)));
    if (!cur) throw new ApiError(404, "یافت نشد");
    guard(u, cur.publisherId, "edit");
    const items = Array.isArray(b.items) ? b.items : [];
    if (!items.length) throw new ApiError(400, "حداقل یک تصویر یا ویدئو اضافه کنید");
    await ownMedia(u, items.map((i: any) => str(i.mediaId)));
    const [r] = await db.update(reports).set({
      title: need(str(b.title, 300), "عنوان لازم است"), description: str(b.description, 20000), categoryId: int(b.categoryId),
      allowDownload: bool(b.allowDownload), status: resolveStatus(u, b.status, cur.status), cropMode: str(b.cropMode) || "center", updatedAt: new Date(),
    }).where(eq(reports.id, cur.id)).returning();
    await saveReportItems(r.id, items, r.allowDownload);
    await logActivity(u, "update", "report", r.id, r.title);
    return r;
  },
  async remove(u, id) {
    const [cur] = await db.select().from(reports).where(eq(reports.id, Number(id)));
    if (!cur) throw new ApiError(404, "یافت نشد");
    guard(u, cur.publisherId, "delete");
    await db.delete(reportItems).where(eq(reportItems.reportId, cur.id));
    await db.delete(reports).where(eq(reports.id, cur.id));
    await logActivity(u, "delete", "report", cur.id, cur.title);
  },
};

/* ---------------- articles (sokhannegar) ---------------- */
const articlesRes: Resource = {
  async list(u) {
    const rows = await db.select().from(articles).orderBy(desc(articles.createdAt));
    const cats = await db.select().from(categories);
    const pm = u.role === "super" ? await publisherMap() : null;
    return rows
      .filter((a) => u.role === "super" || a.publisherId === u.id)
      .map((a) => ({ id: a.id, title: a.title, type: a.type, typeLabel: ARTICLE_TYPES[a.type], status: a.status, createdAt: a.createdAt, allowDownload: a.allowDownload, thumb: a.coverMediaId ? `/media/${a.coverMediaId}/thumb` : null, category: cats.find((c) => c.id === a.categoryId)?.name || "", publisher: pm && a.publisherId ? pm.get(a.publisherId) : undefined }));
  },
  async get(u, id) {
    const [a] = await db.select().from(articles).where(eq(articles.id, Number(id)));
    if (!a) return null;
    guard(u, a.publisherId, "edit");
    return { ...a, publisherId: undefined, coverThumb: a.coverMediaId ? `/media/${a.coverMediaId}/thumb` : null };
  },
  async create(u, b) {
    const type = str(b.type);
    if (!ARTICLE_TYPES[type]) throw new ApiError(400, "نوع محتوا نامعتبر است");
    if (!can(u, ARTICLE_TYPE_PERM[type])) throw new ApiError(403, "مجوز افزودن این نوع محتوا را ندارید");
    const v = await validateArticle(u, b, type);
    const [a] = await db.insert(articles).values({ ...v, type, status: resolveStatus(u, b.status), publisherId: u.id }).returning();
    await logActivity(u, "create", "article", a.id, a.title);
    return a;
  },
  async update(u, id, b) {
    const [cur] = await db.select().from(articles).where(eq(articles.id, Number(id)));
    if (!cur) throw new ApiError(404, "یافت نشد");
    guard(u, cur.publisherId, "edit");
    const type = str(b.type) || cur.type;
    if (!ARTICLE_TYPES[type]) throw new ApiError(400, "نوع محتوا نامعتبر است");
    if (!can(u, ARTICLE_TYPE_PERM[type])) throw new ApiError(403, "مجوز این نوع محتوا را ندارید");
    const v = await validateArticle(u, b, type);
    const [a] = await db.update(articles).set({ ...v, type, status: resolveStatus(u, b.status, cur.status), updatedAt: new Date() }).where(eq(articles.id, cur.id)).returning();
    await logActivity(u, "update", "article", a.id, a.title);
    return a;
  },
  async remove(u, id) {
    const [cur] = await db.select().from(articles).where(eq(articles.id, Number(id)));
    if (!cur) throw new ApiError(404, "یافت نشد");
    guard(u, cur.publisherId, "delete");
    await db.delete(articles).where(eq(articles.id, cur.id));
    await logActivity(u, "delete", "article", cur.id, cur.title);
  },
};

async function validateArticle(u: SessionUser, b: any, type: string) {
  const coverMediaId = need(str(b.coverMediaId), "بارگذاری کاور افقی ۱۶:۹ الزامی است");
  const fileMediaId = optStr(b.fileMediaId);
  const body = str(b.body, 500000);
  await ownMedia(u, [coverMediaId, ...(fileMediaId ? [fileMediaId] : [])]);
  const [cov] = await db.select().from(media).where(eq(media.id, coverMediaId));
  if (!cov || cov.kind !== "image" || !cov.width || !cov.height || Math.abs(cov.width / cov.height - 16 / 9) > 0.03) throw new ApiError(400, "کاور باید تصویر افقی با نسبت ۱۶:۹ باشد");
  if (type === "book" && !fileMediaId) throw new ApiError(400, "فایل PDF کتاب را بارگذاری کنید");
  if (type !== "book" && type !== "file" && !body && !fileMediaId) throw new ApiError(400, "متن محتوا را وارد کنید");
  if (type === "file" && !fileMediaId && !body) throw new ApiError(400, "فایل را بارگذاری کنید");
  const allowDownload = bool(b.allowDownload);
  if (fileMediaId) await db.update(media).set({ allowDownload, scope: "file" }).where(eq(media.id, fileMediaId));
  return { title: need(str(b.title, 300), "عنوان لازم است"), description: str(b.description, 5000), body, coverMediaId, fileMediaId, categoryId: int(b.categoryId), allowDownload };
}

/* ---------------- lives (super only) ---------------- */
const urlOk = (v: string) => {
  if (!v) return "";
  if (!/^https?:\/\//i.test(v)) throw new ApiError(400, "نشانی باید با http:// یا https:// شروع شود");
  return v;
};
const ingestOk = (v: string) => {
  if (v && !/^(https?|rtmps?|srt|rtsp):\/\//i.test(v)) throw new ApiError(400, "نشانی سرور استریم نامعتبر است");
  return v;
};
function liveValues(b: any) {
  const status = ["active", "ended", "scheduled"].includes(b.status) ? b.status : "scheduled";
  const dt = str(b.scheduledAt) ? new Date(str(b.scheduledAt)) : null;
  if (dt && isNaN(dt.getTime())) throw new ApiError(400, "تاریخ نامعتبر است");
  return {
    title: need(str(b.title, 300), "عنوان لازم است"), description: str(b.description, 5000), scheduledAt: dt, status,
    enabled: b.enabled === undefined ? true : bool(b.enabled), streamCode: optStr(b.streamCode, 500), streamUrl: optStr(ingestOk(str(b.streamUrl, 1000))),
    playbackUrl: optStr(urlOk(str(b.playbackUrl, 1000))), shareLink: optStr(urlOk(str(b.shareLink, 1000))), coverMediaId: optStr(b.coverMediaId),
  };
}
const livesRes: Resource = {
  superOnly: true,
  async list() {
    const rows = await db.select().from(lives).orderBy(desc(lives.createdAt));
    return rows.map((l) => ({ ...l, thumb: l.coverMediaId ? `/media/${l.coverMediaId}/thumb` : null, hasStreamCode: !!l.streamCode, streamCode: undefined }));
  },
  async get(_u, id) {
    const [l] = await db.select().from(lives).where(eq(lives.id, Number(id)));
    return l ? { ...l, coverThumb: l.coverMediaId ? `/media/${l.coverMediaId}/thumb` : null } : null;
  },
  async create(u, b) {
    const v = liveValues(b);
    const [l] = await db.insert(lives).values({ ...v, publisherId: u.id }).returning();
    await logActivity(u, "create", "live", l.id, l.title);
    if (l.enabled && l.status !== "ended") void notifyLive(l.id).catch((e) => console.error("push failed", e));
    return l;
  },
  async update(u, id, b) {
    if (b.quickStatus) {
      const q = String(b.quickStatus);
      const set = q === "active" ? { status: "active" } : q === "ended" ? { status: "ended" } : q === "enable" ? { enabled: true } : q === "disable" ? { enabled: false } : null;
      if (!set) throw new ApiError(400, "عملیات نامعتبر است");
      const [l] = await db.update(lives).set(set).where(eq(lives.id, Number(id))).returning();
      if (!l) throw new ApiError(404, "یافت نشد");
      await logActivity(u, "update", "live", l.id, `${l.title} → ${q}`);
      if (l.enabled && l.status === "active" && !l.notifiedAt) void notifyLive(l.id).catch((e) => console.error("push failed", e));
      return l;
    }
    const v = liveValues(b);
    const [l] = await db.update(lives).set(v).where(eq(lives.id, Number(id))).returning();
    if (!l) throw new ApiError(404, "یافت نشد");
    await logActivity(u, "update", "live", l.id, `${l.title} (${l.status})`);
    if (l.enabled && l.status === "active" && !l.notifiedAt) void notifyLive(l.id).catch((e) => console.error("push failed", e));
    return l;
  },
  async remove(u, id) {
    await db.delete(lives).where(eq(lives.id, Number(id)));
    await logActivity(u, "delete", "live", id);
  },
};

/* ---------------- categories & menu (super only) ---------------- */
const categoriesRes: Resource = {
  superOnly: true,
  async list() {
    return await db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id));
  },
  async create(u, b) {
    const [c] = await db.insert(categories).values({ name: need(str(b.name, 100), "نام لازم است"), slug: optStr(b.slug, 100), description: str(b.description, 1000), parentId: int(b.parentId), sortOrder: int(b.sortOrder) ?? 0 }).returning();
    await logActivity(u, "create", "category", c.id, c.name);
    return c;
  },
  async update(u, id, b) {
    if (int(b.parentId) === Number(id)) throw new ApiError(400, "دسته نمی‌تواند زیرشاخه خودش باشد");
    const [c] = await db.update(categories).set({ name: need(str(b.name, 100), "نام لازم است"), slug: optStr(b.slug, 100), description: str(b.description, 1000), parentId: int(b.parentId), sortOrder: int(b.sortOrder) ?? 0 }).where(eq(categories.id, Number(id))).returning();
    if (!c) throw new ApiError(404, "یافت نشد");
    await logActivity(u, "update", "category", c.id, c.name);
    return c;
  },
  async remove(u, id) {
    const n = Number(id);
    await db.update(categories).set({ parentId: null }).where(eq(categories.parentId, n));
    await db.update(reports).set({ categoryId: null }).where(eq(reports.categoryId, n));
    await db.update(articles).set({ categoryId: null }).where(eq(articles.categoryId, n));
    await db.delete(categories).where(eq(categories.id, n));
    await logActivity(u, "delete", "category", id);
  },
};

function menuValues(b: any) {
  const slug = optStr(b.slug, 80);
  if (slug && !/^[A-Za-z0-9_\u0600-\u06FF-]+$/.test(slug)) throw new ApiError(400, "نشانک (slug) فقط شامل حروف، عدد و خط تیره باشد");
  return {
    title: need(str(b.title, 100), "عنوان لازم است"), description: str(b.description, 500), content: str(b.content, 100000), href: safeLink(str(b.href, 300)),
    slug, icon: str(b.icon, 30) || "page", parentId: int(b.parentId), sortOrder: int(b.sortOrder) ?? 0, visible: b.visible === undefined ? true : bool(b.visible),
  };
}
const menuRes: Resource = {
  superOnly: true,
  async list() {
    return await db.select().from(menuItems).orderBy(asc(menuItems.sortOrder), asc(menuItems.id));
  },
  async get(_u, id) {
    const [m] = await db.select().from(menuItems).where(eq(menuItems.id, Number(id)));
    return m || null;
  },
  async create(u, b) {
    const [m] = await db.insert(menuItems).values(menuValues(b)).returning();
    await logActivity(u, "create", "menu", m.id, m.title);
    return m;
  },
  async update(u, id, b) {
    const v = menuValues(b);
    if (v.parentId === Number(id)) throw new ApiError(400, "مورد منو نمی‌تواند زیرمجموعه خودش باشد");
    const [m] = await db.update(menuItems).set(v).where(eq(menuItems.id, Number(id))).returning();
    if (!m) throw new ApiError(404, "یافت نشد");
    await logActivity(u, "update", "menu", m.id, m.title);
    return m;
  },
  async remove(u, id) {
    await db.update(menuItems).set({ parentId: null }).where(eq(menuItems.parentId, Number(id)));
    await db.delete(menuItems).where(eq(menuItems.id, Number(id)));
    await logActivity(u, "delete", "menu", id);
  },
};

/* ---------------- users (super only) ---------------- */
const defaultPerms = { panel: true, addText: true, addArticle: true, addStory: true, uploadBook: false, addReport: true, uploadImage: true, uploadVideo: true, addPoster: false, publish: false, edit: true, delete: false };
function cleanPerms(p: any) {
  const out: Record<string, boolean> = {};
  for (const k of Object.keys(defaultPerms)) out[k] = !!p?.[k];
  return out;
}
const usersRes: Resource = {
  superOnly: true,
  async list() {
    const rows = await db.select().from(users).orderBy(asc(users.id));
    return rows.map((r) => ({ id: r.id, username: r.username, role: r.role, active: r.active, profileCompleted: r.profileCompleted, name: [r.firstName, r.lastName].filter(Boolean).join(" "), lastLoginAt: r.lastLoginAt, createdAt: r.createdAt, permissions: r.permissions }));
  },
  async get(u, id) {
    const [r] = await db.select().from(users).where(eq(users.id, Number(id)));
    if (!r) return null;
    await logActivity(u, "view-identity", "user", r.id, r.username);
    return { id: r.id, username: r.username, role: r.role, active: r.active, profileCompleted: r.profileCompleted, firstName: r.firstName, lastName: r.lastName, birthDate: decrypt(r.birthDateEnc), phone: decrypt(r.phoneEnc), nationalId: decrypt(r.nationalIdEnc), permissions: r.permissions };
  },
  async create(u, b) {
    const username = str(b.username, 32);
    if (!/^[A-Za-z0-9_.-]{3,32}$/.test(username)) throw new ApiError(400, "نام کاربری باید ۳ تا ۳۲ نویسه انگلیسی/عدد باشد");
    const password = str(b.password, 100);
    if (password.length < 8) throw new ApiError(400, "رمز عبور اولیه حداقل ۸ نویسه باشد");
    const exists = await db.select().from(users).where(eq(users.username, username));
    if (exists.length) throw new ApiError(400, "این نام کاربری قبلاً ثبت شده است");
    const [r] = await db.insert(users).values({ username, passwordHash: hashPassword(password), role: "member", active: true, profileCompleted: false, permissions: cleanPerms(b.permissions ?? defaultPerms) }).returning();
    await logActivity(u, "create", "user", r.id, username);
    return { id: r.id, username: r.username };
  },
  async update(u, id, b) {
    const [cur] = await db.select().from(users).where(eq(users.id, Number(id)));
    if (!cur) throw new ApiError(404, "یافت نشد");
    if (cur.role === "super") throw new ApiError(403, "حساب مدیر اصلی قابل ویرایش در این بخش نیست");
    const set: Partial<typeof users.$inferInsert> = {};
    if (b.permissions) set.permissions = cleanPerms(b.permissions);
    if (b.active !== undefined) set.active = bool(b.active);
    if (str(b.newPassword)) {
      if (str(b.newPassword, 100).length < 8) throw new ApiError(400, "رمز جدید حداقل ۸ نویسه باشد");
      set.passwordHash = hashPassword(str(b.newPassword, 100));
    }
    if (!Object.keys(set).length) throw new ApiError(400, "تغییری ارسال نشده است");
    await db.update(users).set(set).where(eq(users.id, cur.id));
    if (set.active === false || set.passwordHash) await db.delete(sessions).where(eq(sessions.userId, cur.id));
    await logActivity(u, "update", "user", cur.id, `${cur.username}${set.passwordHash ? " (بازنشانی رمز)" : ""}${set.active === false ? " (غیرفعال)" : ""}`);
    return { id: cur.id };
  },
  async remove(u, id) {
    const [cur] = await db.select().from(users).where(eq(users.id, Number(id)));
    if (!cur) throw new ApiError(404, "یافت نشد");
    if (cur.role === "super") throw new ApiError(403, "حذف مدیر اصلی ممکن نیست");
    await db.delete(sessions).where(eq(sessions.userId, cur.id));
    await db.delete(users).where(eq(users.id, cur.id));
    await logActivity(u, "delete", "user", cur.id, cur.username);
  },
};

/* ---------------- media ---------------- */
const mediaRes: Resource = {
  async list(u, q) {
    const kind = q.get("kind");
    const scope = q.get("scope");
    const conds = [];
    if (kind) conds.push(eq(media.kind, kind));
    if (scope) conds.push(eq(media.scope, scope));
    if (u.role !== "super") conds.push(eq(media.uploaderId, u.id));
    const rows = await db.select().from(media).where(conds.length ? and(...conds) : undefined).orderBy(desc(media.createdAt)).limit(300);
    const pm = u.role === "super" ? await publisherMap() : null;
    return rows.map((m) => ({
      id: m.id, kind: m.kind, scope: m.scope, name: m.originalName, title: m.title || "", titleOrName: m.title || m.originalName, size: m.size, processedSize: m.processedSize, status: m.status, statusNote: m.statusNote,
      compressed: m.compressed, width: m.width, height: m.height, duration: m.duration, allowDownload: m.allowDownload, published: m.published, cropMode: m.cropMode, createdAt: m.createdAt,
      thumb: m.kind === "image" ? `/media/${m.id}/thumb` : m.hasPoster ? `/media/${m.id}/poster` : null, uploader: pm && m.uploaderId ? pm.get(m.uploaderId) : undefined,
    }));
  },
  async get(u, id) {
    const [m] = await db.select().from(media).where(eq(media.id, String(id)));
    if (!m) return null;
    if (u.role !== "super" && m.uploaderId !== u.id) throw new ApiError(403, "دسترسی ندارید");
    return { id: m.id, kind: m.kind, status: m.status, statusNote: m.statusNote, width: m.width, height: m.height, thumb: m.kind === "image" ? `/media/${m.id}/thumb` : m.hasPoster ? `/media/${m.id}/poster` : null };
  },
  async create() {
    throw new ApiError(405, "برای بارگذاری از مسیر /api/admin/upload استفاده کنید");
  },
  async update(u, id, b) {
    const [m] = await db.select().from(media).where(eq(media.id, String(id)));
    if (!m) throw new ApiError(404, "یافت نشد");
    guard(u, m.uploaderId, "edit");
    const crop = ["center", "top", "bottom", "left", "right", "contain"].includes(b.cropMode) ? b.cropMode : m.cropMode;
    await db.update(media).set({ title: optStr(b.title, 200), allowDownload: bool(b.allowDownload), published: bool(b.published), cropMode: crop }).where(eq(media.id, m.id));
    await logActivity(u, "update", "media", m.id, m.originalName);
    return { id: m.id };
  },
  async remove(u, id) {
    const [m] = await db.select().from(media).where(eq(media.id, String(id)));
    if (!m) throw new ApiError(404, "یافت نشد");
    guard(u, m.uploaderId, "delete");
    await db.delete(reportItems).where(eq(reportItems.mediaId, m.id));
    await db.delete(posters).where(eq(posters.mediaId, m.id));
    await db.update(articles).set({ fileMediaId: null }).where(eq(articles.fileMediaId, m.id));
    await db.update(lives).set({ coverMediaId: null }).where(eq(lives.coverMediaId, m.id));
    await deleteMedia(m.id);
    await logActivity(u, "delete", "media", m.id, m.originalName);
  },
};

export const RESOURCES: Record<string, Resource> = {
  posters: postersRes,
  reports: reportsRes,
  articles: articlesRes,
  lives: livesRes,
  categories: categoriesRes,
  menu: menuRes,
  users: usersRes,
  media: mediaRes,
};

export { sql };
