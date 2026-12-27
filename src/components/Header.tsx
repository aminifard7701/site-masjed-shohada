"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

type MenuItem = { id: number; title: string; description: string; icon: string; href: string; children: { id: number; title: string; href: string }[] };
type Hit = { type: string; title: string; href: string; sub?: string };

export function Header({ siteName, logoId, menu }: { siteName: string; logoId: string; menu: MenuItem[] }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [loading, setLoading] = useState(false);
  const path = usePathname();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [path]);

  useEffect(() => {
    document.body.style.overflow = menuOpen || searchOpen ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen, searchOpen]);

  useEffect(() => {
    if (searchOpen) setTimeout(() => input.current?.focus(), 50);
  }, [searchOpen]);

  useEffect(() => {
    if (q.trim().length < 2) {
      setHits(null);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`);
        setHits((await r.json()).hits);
      } catch {
        setHits([]);
      }
      setLoading(false);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <>
      <header className="glass sticky top-0 z-40 border-b border-border/70">
        <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2 sm:px-5">
          <div className="justify-self-start">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="منوی دسته‌بندی‌ها"
              aria-expanded={menuOpen}
              className="group flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-surface text-fg transition hover:border-primary hover:text-primary"
            >
              <Icon name="menu" className="h-6 w-6 transition group-hover:scale-110" />
            </button>
          </div>

          <Link href="/" className="flex items-center gap-3 justify-self-center" aria-label={siteName}>
            <Logo logoId={logoId} className="h-11 sm:h-12" />
            <span className="hidden text-[0.95rem] font-extrabold leading-tight sm:block">
              <span className="gold-text">{siteName}</span>
            </span>
          </Link>

          <div className="flex items-center gap-2 justify-self-end">
            <ThemeToggle className="max-sm:hidden" />
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="جست‌وجو"
              className="group flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-surface text-fg transition hover:border-primary hover:text-primary"
            >
              <Icon name="search" className="h-6 w-6 transition group-hover:scale-110" />
            </button>
          </div>
        </div>
        <div className="px-4 pb-1.5 text-center text-[0.82rem] font-extrabold sm:hidden">
          <span className="gold-text">{siteName}</span>
        </div>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" style={{ animation: "fadeIn .25s" }} onClick={() => setMenuOpen(false)} />
          <aside
            className="absolute right-0 top-0 flex h-full w-[86%] max-w-sm flex-col border-l border-border bg-bg shadow-2xl"
            style={{ animation: "slideIn .35s cubic-bezier(.2,.8,.2,1)" }}
            aria-label="منوی دسته‌بندی‌ها"
          >
            <div className="flex items-center justify-between border-b border-border p-4">
              <div className="flex items-center gap-3">
                <Logo logoId={logoId} className="h-12" />
                <div>
                  <div className="text-sm font-extrabold">{siteName}</div>
                  <div className="text-xs text-muted">دسته‌بندی‌ها</div>
                </div>
              </div>
              <button onClick={() => setMenuOpen(false)} aria-label="بستن" className="flex h-10 w-10 items-center justify-center rounded-full border border-border hover:rotate-90 hover:text-primary" style={{ transition: "transform .3s" }}>
                <Icon name="close" />
              </button>
            </div>
            <nav className="flex-1 space-y-2 overflow-y-auto p-4">
              {menu.map((m, i) => (
                <div key={m.id} className="fade-up" style={{ "--d": `${i * 60}ms` } as React.CSSProperties}>
                  <Link href={m.href} className="group flex items-center gap-3 rounded-2xl border border-transparent p-3 transition hover:border-primary/40 hover:bg-surface">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary2 text-pfg shadow-md transition group-hover:scale-110 group-hover:-rotate-6">
                      <Icon name={m.icon} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{m.title}</span>
                      {m.description && <span className="line-clamp-1 block text-xs text-muted">{m.description}</span>}
                    </span>
                    <Icon name="chevL" className="h-4 w-4 text-muted transition group-hover:-translate-x-1" />
                  </Link>
                  {m.children.length > 0 && (
                    <div className="mr-8 mt-1 space-y-1 border-r-2 border-gold/40 pr-3">
                      {m.children.map((c) => (
                        <Link key={c.id} href={c.href} className="block rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-surface hover:text-primary">
                          {c.title}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </nav>
            <div className="flex items-center justify-between border-t border-border p-4">
              <span className="text-xs text-muted">حالت نمایش</span>
              <ThemeToggle />
            </div>
          </aside>
        </div>
      )}

      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[8vh]">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" style={{ animation: "fadeIn .25s" }} onClick={() => setSearchOpen(false)} />
          <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-border bg-bg shadow-2xl" style={{ animation: "pageIn .35s" }}>
            <div className="flex items-center gap-2 border-b border-border p-3">
              <Icon name="search" className="mr-1 h-5 w-5 text-muted" />
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="جست‌وجو در گزارش‌ها، سخن‌نگار و پخش‌های زنده..."
                className="flex-1 bg-transparent py-2 outline-none"
                aria-label="عبارت جست‌وجو"
              />
              <button onClick={() => setSearchOpen(false)} aria-label="بستن" className="rounded-full p-2 hover:bg-surface">
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-2">
              {loading && <p className="p-4 text-center text-sm text-muted">در حال جست‌وجو...</p>}
              {!loading && hits === null && <p className="p-4 text-center text-sm text-muted">حداقل دو حرف وارد کنید.</p>}
              {!loading && hits?.length === 0 && <p className="p-4 text-center text-sm text-muted">نتیجه‌ای یافت نشد.</p>}
              {hits?.map((h, i) => (
                <Link key={i} href={h.href} className="flex items-center gap-3 rounded-xl p-3 hover:bg-surface">
                  <span className="rounded-lg bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">{h.type}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{h.title}</span>
                    {h.sub && <span className="block truncate text-xs text-muted">{h.sub}</span>}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
