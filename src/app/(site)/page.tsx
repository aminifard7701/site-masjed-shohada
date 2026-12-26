/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Slider } from "@/components/Slider";
import { Icon } from "@/components/Icon";
import { SectionTitle } from "@/components/SectionTitle";
import { ReportCardView } from "@/components/ReportCardView";
import { getPosters, getReports, getLives } from "@/lib/queries";
import { toCard } from "@/lib/cards";
import { formatDate, toFa, cropStyle } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [posters, heroReports, galleryReports, activeLives] = await Promise.all([
    getPosters(5),
    getReports({ limit: 5 }),
    getReports({ limit: 8 }),
    getLives(true),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-3 py-5 sm:px-5 sm:py-8">
      {/* 1) Poster slider 1113 x 356 */}
      {posters.length > 0 && (
        <section aria-label="پوسترهای اطلاعیه" className="fade-up">
          <Slider aspect="1113/356" interval={3000} className="rounded-2xl border border-border shadow-xl sm:rounded-3xl" label="پوسترهای اطلاعیه">
            {posters.map((p, i) => {
              const img = <img src={p.src} alt={p.title} loading={i === 0 ? "eager" : "lazy"} draggable={false} className="h-full w-full object-cover" />;
              if (!p.link) return <div key={p.id} className="h-full w-full">{img}</div>;
              const ext = /^https?:\/\//.test(p.link);
              return ext ? (
                <a key={p.id} href={p.link} target="_blank" rel="noopener noreferrer" className="block h-full w-full">{img}</a>
              ) : (
                <Link key={p.id} href={p.link} className="block h-full w-full">{img}</Link>
              );
            })}
          </Slider>
        </section>
      )}

      {/* 2) Report slider 16:9 */}
      {heroReports.length > 0 && (
        <section aria-label="آخرین گزارش‌های تصویری" className="fade-up" style={{ "--d": "120ms" } as React.CSSProperties}>
          <div className="mb-3 flex items-center gap-2">
            <span className="relative flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-gold" />
            </span>
            <h2 className="text-lg font-extrabold sm:text-xl">تازه‌ترین گزارش‌های تصویری</h2>
          </div>
          <Slider aspect="16/9" interval={3000} className="rounded-2xl border border-border bg-black shadow-2xl ring-1 ring-gold/30 sm:rounded-[2rem]" label="گزارش‌های تصویری">
            {heroReports.map((r, i) => {
              const first = r.slides[0];
              const style = cropStyle(r.cropMode);
              return (
                <Link key={r.id} href={`/reports/${r.id}`} className="group relative block h-full w-full overflow-hidden bg-black">
                  {first?.src ? (
                    <img src={first.src} alt={r.title} loading={i === 0 ? "eager" : "lazy"} draggable={false} className="h-full w-full transition duration-[1500ms] group-hover:scale-105" style={style} />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-primary to-black" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4 pb-7 text-white sm:p-8 sm:pb-10">
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-[0.7rem] sm:text-xs">
                      <span className="rounded-full bg-gold px-3 py-0.5 font-bold text-black">گزارش تصویری</span>
                      <span className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 backdrop-blur">
                        <Icon name="calendar" className="h-3.5 w-3.5" /> {formatDate(r.createdAt)}
                      </span>
                      <span className="rounded-full bg-white/15 px-2.5 py-0.5 backdrop-blur">{toFa(r.slides.length)} رسانه</span>
                    </div>
                    <h3 className="line-clamp-2 text-lg font-extrabold leading-snug drop-shadow sm:text-3xl">{r.title}</h3>
                    {r.description && <p className="mt-1 line-clamp-2 hidden max-w-2xl text-sm text-white/80 sm:block">{r.description}</p>}
                    <span className="mt-3 hidden items-center gap-1 text-sm font-bold text-gold2 sm:inline-flex">
                      مشاهده گزارش <Icon name="chevL" className="h-4 w-4 transition group-hover:-translate-x-1" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </Slider>
        </section>
      )}

      {/* 3) Live + Sokhannegar */}
      <section className="grid grid-cols-2 gap-3 sm:gap-5" aria-label="دسترسی سریع">
        <Link href="/live" className="fade-up card-lift group relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-600 via-red-600 to-orange-600 p-4 text-white shadow-xl sm:p-7" style={{ "--d": "100ms" } as React.CSSProperties}>
          <div className="absolute -left-8 -top-8 h-32 w-32 rounded-full bg-white/10 transition duration-700 group-hover:scale-150" />
          <div className="absolute -bottom-10 right-4 h-28 w-28 rounded-full bg-black/10" />
          <div className="relative flex flex-col items-start gap-3">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur transition group-hover:scale-110 group-hover:rotate-6 sm:h-16 sm:w-16">
              <Icon name="live" className="h-8 w-8" />
            </span>
            <div>
              <div className="text-lg font-extrabold sm:text-2xl">پخش زنده</div>
              <div className="mt-1 flex items-center gap-2 text-xs text-white/90 sm:text-sm">
                {activeLives.length ? (
                  <>
                    <span className="pulse-dot inline-block h-2.5 w-2.5 rounded-full bg-white" />
                    {toFa(activeLives.length)} پخش فعال
                  </>
                ) : (
                  "مشاهده برنامه‌ها"
                )}
              </div>
            </div>
          </div>
        </Link>
        <Link href="/sokhannegar" className="fade-up card-lift group relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 via-primary to-teal-600 p-4 text-white shadow-xl sm:p-7" style={{ "--d": "200ms" } as React.CSSProperties}>
          <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-gold/30 transition duration-700 group-hover:scale-150" />
          <div className="absolute -bottom-10 left-4 h-28 w-28 rounded-full bg-black/10" />
          <div className="relative flex flex-col items-start gap-3">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur transition group-hover:scale-110 group-hover:-rotate-6 sm:h-16 sm:w-16">
              <Icon name="pen" className="h-8 w-8" />
            </span>
            <div>
              <div className="text-lg font-extrabold sm:text-2xl">سخن‌نگار</div>
              <div className="mt-1 text-xs text-white/90 sm:text-sm">مقاله، روایت، داستان و کتاب</div>
            </div>
          </div>
        </Link>
      </section>

      {/* 4) Gallery 2 columns */}
      <section aria-label="گالری گزارش‌های تصویری">
        <SectionTitle title="گالری گزارش‌های تصویری" sub="جدیدترین گزارش‌ها از مسجد شهداء" icon="image" />
        {galleryReports.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-10 text-center text-muted">هنوز گزارشی منتشر نشده است.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-6">
            {galleryReports.map((r, i) => (
              <ReportCardView key={r.id} r={toCard(r)} delay={(i % 2) * 80} priority={i < 2} />
            ))}
          </div>
        )}
        {galleryReports.length > 0 && (
          <div className="mt-8 text-center">
            <Link href="/reports" className="btn btn-primary px-8 py-3 text-base">
              مشاهده همه <Icon name="chevL" className="h-4 w-4" />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
