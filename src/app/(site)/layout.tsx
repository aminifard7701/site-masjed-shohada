import type { ReactNode } from "react";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Tracker } from "@/components/Tracker";
import { Logo } from "@/components/Logo";
import { getSettings } from "@/lib/settings";
import { getMenu } from "@/lib/queries";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [s, menu] = await Promise.all([getSettings(), getMenu()]);
  return (
    <div className="pattern-bg flex min-h-screen flex-col">
      <Header siteName={s.siteName} logoId={s.logoMediaId} menu={menu} />
      <main className="flex-1">{children}</main>
      <footer className="mt-16 border-t border-border bg-surface/70">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <Logo logoId={s.logoMediaId} className="h-16" />
            <div>
              <div className="font-extrabold">{s.siteName}</div>
              <p className="mt-1 text-xs leading-6 text-muted">{s.siteTagline}</p>
            </div>
          </div>
          <nav aria-label="پیوندهای سریع">
            <div className="mb-2 font-bold">دسترسی سریع</div>
            <ul className="space-y-1 text-sm text-muted">
              {menu.map((m) => (
                <li key={m.id}>
                  <Link href={m.href} className="hover:text-primary">{m.title}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="text-sm text-muted">
            <div className="mb-2 font-bold text-fg">ارتباط</div>
            {s.contactAddress && <p>{s.contactAddress}</p>}
            {s.contactPhone && (
              <p className="mt-1 flex items-center gap-1">
                <Icon name="phone" className="h-4 w-4" /> <span dir="ltr">{s.contactPhone}</span>
              </p>
            )}
          </div>
        </div>
        <div className="border-t border-border py-4 text-center text-xs text-muted">{s.footerText}</div>
      </footer>
      <Tracker />
    </div>
  );
}
