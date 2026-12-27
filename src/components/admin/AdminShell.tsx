"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Icon } from "../Icon";
import { Logo } from "../Logo";
import { ThemeToggle } from "../ThemeToggle";

export type NavItem = { href: string; label: string; icon: string };

export function AdminShell({ nav, siteName, logoId, userLabel, roleLabel, children }: { nav: NavItem[]; siteName: string; logoId: string; userLabel: string; roleLabel: string; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-[#0b0f0d] text-white">
      <div className="flex items-center gap-3 border-b border-white/10 p-4">
        <Logo logoId={logoId} className="h-12" />
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold">{siteName}</div>
          <div className="text-xs text-gold2">پنل مدیریت</div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="منوی پنل مدیریت">
        {nav.map((n) => {
          const active = n.href === "/admin" ? path === "/admin" : path.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${active ? "bg-gradient-to-l from-primary to-primary2 font-bold text-pfg shadow-lg" : "text-white/75 hover:bg-white/10 hover:text-white"}`}>
              <Icon name={n.icon} className="h-5 w-5 transition group-hover:scale-110" /> {n.label}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-2 border-t border-white/10 p-3">
        <div className="px-2 text-xs text-white/60">{roleLabel}</div>
        <div className="truncate px-2 text-sm font-bold" dir="auto">{userLabel}</div>
        <div className="flex gap-2">
          <Link href="/" target="_blank" className="btn btn-sm flex-1 bg-white/10 text-white hover:bg-white/20"><Icon name="home" className="h-4 w-4" /> سایت</Link>
          <button onClick={logout} className="btn btn-sm flex-1 bg-red-600/80 text-white hover:bg-red-600"><Icon name="logout" className="h-4 w-4" /> خروج</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-bg lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} style={{ animation: "fadeIn .2s" }} />
          <div className="absolute right-0 top-0 h-full w-72 shadow-2xl" style={{ animation: "slideIn .3s" }}>{sidebar}</div>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <header className="glass sticky top-0 z-30 flex items-center justify-between border-b border-border px-4 py-2.5 lg:px-8">
          <button className="rounded-xl border border-border p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="باز کردن منو"><Icon name="menu" /></button>
          <div className="hidden text-sm text-muted lg:block">خوش آمدید، <b className="text-fg" dir="auto">{userLabel}</b></div>
          <div className="flex items-center gap-2"><ThemeToggle /></div>
        </header>
        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
