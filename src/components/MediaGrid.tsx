"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "./Icon";

export type GridItem = {
  id: string;
  kind: "image" | "video";
  thumb: string;
  full: string; // image display or video url
  poster: string | null;
  title: string;
  href?: string;
  allowDownload: boolean;
  w: number | null;
  h: number | null;
};

export function MediaGrid({ items, variant }: { items: GridItem[]; variant: "masonry" | "video" }) {
  const [open, setOpen] = useState<number | null>(null);
  const n = items.length;
  const next = useCallback(() => setOpen((v) => (v === null ? v : (v + 1) % n)), [n]);
  const prev = useCallback(() => setOpen((v) => (v === null ? v : (v - 1 + n) % n)), [n]);

  useEffect(() => {
    if (open === null) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowLeft") next();
      if (e.key === "ArrowRight") prev();
    };
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [open, next, prev]);

  const cur = open !== null ? items[open] : null;

  return (
    <>
      {variant === "masonry" ? (
        <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
          {items.map((it, i) => (
            <button
              key={it.id + i}
              onClick={() => setOpen(i)}
              className="fade-up group relative mb-3 block w-full overflow-hidden rounded-2xl border border-border bg-surface2 text-right"
              style={{ "--d": `${(i % 8) * 50}ms`, aspectRatio: it.w && it.h ? `${it.w}/${it.h}` : undefined } as React.CSSProperties}
              aria-label={it.title || "مشاهده تصویر"}
            >
              <img src={it.thumb} alt={it.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
              <span className="absolute inset-0 flex items-end bg-gradient-to-t from-black/70 via-transparent opacity-0 transition group-hover:opacity-100">
                <span className="line-clamp-2 p-3 text-xs font-bold text-white">{it.title}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it, i) => (
            <button key={it.id + i} onClick={() => setOpen(i)} className="fade-up card-lift group overflow-hidden rounded-3xl border border-border bg-surface text-right" style={{ "--d": `${(i % 6) * 60}ms` } as React.CSSProperties}>
              <div className="relative aspect-video bg-black">
                {it.thumb && <img src={it.thumb} alt="" loading="lazy" className="h-full w-full object-cover opacity-90 transition duration-700 group-hover:scale-105" />}
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-black shadow-xl transition group-hover:scale-110"><Icon name="play" fill className="h-6 w-6" /></span>
                </span>
              </div>
              <div className="p-3 font-bold leading-7">{it.title}</div>
            </button>
          ))}
        </div>
      )}

      {cur && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 p-3" style={{ animation: "fadeIn .25s" }} onClick={() => setOpen(null)} role="dialog" aria-modal="true">
          <button onClick={() => setOpen(null)} aria-label="بستن" className="absolute left-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30"><Icon name="close" /></button>
          <div className="flex max-h-full max-w-full flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            {cur.kind === "image" ? (
              <img key={cur.id} src={cur.full} alt={cur.title} className="max-h-[80vh] max-w-full rounded-2xl object-contain" style={{ animation: "fadeIn .35s" }} />
            ) : (
              <video key={cur.id} src={cur.full} poster={cur.poster || undefined} controls autoPlay playsInline controlsList={cur.allowDownload ? undefined : "nodownload"} className="max-h-[80vh] max-w-full rounded-2xl bg-black" />
            )}
            <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-white/85">
              <span>{cur.title}</span>
              {cur.href && <Link href={cur.href} className="btn btn-ghost btn-sm">مشاهده گزارش</Link>}
              {cur.allowDownload && <a href={`/media/${cur.id}/original?download=1`} className="btn btn-primary btn-sm"><Icon name="download" className="h-4 w-4" /> دانلود</a>}
            </div>
          </div>
          {n > 1 && (
            <>
              <button onClick={(e) => { e.stopPropagation(); prev(); }} aria-label="قبلی" className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30"><Icon name="chevR" /></button>
              <button onClick={(e) => { e.stopPropagation(); next(); }} aria-label="بعدی" className="absolute left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30"><Icon name="chevL" /></button>
            </>
          )}
        </div>
      )}
    </>
  );
}
