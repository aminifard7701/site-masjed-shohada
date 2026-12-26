import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/db";
import { lives } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { LivePlayer, PushToggle } from "@/components/LiveClient";
import { Share } from "@/components/Share";
import { Icon } from "@/components/Icon";
import { LIVE_STATUS, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

async function load(id: number) {
  // Only public columns are selected: stream code / ingest URL never leave the server
  const [l] = await db
    .select({
      id: lives.id, title: lives.title, description: lives.description, scheduledAt: lives.scheduledAt,
      status: lives.status, playbackUrl: lives.playbackUrl, shareLink: lives.shareLink, createdAt: lives.createdAt,
    })
    .from(lives)
    .where(and(eq(lives.id, id), eq(lives.enabled, true)))
    .limit(1);
  return l;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = await load(Number((await params).id));
  return { title: l ? `پخش زنده: ${l.title}` : "یافت نشد" };
}

export default async function WatchLive({ params }: Props) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const l = await load(id);
  if (!l) notFound();
  const canPlay = l.status === "active" && !!l.playbackUrl;
  return (
    <div className="mx-auto max-w-4xl px-3 py-8 sm:px-5">
      <nav className="mb-4 text-xs text-muted"><Link href="/" className="hover:text-primary">خانه</Link> / <Link href="/live" className="hover:text-primary">پخش زنده</Link></nav>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white ${l.status === "active" ? "bg-red-600" : l.status === "scheduled" ? "bg-amber-600" : "bg-neutral-600"}`}>
          {l.status === "active" && <span className="pulse-dot h-2 w-2 rounded-full bg-white" />}
          {LIVE_STATUS[l.status]}
        </span>
        <span className="flex items-center gap-1 text-sm text-muted"><Icon name="calendar" className="h-4 w-4" /> {formatDate(l.scheduledAt || l.createdAt, true)}</span>
      </div>
      <h1 className="mb-5 text-2xl font-extrabold sm:text-4xl">{l.title}</h1>
      {canPlay ? (
        <LivePlayer url={l.playbackUrl!} title={l.title} />
      ) : (
        <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-3xl bg-gradient-to-br from-neutral-900 to-black p-6 text-center text-white">
          <Icon name="live" className="h-14 w-14 text-white/60" />
          <p className="text-lg font-bold">{l.status === "scheduled" ? "این پخش هنوز آغاز نشده است" : l.status === "ended" ? "این پخش زنده پایان یافته است" : "پخش در دسترس نیست"}</p>
          {l.status === "scheduled" && <p className="text-sm text-white/70">زمان شروع: {formatDate(l.scheduledAt, true)}</p>}
        </div>
      )}
      {l.description && <p className="mt-6 whitespace-pre-line rounded-3xl border border-border bg-surface p-5 leading-9">{l.description}</p>}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-border bg-surface p-4">
          <div className="mb-3 flex items-center gap-2 font-bold"><Icon name="bell" className="h-5 w-5 text-primary" /> اعلان پخش‌های زنده</div>
          <PushToggle />
        </div>
        <Share title={l.title} path={`/live/${l.id}`} url={l.shareLink || undefined} />
      </div>
    </div>
  );
}
