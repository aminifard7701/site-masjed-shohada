"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "./Icon";

export type GSlide = {
  id: string;
  kind: "image" | "video";
  src: string;
  full: string;
  video: string | null;
  poster: string | null;
  caption: string;
  allowDownload: boolean;
  originalName: string;
  status: string;
  width: number | null;
  height: number | null;
};

function Viewer({ s, big = false }: { s: GSlide; big?: boolean }) {
  if (s.kind === "video") {
    return s.video ? (
      <video key={s.id} src={s.video} poster={s.poster || undefined} controls playsInline preload="metadata" controlsList={s.allowDownload ? undefined : "nodownload"} className={`mx-auto w-full rounded-2xl bg-black ${big ? "max-h-[80vh]" : "max-h-[70vh]"}`} />
    ) : (
      <div className="flex aspect-video items-center justify-center rounded-2xl bg-black/80 text-white/80">ویدئو در حال پردازش است...</div>
    );
  }
  return <img key={s.id} src={s.full} alt={s.caption || "تصویر گزارش"} draggable={false} className={`mx-auto w-auto max-w-full rounded-2xl object-contain ${big ? "max-h-[82vh]" : "max-h-[70vh]"}`} style={{ animation: "fadeIn .4s" }} />;
}

export function ReportGallery({ slides }: { slides: GSlide[] }) {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const n = slides.length;
  const next = useCallback(() => setI((v) => (v + 1) % n), [n]);
  const prev = useCallback(() => setI((v) => (v - 1 + n) % n), [n]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowLeft") next();
      if (e.key === "ArrowRight") prev();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, next, prev]);

  if (!n) return null;
  const s = slides[i];

  const actions = (x: GSlide) => (
    <div className="flex flex-wrap items-center gap-2">
      {x.kind === "image" && (
        <a href={x.full} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
          <Icon name="eye" className="h-4 w-4" /> نمایش بزرگ
        </a>
      )}
      {x.allowDownload && (
        <>
          {x.kind === "image" && (
            <a href={`/media/${x.id}/original`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
              <Icon name="image" className="h-4 w-4" /> نسخه اصلی
            </a>
          )}
          <a href={`/media/${x.id}/original?download=1`} className="btn btn-primary btn-sm">
            <Icon name="download" className="h-4 w-4" /> دانلود
          </a>
        </>
      )}
    </div>
  );

  return (
    <div>
      <div className="relative overflow-hidden rounded-3xl border border-border bg-surface2 p-2 sm:p-4">
        <div className="relative cursor-zoom-in" onClick={() => s.kind === "image" && setOpen(true)}>
          <Viewer s={s} />
        </div>
        {n > 1 && (
          <>
            <button onClick={prev} aria-label="قبلی" className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition hover:scale-110">
              <Icon name="chevR" />
            </button>
            <button onClick={next} aria-label="بعدی" className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition hover:scale-110">
              <Icon name="chevL" />
            </button>
          </>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="text-sm text-muted">
            {s.caption || (s.kind === "video" ? "ویدئو" : "تصویر")} · {i + 1} از {n}
          </div>
          {actions(s)}
        </div>
      </div>

      {n > 1 && (
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
          {slides.map((x, idx) => (
            <button
              key={x.id}
              onClick={() => {
                setI(idx);
                window.scrollTo({ top: Math.max(0, (document.getElementById("gallery-top")?.offsetTop || 0) - 80), behavior: "smooth" });
              }}
              aria-label={`نمایش مورد ${idx + 1}`}
              className={`group relative aspect-square overflow-hidden rounded-2xl border-2 bg-black transition ${idx === i ? "border-gold scale-95" : "border-transparent hover:-translate-y-1"}`}
            >
              {x.src ? <img src={x.src} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" /> : <span className="flex h-full items-center justify-center text-white"><Icon name="video" /></span>}
              {x.kind === "video" && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-white">
                  <Icon name="play" fill className="h-8 w-8" />
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {open && s.kind === "image" && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 p-3" style={{ animation: "fadeIn .25s" }} onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label="نمایش تصویر بزرگ">
          <button onClick={() => setOpen(false)} aria-label="بستن" className="absolute left-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30">
            <Icon name="close" />
          </button>
          <div onClick={(e) => e.stopPropagation()} className="relative flex max-h-full max-w-full flex-col items-center gap-3">
            <Viewer s={s} big />
            <div className="flex items-center gap-3 text-sm text-white/80">
              <span>{s.caption}</span>
              <span>
                {i + 1} / {n}
              </span>
              {s.allowDownload && (
                <a href={`/media/${s.id}/original?download=1`} className="btn btn-primary btn-sm">
                  <Icon name="download" className="h-4 w-4" /> دانلود
                </a>
              )}
            </div>
          </div>
          {n > 1 && (
            <>
              <button onClick={(e) => { e.stopPropagation(); prev(); }} aria-label="قبلی" className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30">
                <Icon name="chevR" />
              </button>
              <button onClick={(e) => { e.stopPropagation(); next(); }} aria-label="بعدی" className="absolute left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30">
                <Icon name="chevL" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
