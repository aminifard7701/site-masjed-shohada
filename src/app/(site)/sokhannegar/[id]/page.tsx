/* eslint-disable @next/next/no-img-element */
import fs from "node:fs";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getArticle } from "@/lib/queries";
import { RichText } from "@/components/RichText";
import { Share } from "@/components/Share";
import { Icon } from "@/components/Icon";
import { ARTICLE_TYPES, formatDate, formatBytes } from "@/lib/format";
import { mediaPath } from "@/lib/media";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getArticle(Number((await params).id));
  return a ? { title: a.title, description: a.description.slice(0, 160), openGraph: { images: a.cover ? [a.cover] : [] } } : { title: "یافت نشد" };
}

export default async function ArticlePage({ params }: Props) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const a = await getArticle(id);
  if (!a) notFound();

  let fileText = "";
  if (a.file && ["txt", "md"].includes(a.file.ext)) {
    try {
      const buf = await fs.promises.readFile(mediaPath(a.file.id, `original.${a.file.ext}`));
      fileText = buf.subarray(0, 300_000).toString("utf8");
    } catch {}
  }
  const isStory = a.type === "story" || a.type === "narration";

  return (
    <article className="mx-auto max-w-3xl px-3 py-8 sm:px-5">
      <nav className="mb-4 text-xs text-muted" aria-label="مسیر">
        <Link href="/" className="hover:text-primary">خانه</Link> / <Link href="/sokhannegar" className="hover:text-primary">سخن‌نگار</Link>
      </nav>
      {a.cover && (
        <div className="mb-6 overflow-hidden rounded-3xl border border-border shadow-xl">
          <img src={a.cover} alt={a.title} className="aspect-video w-full object-cover" />
        </div>
      )}
      <h1 className="text-2xl font-extrabold leading-snug sm:text-4xl">{a.title}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs sm:text-sm">
        <span className="rounded-full bg-gold/20 px-3 py-1 font-bold">{ARTICLE_TYPES[a.type]}</span>
        {a.category && <span className="rounded-full bg-primary/15 px-3 py-1 font-bold text-primary">{a.category}</span>}
        <span className="flex items-center gap-1 text-muted"><Icon name="calendar" className="h-4 w-4" /> {formatDate(a.createdAt)}</span>
      </div>
      {a.description && <p className="mt-5 rounded-2xl border-r-4 border-gold bg-surface p-4 text-muted">{a.description}</p>}

      <div className={`mt-8 ${isStory ? "rounded-3xl border border-border bg-surface p-5 sm:p-10 [&_.prose-fa]:text-[1.15rem] [&_.prose-fa]:leading-[2.4]" : ""}`}>
        {a.body && <RichText text={a.body} />}
        {fileText && <RichText text={fileText} className="mt-6" />}
      </div>

      {a.file && a.file.ext === "pdf" && (
        <div className="mt-8 overflow-hidden rounded-3xl border border-border bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
            <div className="flex items-center gap-2 font-bold"><Icon name="pdf" className="h-5 w-5 text-primary" /> مشاهده کتاب ({formatBytes(a.file.size)})</div>
            <div className="flex gap-2">
              <a href={`/media/${a.file.id}/file`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><Icon name="expand" className="h-4 w-4" /> تمام‌صفحه</a>
              {a.allowDownload && <a href={`/media/${a.file.id}/original?download=1`} className="btn btn-primary btn-sm"><Icon name="download" className="h-4 w-4" /> دانلود</a>}
            </div>
          </div>
          <iframe src={`/media/${a.file.id}/file${a.allowDownload ? "" : "#toolbar=0"}`} title={a.title} className="h-[75vh] w-full bg-white" />
        </div>
      )}

      {a.file && a.file.ext !== "pdf" && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-surface p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-primary"><Icon name="page" /></span>
            <div>
              <div className="font-bold" dir="auto">{a.file.name}</div>
              <div className="text-xs text-muted">{formatBytes(a.file.size)}</div>
            </div>
          </div>
          <div className="flex gap-2">
            {["txt", "md"].includes(a.file.ext) && <a href={`/media/${a.file.id}/file`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">باز کردن</a>}
            {a.allowDownload ? (
              <a href={`/media/${a.file.id}/original?download=1`} className="btn btn-primary btn-sm"><Icon name="download" className="h-4 w-4" /> دانلود فایل</a>
            ) : (
              <span className="text-xs text-muted">دانلود این فایل مجاز نیست</span>
            )}
          </div>
        </div>
      )}

      <div className="mt-8"><Share title={a.title} path={`/sokhannegar/${a.id}`} /></div>
    </article>
  );
}
