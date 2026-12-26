import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { can } from "@/lib/perms";
import { AdminShell, type NavItem } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "پنل مدیریت", robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/admin/login");
  if (user.role === "member" && !user.permissions.panel) redirect("/admin/login");
  if (user.role === "member" && !user.profileCompleted) redirect("/admin/complete-profile");
  const s = await getSettings();
  const su = user.role === "super";
  const anyArticle = can(user, "addText") || can(user, "addArticle") || can(user, "addStory") || can(user, "uploadBook");
  const all: (NavItem & { show: boolean })[] = [
    { href: "/admin", label: "داشبورد", icon: "dashboard", show: true },
    { href: "/admin/content", label: "مدیریت محتوا", icon: "list", show: true },
    { href: "/admin/reports", label: "گزارش‌های تصویری", icon: "image", show: can(user, "addReport") },
    { href: "/admin/posters", label: "پوسترهای اطلاعیه", icon: "poster", show: can(user, "addPoster") },
    { href: "/admin/sokhannegar", label: "سخن‌نگار", icon: "pen", show: anyArticle },
    { href: "/admin/images", label: "تصاویر", icon: "image", show: can(user, "uploadImage") },
    { href: "/admin/videos", label: "ویدئوها", icon: "video", show: can(user, "uploadVideo") },
    { href: "/admin/live", label: "پخش زنده", icon: "live", show: su },
    { href: "/admin/categories", label: "دسته‌بندی‌ها و منو", icon: "folder", show: su },
    { href: "/admin/users", label: "مدیریت کاربران", icon: "users", show: su },
    { href: "/admin/media", label: "مدیریت رسانه‌ها", icon: "disk", show: true },
    { href: "/admin/settings", label: "تنظیمات سایت", icon: "settings", show: su },
    { href: "/admin/activity", label: "تاریخچه فعالیت", icon: "history", show: su },
    { href: "/admin/account", label: "حساب من", icon: "lock", show: true },
  ];
  const nav = all.filter((n) => n.show).map(({ href, label, icon }) => ({ href, label, icon }));
  const label = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.username;
  return (
    <AdminShell nav={nav} siteName={s.siteName} logoId={s.logoMediaId} userLabel={label} roleLabel={su ? "مدیر اصلی" : "عضو مدیریت"}>
      {children}
    </AdminShell>
  );
}
