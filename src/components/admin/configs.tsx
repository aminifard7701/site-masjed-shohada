/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { ResourceManager, type Config, type FieldDef, type Option } from "./ResourceManager";
import { UploadBar } from "./MediaFields";
import { ARTICLE_TYPES, CROP_MODES, formatDate } from "@/lib/format";
import { ARTICLE_TYPE_PERM } from "@/lib/perms";

export type Me = { role: "super" | "member"; perms: Record<string, boolean> };
const can = (me: Me, p: string) => me.role === "super" || !!me.perms[p];

function statusOptions(me: Me): Option[] {
  if (me.role === "super") return [{ value: "published", label: "منتشر شود" }, { value: "draft", label: "پیش‌نویس" }, { value: "pending", label: "در انتظار تأیید" }];
  if (can(me, "publish")) return [{ value: "published", label: "انتشار مستقیم" }, { value: "draft", label: "پیش‌نویس" }];
  return [{ value: "pending", label: "ارسال برای تأیید مدیر" }, { value: "draft", label: "پیش‌نویس" }];
}
const defaultStatus = (me: Me) => (me.role === "super" || can(me, "publish") ? "published" : "pending");
const catOptions = (cats: { id: number; name: string }[]): Option[] => [{ value: "", label: "— بدون دسته‌بندی —" }, ...cats.map((c) => ({ value: c.id, label: c.name }))];
const cropOptions: Option[] = Object.entries(CROP_MODES).map(([value, label]) => ({ value, label }));

export function PostersManager({ me }: { me: Me }) {
  const cfg: Config = {
    resource: "posters", title: "پوسترهای اطلاعیه", singular: "پوستر", intro: "پنج پوستر آخر در اسلایدر صفحه اصلی (نسبت ۱۱۱۳×۳۵۶) نمایش داده می‌شوند.",
    columns: [
      { key: "thumb", label: "پوستر", type: "thumb" }, { key: "title", label: "عنوان" }, { key: "link", label: "لینک مقصد", hideSm: true },
      { key: "active", label: "فعال", type: "bool" }, { key: "status", label: "وضعیت", type: "badge" }, { key: "createdAt", label: "تاریخ", type: "date", hideSm: true },
      ...(me.role === "super" ? [{ key: "author", label: "ثبت‌کننده", hideSm: true }] : []),
    ],
    fields: [
      { name: "title", label: "عنوان پوستر", type: "text", required: true },
      { name: "mediaId", label: "تصویر پوستر", type: "media", media: { scope: "poster", accept: ".jpg,.jpeg,.png,.webp,.avif", thumbKey: "thumb" }, help: "اندازه پیشنهادی ۱۱۱۳×۳۵۶ پیکسل" },
      { name: "link", label: "لینک مقصد", type: "text", ltr: true, placeholder: "/reports/1 یا https://...", help: "با کلیک روی پوستر، کاربر به این نشانی می‌رود (اختیاری)" },
      { name: "active", label: "نمایش در اسلایدر", type: "checkbox", help: "فعال" },
      { name: "status", label: "وضعیت انتشار", type: "select", options: statusOptions(me) },
    ],
    defaults: { title: "", mediaId: "", link: "", active: true, status: defaultStatus(me) },
    canCreate: can(me, "addPoster"), canEdit: me.role === "super" || can(me, "edit"), canDelete: me.role === "super" || can(me, "delete"),
  };
  return <ResourceManager cfg={cfg} />;
}

export function ReportsManager({ me, cats }: { me: Me; cats: { id: number; name: string }[] }) {
  const cfg: Config = {
    resource: "reports", title: "گزارش‌های تصویری", singular: "گزارش تصویری", loadOnEdit: true,
    columns: [
      { key: "thumb", label: "کاور", type: "thumb" }, { key: "title", label: "عنوان" }, { key: "category", label: "دسته", hideSm: true }, { key: "count", label: "رسانه", hideSm: true },
      { key: "status", label: "وضعیت", type: "badge" }, { key: "createdAt", label: "تاریخ", type: "date", hideSm: true },
      ...(me.role === "super" ? [{ key: "publisher", label: "منتشرکننده (محرمانه)", hideSm: true }] : []),
    ],
    fields: [
      { name: "title", label: "عنوان کامل گزارش", type: "text", required: true },
      { name: "description", label: "توضیحات کامل", type: "textarea", rows: 5 },
      { name: "categoryId", label: "دسته‌بندی", type: "select", options: catOptions(cats), half: true },
      { name: "cropMode", label: "نحوه برش تصویر شاخص در کارت‌ها", type: "select", options: cropOptions, half: true, help: "فایل اصلی هرگز کشیده یا برش‌خورده ذخیره نمی‌شود." },
      { name: "items", label: "تصاویر و ویدئوها (به ترتیب نمایش)", type: "mediaList" },
      { name: "allowDownload", label: "مجوز دانلود", type: "checkbox", help: "کاربران بتوانند تصاویر و ویدئوهای این گزارش را دانلود کنند" },
      { name: "status", label: "وضعیت انتشار", type: "select", options: statusOptions(me) },
    ],
    defaults: { title: "", description: "", categoryId: "", cropMode: "center", items: [], allowDownload: false, status: defaultStatus(me) },
    canCreate: can(me, "addReport"), canEdit: me.role === "super" || can(me, "edit"), canDelete: me.role === "super" || can(me, "delete"),
    rowActions: (r) => [
      { label: "مشاهده", href: `/reports/${r.id}`, icon: "eye", show: r.status === "published" },
      { label: "PDF", href: `/api/reports/${r.id}/pdf`, icon: "pdf", show: r.status === "published" },
      { label: "PDF مدیریتی", href: `/api/reports/${r.id}/pdf?admin=1`, icon: "shield", show: me.role === "super" },
    ],
  };
  return <ResourceManager cfg={cfg} />;
}

export function ArticlesManager({ me, cats }: { me: Me; cats: { id: number; name: string }[] }) {
  const typeOptions: Option[] = Object.entries(ARTICLE_TYPES).filter(([k]) => can(me, ARTICLE_TYPE_PERM[k])).map(([value, label]) => ({ value, label }));
  const fields: FieldDef[] = [
    { name: "type", label: "نوع محتوا", type: "select", options: typeOptions.length ? typeOptions : Object.entries(ARTICLE_TYPES).map(([value, label]) => ({ value, label })), half: true },
    { name: "categoryId", label: "دسته‌بندی", type: "select", options: catOptions(cats), half: true },
    { name: "title", label: "عنوان", type: "text", required: true },
    { name: "description", label: "توضیحات کوتاه", type: "textarea", rows: 3 },
    { name: "coverMediaId", label: "کاور افقی ۱۶:۹ (الزامی)", type: "media", media: { scope: "cover", accept: ".jpg,.jpeg,.png,.webp,.avif", require169: true, thumbKey: "coverThumb" } },
    { name: "body", label: "متن کامل", type: "textarea", rows: 12, loadFile: true, showIf: (f) => f.type !== "book", help: "قالب‌بندی: «# عنوان»، «## زیرعنوان»، «> نقل‌قول»، «- فهرست»، «**متن پررنگ**»؛ پاراگراف‌ها با یک خط خالی جدا می‌شوند." },
    { name: "fileMediaId", label: "فایل پیوست (PDF کتاب یا فایل متنی)", type: "media", media: { scope: "file", accept: ".pdf,.txt,.md,.doc,.docx,.rtf,.epub,.odt", isFile: true }, help: "برای «کتاب PDF» الزامی است." },
    { name: "allowDownload", label: "مجوز دانلود", type: "checkbox", help: "کاربران بتوانند فایل را دانلود کنند" },
    { name: "status", label: "وضعیت انتشار", type: "select", options: statusOptions(me) },
  ];
  const cfg: Config = {
    resource: "articles", title: "سخن‌نگار", singular: "محتوا", loadOnEdit: true,
    columns: [
      { key: "thumb", label: "کاور", type: "thumb" }, { key: "title", label: "عنوان" }, { key: "typeLabel", label: "نوع", hideSm: true }, { key: "category", label: "دسته", hideSm: true },
      { key: "status", label: "وضعیت", type: "badge" }, { key: "createdAt", label: "تاریخ", type: "date", hideSm: true },
      ...(me.role === "super" ? [{ key: "publisher", label: "منتشرکننده (محرمانه)", hideSm: true }] : []),
    ],
    fields, defaults: { type: typeOptions[0]?.value ?? "article", categoryId: "", title: "", description: "", body: "", coverMediaId: "", fileMediaId: "", allowDownload: false, status: defaultStatus(me) },
    canCreate: typeOptions.length > 0, canEdit: me.role === "super" || can(me, "edit"), canDelete: me.role === "super" || can(me, "delete"),
    rowActions: (r) => [{ label: "مشاهده", href: `/sokhannegar/${r.id}`, icon: "eye", show: r.status === "published" }],
  };
  return <ResourceManager cfg={cfg} />;
}

export function LivesManager({ cats: _c }: { cats?: unknown }) {
  void _c;
  const quick = (quickStatus: string) => async (row: any, reload: () => void) => {
    const r = await fetch(`/api/admin/lives/${row.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ quickStatus }) });
    if (!r.ok) throw new Error((await r.json()).error);
    reload();
  };
  const cfg: Config = {
    resource: "lives", title: "پخش زنده", singular: "پخش زنده", loadOnEdit: true,
    intro: "ثبت پخش زنده جدید (فعال/زمان‌بندی‌شده) به‌صورت خودکار برای مشترکان اعلان Push ارسال می‌کند. کد استریم و نشانی سرور فقط در سرور نگهداری می‌شوند.",
    columns: [
      { key: "thumb", label: "کاور", type: "thumb" }, { key: "title", label: "عنوان" }, { key: "status", label: "وضعیت", type: "badge" }, { key: "enabled", label: "نمایش عمومی", type: "bool" },
      { key: "scheduledAt", label: "زمان", type: "datetime", hideSm: true }, { key: "notifiedAt", label: "اعلان ارسال شد", type: "datetime", hideSm: true },
    ],
    fields: [
      { name: "title", label: "عنوان پخش زنده", type: "text", required: true },
      { name: "description", label: "توضیحات", type: "textarea", rows: 3 },
      { name: "scheduledAt", label: "تاریخ و زمان", type: "datetime", half: true },
      { name: "status", label: "وضعیت پخش", type: "select", half: true, options: [{ value: "scheduled", label: "زمان‌بندی‌شده" }, { value: "active", label: "فعال" }, { value: "ended", label: "پایان‌یافته" }] },
      { name: "playbackUrl", label: "لینک پخش (نمایش به عموم)", type: "text", ltr: true, placeholder: "https://.../live.m3u8 یا آدرس embed", help: "HLS (.m3u8)، فایل mp4 یا آدرس iframe/embed" },
      { name: "streamUrl", label: "کد URL / آدرس سرور استریم (محرمانه)", type: "text", ltr: true, half: true },
      { name: "streamCode", label: "کد استریم (محرمانه)", type: "text", ltr: true, half: true },
      { name: "shareLink", label: "لینک اشتراک‌گذاری (اختیاری)", type: "text", ltr: true, help: "اگر خالی باشد لینک صفحه پخش استفاده می‌شود." },
      { name: "coverMediaId", label: "تصویر کاور", type: "media", media: { scope: "cover", accept: ".jpg,.jpeg,.png,.webp,.avif", thumbKey: "coverThumb" } },
      { name: "enabled", label: "فعال/غیرفعال‌سازی پخش", type: "checkbox", help: "نمایش در سایت عمومی" },
    ],
    defaults: { title: "", description: "", scheduledAt: "", status: "scheduled", playbackUrl: "", streamUrl: "", streamCode: "", shareLink: "", coverMediaId: "", enabled: true },
    canCreate: true, canEdit: true, canDelete: true,
    rowActions: (r) => [
      { label: "شروع پخش", icon: "live", run: quick("active"), show: r.status !== "active" },
      { label: "پایان پخش", icon: "close", run: quick("ended"), show: r.status === "active" },
      { label: r.enabled ? "غیرفعال" : "فعال", run: quick(r.enabled ? "disable" : "enable") },
      { label: "مشاهده", href: `/live/${r.id}`, icon: "eye" },
    ],
  };
  return <ResourceManager cfg={cfg} />;
}

async function reorder(resource: string, rows: any[], row: any, dir: number, reload: () => void) {
  const i = rows.findIndex((x) => x.id === row.id);
  const j = i + dir;
  if (j < 0 || j >= rows.length) return;
  const arr = [...rows];
  [arr[i], arr[j]] = [arr[j], arr[i]];
  await Promise.all(arr.map((x, k) => fetch(`/api/admin/${resource}/${x.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...x, sortOrder: k * 10 }) })));
  reload();
}

export function CategoriesManager({ cats }: { cats: { id: number; name: string }[] }) {
  const cfg: Config = {
    resource: "categories", title: "دسته‌بندی‌ها", singular: "دسته‌بندی",
    intro: "دسته‌بندی‌ها برای گزارش‌ها و محتوای سخن‌نگار استفاده می‌شوند. با انتخاب «دسته والد» زیرشاخه بسازید.",
    columns: [{ key: "name", label: "نام" }, { key: "slug", label: "نشانک", hideSm: true }, { key: "parentId", label: "والد", hideSm: true, map: Object.fromEntries(cats.map((c) => [String(c.id), c.name])) }, { key: "sortOrder", label: "ترتیب", hideSm: true }],
    fields: [
      { name: "name", label: "نام دسته‌بندی", type: "text", required: true, half: true },
      { name: "slug", label: "نشانک (انگلیسی)", type: "text", ltr: true, half: true },
      { name: "parentId", label: "دسته والد (برای ساخت زیرشاخه)", type: "select", options: catOptions(cats).map((o) => (o.value === "" ? { ...o, label: "— دسته اصلی —" } : o)), half: true },
      { name: "sortOrder", label: "ترتیب نمایش", type: "number", half: true },
      { name: "description", label: "توضیحات", type: "textarea", rows: 3 },
    ],
    defaults: { name: "", slug: "", parentId: "", sortOrder: 0, description: "" },
    canCreate: true, canEdit: true, canDelete: true,
    rowActions: () => [
      { label: "↑", run: (row, reload, rows) => reorder("categories", rows, row, -1, reload) },
      { label: "↓", run: (row, reload, rows) => reorder("categories", rows, row, 1, reload) },
    ],
  };
  return <ResourceManager cfg={cfg} />;
}

const ICONS = ["page", "image", "video", "pen", "live", "lock", "phone", "book", "folder", "star", "home", "mail", "users"];
export function MenuManager({ items }: { items: { id: number; title: string }[] }) {
  const cfg: Config = {
    resource: "menu", title: "منوی دسته‌بندی‌های سایت", singular: "مورد منو", loadOnEdit: true,
    intro: "عنوان، توضیحات و محتوای صفحه هر مورد منو را تغییر دهید؛ مورد جدید اضافه یا حذف کنید و با فلش‌ها ترتیب را عوض کنید.",
    columns: [{ key: "title", label: "عنوان" }, { key: "href", label: "نشانی", hideSm: true }, { key: "slug", label: "نشانک صفحه", hideSm: true }, { key: "visible", label: "نمایش", type: "bool" }, { key: "sortOrder", label: "ترتیب", hideSm: true }],
    fields: [
      { name: "title", label: "عنوان", type: "text", required: true, half: true },
      { name: "icon", label: "آیکون", type: "select", options: ICONS.map((i) => ({ value: i, label: i })), half: true },
      { name: "description", label: "توضیحات کوتاه", type: "text" },
      { name: "href", label: "نشانی مقصد", type: "text", ltr: true, half: true, help: "خالی = صفحه محتوایی با نشانک زیر" },
      { name: "slug", label: "نشانک صفحه محتوایی", type: "text", ltr: true, half: true, help: "آدرس: /p/نشانک" },
      { name: "parentId", label: "زیرمجموعه‌ی", type: "select", half: true, options: [{ value: "", label: "— منوی اصلی —" }, ...items.map((i) => ({ value: i.id, label: i.title }))] },
      { name: "sortOrder", label: "ترتیب", type: "number", half: true },
      { name: "content", label: "محتوای صفحه (برای موارد بدون نشانی مقصد)", type: "textarea", rows: 8 },
      { name: "visible", label: "نمایش در منو", type: "checkbox", help: "نمایش داده شود" },
    ],
    defaults: { title: "", icon: "page", description: "", href: "", slug: "", parentId: "", sortOrder: 99, content: "", visible: true },
    canCreate: true, canEdit: true, canDelete: true,
    rowActions: () => [
      { label: "↑", run: (row, reload, rows) => reorder("menu", rows, row, -1, reload) },
      { label: "↓", run: (row, reload, rows) => reorder("menu", rows, row, 1, reload) },
    ],
  };
  return <ResourceManager cfg={cfg} />;
}

export function UsersManager() {
  const cfg: Config = {
    resource: "users", title: "مدیریت کاربران — اعضای مدیریت", singular: "عضو جدید",
    intro: "مدیران و نویسندگان در یک گروه واحد «اعضای مدیریت» هستند و مجوزها برای هر عضو جداگانه تعیین می‌شود. عضو در اولین ورود فرم مشخصات شخصی را تکمیل می‌کند.",
    loadOnEdit: true,
    columns: [
      { key: "username", label: "نام کاربری" }, { key: "name", label: "نام" }, { key: "role", label: "نقش", map: { super: "مدیر اصلی", member: "عضو مدیریت" }, hideSm: true },
      { key: "active", label: "فعال", type: "bool" }, { key: "profileCompleted", label: "مشخصات", type: "bool", hideSm: true }, { key: "lastLoginAt", label: "آخرین ورود", type: "datetime", hideSm: true },
    ],
    fields: [
      { name: "username", label: "نام کاربری (انگلیسی)", type: "text", ltr: true, required: true, createOnly: true, half: true },
      { name: "password", label: "رمز عبور اولیه (حداقل ۸ نویسه)", type: "password", ltr: true, required: true, createOnly: true, half: true },
      { name: "active", label: "وضعیت حساب", type: "checkbox", help: "حساب فعال است", showIf: (f) => f.id !== undefined },
      { name: "newPassword", label: "بازنشانی رمز عبور (اختیاری)", type: "password", ltr: true, showIf: (f) => f.id !== undefined, help: "با ثبت رمز جدید، تمام نشست‌های این عضو بسته می‌شود." },
      { name: "permissions", label: "مجوزهای عضو", type: "perms" },
    ],
    defaults: { username: "", password: "", permissions: { panel: true, addText: true, addArticle: true, addStory: true, addReport: true, uploadImage: true, uploadVideo: true, edit: true } },
    canCreate: true, canEdit: true, canDelete: true,
    rowActions: (r) => [
      {
        label: "اطلاعات هویتی", icon: "shield", show: r.role !== "super",
        run: async (row) => {
          const res = await fetch(`/api/admin/users/${row.id}`);
          const j = await res.json();
          if (!res.ok) throw new Error(j.error);
          const u = j.item;
          alert(`اطلاعات هویتی (محرمانه)\n\nنام کاربری: ${u.username}\nنام: ${u.firstName || "—"}\nنام خانوادگی: ${u.lastName || "—"}\nتاریخ تولد: ${u.birthDate || "—"}\nشماره تماس: ${u.phone || "—"}\nکد ملی: ${u.nationalId || "—"}`);
        },
      },
    ],
  };
  return <ResourceManager cfg={cfg} />;
}

export function MediaManager({ me, kind, scope, title }: { me: Me; kind?: string; scope?: string; title: string }) {
  const q = [kind && `kind=${kind}`, scope && `scope=${scope}`].filter(Boolean).join("&");
  const accept = kind === "video" ? ".mp4,.mov,.webm,.mkv,.m4v" : kind === "image" ? ".jpg,.jpeg,.png,.webp,.gif,.avif" : ".jpg,.jpeg,.png,.webp,.gif,.avif,.mp4,.mov,.webm,.mkv,.m4v";
  const kindMap = { image: "تصویر", video: "ویدئو", file: "فایل" };
  const canUpload = (kind === "video" ? can(me, "uploadVideo") : kind === "image" ? can(me, "uploadImage") : can(me, "uploadImage") || can(me, "uploadVideo"));
  const cfg: Config = {
    resource: "media", query: q, title, singular: "رسانه", loadOnEdit: false, hideAddButton: true,
    intro: "فایل اصلی همیشه حفظ می‌شود؛ نسخه بهینه، بندانگشتی و (برای ویدئو) پیش‌نمایش به‌صورت خودکار ساخته می‌شود. ویدئوهای بزرگ در پس‌زمینه پردازش می‌شوند.",
    columns: [
      { key: "thumb", label: "پیش‌نمایش", type: "thumb" }, { key: "title", label: "عنوان / نام" }, { key: "kind", label: "نوع", map: kindMap, hideSm: true },
      { key: "size", label: "حجم اصلی", type: "size", hideSm: true }, { key: "processedSize", label: "حجم بهینه", type: "size", hideSm: true }, { key: "status", label: "پردازش", type: "badge" },
      { key: "createdAt", label: "تاریخ", type: "date", hideSm: true }, ...(me.role === "super" ? [{ key: "uploader", label: "بارگذار", hideSm: true }] : []),
    ],
    fields: [
      { name: "title", label: "عنوان", type: "text" },
      { name: "cropMode", label: "نحوه برش در کارت‌ها", type: "select", options: cropOptions },
      { name: "allowDownload", label: "مجوز دانلود", type: "checkbox", help: "دانلود مجاز است" },
      { name: "published", label: "انتشار در گالری عمومی", type: "checkbox", help: "منتشر شده" },
    ],
    defaults: {}, canCreate: false, canEdit: true, canDelete: me.role === "super" || can(me, "delete"),
    poll: (rows) => rows.some((r) => r.status === "processing"),
    header: (reload) => (canUpload && scope === "gallery" ? <UploadBar scope="gallery" accept={accept} label={kind === "video" ? "بارگذاری ویدئو" : "بارگذاری تصویر"} onDone={reload} /> : null),
    rowActions: (r) => [
      { label: "نسخه اصلی", href: `/media/${r.id}/original`, icon: "image" },
      { label: String(r.statusNote || "").slice(0, 40), run: () => {}, show: !!r.statusNote && r.kind === "video" },
    ],
  };
  // media list rows use "title" or filename
  return <ResourceManager cfg={{ ...cfg, columns: cfg.columns.map((c) => (c.key === "title" ? { ...c, key: "titleOrName" } : c)) }} />;
}

export { formatDate };
