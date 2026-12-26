import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { reports, articles, posters } from "@/db/schema";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/perms";
import { formatDate, ARTICLE_TYPES, STATUS_LABEL } from "@/lib/format";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";

export default async function ContentPage() {
  const user = await getUser();
  if (!user) redirect("/admin/login");
  const su = user.role === "super";
  const [r, a, p] = await Promise.all([
    su ? db.select().from(reports).orderBy(desc(reports.createdAt)).limit(30) : db.select().from(reports).where(eq(reports.publisherId, user.id)).orderBy(desc(reports.createdAt)).limit(30),
    su ? db.select().from(articles).orderBy(desc(articles.createdAt)).limit(30) : db.select().from(articles).where(eq(articles.publisherId, user.id)).orderBy(desc(articles.createdAt)).limit(30),
    su ? db.select().from(posters).orderBy(desc(posters.createdAt)).limit(30) : db.select().from(posters).where(eq(posters.authorId, user.id)).orderBy(desc(posters.createdAt)).limit(30),
  ]);
  const rows = [
    ...r.map((x) => ({ k: `r${x.id}`, kind: "گزارش تصویری", title: x.title, status: x.status, at: x.createdAt, href: "/admin/reports", view: x.status === "published" ? `/reports/${x.id}` : null })),
    ...a.map((x) => ({ k: `a${x.id}`, kind: `سخن‌نگار · ${ARTICLE_TYPES[x.type]}`, title: x.title, status: x.status, at: x.createdAt, href: "/admin/sokhannegar", view: x.status === "published" ? `/sokhannegar/${x.id}` : null })),
    ...p.map((x) => ({ k: `p${x.id}`, kind: "پوستر", title: x.title, status: x.status, at: x.createdAt, href: "/admin/posters", view: null as string | null })),
  ].sort((x, y) => y.at.getTime() - x.at.getTime());
  const pending = rows.filter((x) => x.status === "pending");
  const quick = [
    { href: "/admin/reports", label: "گزارش تصویری جدید", icon: "image", show: can(user, "addReport") },
    { href: "/admin/sokhannegar", label: "محتوای سخن‌نگار", icon: "pen", show: can(user, "addText") || can(user, "addArticle") || can(user, "addStory") || can(user, "uploadBook") },
    { href: "/admin/posters", label: "پوستر اطلاعیه", icon: "poster", show: can(user, "addPoster") },
    { href: "/admin/images", label: "بارگذاری تصویر", icon: "image", show: can(user, "uploadImage") },
    { href: "/admin/videos", label: "بارگذاری ویدئو", icon: "video", show: can(user, "uploadVideo") },
  ].filter((q) => q.show);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">مدیریت محتوا</h1>
      <div className="flex flex-wrap gap-2">
        {quick.map((q) => <Link key={q.href} href={q.href} className="btn btn-ghost"><Icon name={q.icon} className="h-4 w-4" /> {q.label}</Link>)}
      </div>
      {su && pending.length > 0 && <p className="rounded-2xl bg-amber-500/10 p-3 text-sm text-amber-700">{pending.length} مورد در انتظار تأیید است؛ برای انتشار آن را ویرایش و وضعیت را «منتشر شود» کنید.</p>}
      <div className="overflow-x-auto rounded-3xl border border-border bg-surface">
        <table className="w-full min-w-[560px] text-right text-sm">
          <thead className="bg-surface2 text-xs text-muted"><tr><th className="p-3">عنوان</th><th className="p-3">نوع</th><th className="p-3">وضعیت</th><th className="p-3">تاریخ</th><th className="p-3">عملیات</th></tr></thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.k} className="border-t border-border hover:bg-surface2/50">
                <td className="p-3 font-bold" dir="auto">{x.title}</td>
                <td className="p-3 text-xs">{x.kind}</td>
                <td className="p-3 text-xs">{STATUS_LABEL[x.status] || x.status}</td>
                <td className="p-3 text-xs">{formatDate(x.at)}</td>
                <td className="p-3"><div className="flex gap-2"><Link href={x.href} className="btn btn-ghost btn-sm">مدیریت</Link>{x.view && <Link href={x.view} target="_blank" className="btn btn-ghost btn-sm">مشاهده</Link>}</div></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-muted">محتوایی وجود ندارد.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
