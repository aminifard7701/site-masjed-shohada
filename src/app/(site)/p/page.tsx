import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/db";
import { menuItems } from "@/db/schema";
import { eq, or } from "drizzle-orm";
import { RichText } from "@/components/RichText";
import { SectionTitle } from "@/components/SectionTitle";
import { getSettings } from "@/lib/settings";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const idNum = /^\d+$/.test(slug) ? Number(slug) : -1;
  const [m] = await db.select().from(menuItems).where(or(eq(menuItems.slug, slug), eq(menuItems.id, idNum))).limit(1);
  return m && m.visible ? m : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await load((await params).slug);
  return { title: m?.title || "یافت نشد" };
}

export default async function MenuPage({ params }: Props) {
  const m = await load((await params).slug);
  if (!m) notFound();
  const s = await getSettings();
  const isContact = m.slug === "contact";
  return (
    <div className="mx-auto max-w-3xl px-3 py-8 sm:px-5">
      <SectionTitle title={m.title} sub={m.description || undefined} icon={m.icon || "page"} />
      <div className="rounded-3xl border border-border bg-surface p-5 sm:p-8">
        {m.content ? <RichText text={m.content} /> : <p className="text-muted">محتوایی برای این صفحه ثبت نشده است.</p>}
        {isContact && (s.contactPhone || s.contactAddress) && (
          <div className="mt-6 space-y-2 border-t border-border pt-5 text-sm">
            {s.contactAddress && <p>نشانی: {s.contactAddress}</p>}
            {s.contactPhone && (
              <p className="flex items-center gap-2"><Icon name="phone" className="h-4 w-4 text-primary" /> <a href={`tel:${s.contactPhone}`} dir="ltr" className="font-bold">{s.contactPhone}</a></p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
