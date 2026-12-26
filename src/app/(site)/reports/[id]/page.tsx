import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getReport, getRelatedReports } from "@/lib/queries";
import { ReportGallery } from "@/components/ReportGallery";
import { ReportCardView } from "@/components/ReportCardView";
import { Share } from "@/components/Share";
import { Icon } from "@/components/Icon";
import { SectionTitle } from "@/components/SectionTitle";
import { toCard } from "@/lib/cards";
import { formatDate, toFa } from "@/lib/format";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await getReport(Number((await params).id));
  if (!r) return { title: "یافت نشد" };
  return { title: r.title, description: r.description.slice(0, 160), openGraph: { images: r.slides[0]?.src ? [r.slides[0].src] : [] } };
}

export default async function ReportPage({ params }: Props) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const r = await getReport(id);
  if (!r) notFound();
  const related = await getRelatedReports(r.id, r.categoryId);
  const images = r.slides.filter((s) => s.kind === "image").length;
  const videos = r.slides.filter((s) => s.kind === "video").length;

  return (
    <div className="mx-auto max-w-5xl px-3 py-8 sm:px-5">
      <nav className="mb-4 flex items-center gap-1 text-xs text-muted" aria-label="مسیر">
        <Link href="/" className="hover:text-primary">خانه</Link> / <Link href="/reports" className="hover:text-primary">گزارش‌های تصویری</Link>
      </nav>
      <header className="mb-6">
        <h1 className="text-2xl font-extrabold leading-snug sm:text-4xl">{r.title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs sm:text-sm">
          <span className="flex items-center gap-1 rounded-full bg-surface px-3 py-1 ring-1 ring-border"><Icon name="calendar" className="h-4 w-4 text-primary" /> {formatDate(r.createdAt)}</span>
          {r.category && <span className="rounded-full bg-primary/15 px-3 py-1 font-bold text-primary">{r.category}</span>}
          {images > 0 && <span className="rounded-full bg-surface px-3 py-1 ring-1 ring-border">{toFa(images)} تصویر</span>}
          {videos > 0 && <span className="rounded-full bg-surface px-3 py-1 ring-1 ring-border">{toFa(videos)} ویدئو</span>}
        </div>
      </header>

      {r.description && <p className="mb-8 whitespace-pre-line rounded-3xl border border-border bg-surface p-5 leading-9 sm:text-lg">{r.description}</p>}

      <div id="gallery-top" />
      <ReportGallery
        slides={r.slides.map((s) => ({ id: s.id, kind: s.kind, src: s.src, full: s.full, video: s.video, poster: s.poster, caption: s.caption, allowDownload: r.allowDownload, originalName: s.originalName, status: s.status, width: s.width, height: s.height }))}
      />

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-border bg-surface p-4">
          <div className="mb-3 flex items-center gap-2 font-bold"><Icon name="pdf" className="h-5 w-5 text-primary" /> دریافت گزارش</div>
          <p className="mb-3 text-xs text-muted">نسخه PDF کامل شامل عنوان، توضیحات، تاریخ انتشار و تمام تصاویر گزارش.</p>
          <a href={`/api/reports/${r.id}/pdf`} className="btn btn-primary" download>
            <Icon name="download" className="h-4 w-4" /> دانلود PDF گزارش
          </a>
        </div>
        <Share title={r.title} path={`/reports/${r.id}`} />
      </div>

      {related.length > 0 && (
        <section className="mt-14">
          <SectionTitle title="مطالب مرتبط" icon="folder" />
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {related.map((x, i) => (
              <ReportCardView key={x.id} r={toCard(x)} delay={i * 60} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
