import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { superStats, memberStats } from "@/lib/stats";
import { Icon } from "@/components/Icon";
import { formatBytes, formatDate, toFa } from "@/lib/format";

export const dynamic = "force-dynamic";

const ACTION: Record<string, string> = {
  create: "ایجاد", update: "ویرایش", delete: "حذف", login: "ورود", logout: "خروج", upload: "بارگذاری", "login-failed": "ورود ناموفق", "change-password": "تغییر رمز",
  "complete-profile": "تکمیل مشخصات", backup: "پشتیبان‌گیری", "view-identity": "مشاهده اطلاعات هویتی", "pdf-admin": "PDF مدیریتی",
};

function Stat({ label, value, icon, hint }: { label: string; value: string | number; icon: string; hint?: string }) {
  return (
    <div className="card-lift rounded-3xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary2 text-pfg"><Icon name={icon} /></span>
        <span className="text-2xl font-extrabold">{typeof value === "number" ? toFa(value) : value}</span>
      </div>
      <div className="mt-2 text-sm font-bold">{label}</div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

export default async function Dashboard() {
  const user = await getUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "super") {
    const m = await memberStats(user.id);
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold">داشبورد من</h1>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat label="گزارش‌های من" value={m.reports} icon="image" />
          <Stat label="مطالب سخن‌نگار من" value={m.articles} icon="pen" />
          <Stat label="پوسترهای من" value={m.posters} icon="poster" />
          <Stat label="فایل‌های بارگذاری‌شده" value={m.media} icon="disk" />
          <Stat label="در انتظار تأیید" value={m.pending} icon="history" />
        </div>
        <div className="rounded-3xl border border-border bg-surface p-5">
          <h2 className="mb-3 font-extrabold">آخرین فعالیت‌های من</h2>
          <ul className="divide-y divide-border text-sm">
            {m.activities.map((a) => <li key={a.id} className="flex justify-between py-2"><span>{ACTION[a.action] || a.action} {a.details && <span className="text-muted" dir="auto">— {a.details}</span>}</span><span className="text-xs text-muted">{formatDate(a.createdAt, true)}</span></li>)}
            {m.activities.length === 0 && <li className="py-3 text-muted">فعالیتی ثبت نشده است.</li>}
          </ul>
        </div>
      </div>
    );
  }

  const s = await superStats();
  const maxDay = Math.max(1, ...s.daily.map((d) => d.n));
  const used = s.original + s.processed;
  const diskPct = s.disk ? Math.min(100, Math.round(((s.disk.total - s.disk.free) / s.disk.total) * 100)) : 0;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">داشبورد مدیر اصلی</h1>
        <div className="flex gap-2">
          <Link href="/admin/reports" className="btn btn-primary btn-sm"><Icon name="plus" className="h-4 w-4" /> گزارش جدید</Link>
          <Link href="/admin/live" className="btn btn-ghost btn-sm"><Icon name="live" className="h-4 w-4" /> پخش زنده</Link>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="کل مطالب" value={s.total} icon="list" hint="گزارش + سخن‌نگار + پوستر" />
        <Stat label="گزارش‌های تصویری" value={s.nReports} icon="image" hint={`${toFa(s.nReportsPub)} منتشرشده`} />
        <Stat label="تعداد تصاویر" value={s.nImages} icon="image" />
        <Stat label="تعداد ویدئوها" value={s.nVideos} icon="video" />
        <Stat label="تعداد فایل‌ها" value={s.nFiles} icon="book" hint={`${toFa(s.nArticles)} مطلب سخن‌نگار`} />
        <Stat label="اعضای مدیریت" value={s.nMembers} icon="users" />
        <Stat label="بازدیدکنندگان یکتا" value={s.uniq} icon="eye" />
        <Stat label="کل بازدیدها" value={s.visits} icon="chart" />
        <Stat label="پخش‌های زنده" value={s.nLives} icon="live" hint={`${toFa(s.nLivesActive)} فعال`} />
        <Stat label="مشترکان اعلان" value={s.nSubs} icon="bell" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-3xl border border-border bg-surface p-5 lg:col-span-2">
          <h2 className="mb-4 font-extrabold">آمار بازدید ۱۴ روز اخیر</h2>
          {s.daily.length === 0 ? <p className="text-sm text-muted">هنوز بازدیدی ثبت نشده است.</p> : (
            <div className="flex h-44 items-end gap-1.5" dir="ltr">
              {s.daily.map((d) => (
                <div key={d.d} className="group flex flex-1 flex-col items-center justify-end gap-1" title={`${d.d}: ${d.n} بازدید، ${d.u} بازدیدکننده`}>
                  <span className="text-[0.65rem] text-muted opacity-0 group-hover:opacity-100">{d.n}</span>
                  <div className="w-full rounded-t-lg bg-gradient-to-t from-primary to-primary2 transition-all duration-500 group-hover:opacity-80" style={{ height: `${Math.max(4, (d.n / maxDay) * 100)}%` }} />
                  <span className="text-[0.6rem] text-muted">{d.d.slice(5)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-3xl border border-border bg-surface p-5">
          <h2 className="mb-4 font-extrabold">وضعیت فضای ذخیره‌سازی</h2>
          <div className="text-sm">حجم رسانه‌ها: <b>{formatBytes(used)}</b></div>
          <div className="mt-1 text-xs text-muted">اصلی: {formatBytes(s.original)} · بهینه‌شده: {formatBytes(s.processed)}</div>
          {s.disk && (
            <>
              <div className="mt-4 h-3 overflow-hidden rounded-full bg-border"><div className="h-full bg-gradient-to-l from-gold to-primary" style={{ width: `${diskPct}%` }} /></div>
              <div className="mt-1 flex justify-between text-xs text-muted"><span>{toFa(diskPct)}٪ پر</span><span>آزاد: {formatBytes(s.disk.free)} از {formatBytes(s.disk.total)}</span></div>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-border bg-surface p-5">
          <h2 className="mb-3 font-extrabold">پربازدیدترین محتوا</h2>
          <ul className="divide-y divide-border text-sm">
            {s.top.map((t, i) => <li key={i} className="flex items-center justify-between gap-2 py-2"><span className="truncate"><span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary">{t.label}</span>{t.title}</span><b>{toFa(t.n)}</b></li>)}
            {s.top.length === 0 && <li className="py-3 text-muted">داده‌ای وجود ندارد.</li>}
          </ul>
        </div>
        <div className="rounded-3xl border border-border bg-surface p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-extrabold">آخرین فعالیت کاربران</h2><Link href="/admin/activity" className="text-xs text-primary">همه</Link></div>
          <ul className="divide-y divide-border text-sm">
            {s.activities.map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-2 py-2">
                <span><b dir="auto">{a.username || "ناشناس"}</b> · {ACTION[a.action] || a.action} {a.entity && <span className="text-muted">{a.entity}</span>} {a.details && <span className="text-muted" dir="auto">— {a.details.slice(0, 50)}</span>}</span>
                <span className="shrink-0 text-xs text-muted">{formatDate(a.createdAt, true)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
