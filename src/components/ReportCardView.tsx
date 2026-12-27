"use client";

import Link from "next/link";
import { useState } from "react";
import { Slider } from "./Slider";
import { Icon } from "./Icon";
import { cropStyle } from "@/lib/format";

export type CardData = {
  id: number;
  title: string;
  description: string;
  date: string;
  cropMode: string;
  category: string | null;
  slides: { id: string; kind: "image" | "video"; src: string; video: string | null; poster: string | null; cropMode: string }[];
};

export function ReportCardView({ r, delay = 0, priority = false }: { r: CardData; delay?: number; priority?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const href = `/reports/${r.id}`;
  return (
    <article className="fade-up card-lift group overflow-hidden rounded-3xl border border-border bg-surface" style={{ "--d": `${delay}ms` } as React.CSSProperties}>
      <div className="relative bg-black">
        {r.slides.length ? (
          <Slider interval={2000} aspect="4/3" hold={playing} dots arrows size="sm" label={`تصاویر گزارش ${r.title}`}>
            {r.slides.map((s, i) => {
              const style = cropStyle(r.cropMode !== "center" ? r.cropMode : s.cropMode);
              return s.kind === "image" ? (
                <Link key={s.id} href={href} className="relative block h-full w-full overflow-hidden" tabIndex={-1}>
                  {style.objectFit === "contain" && <img src={s.src} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-xl" />}
                  <img
                    src={s.src}
                    alt={r.title}
                    loading={priority && i === 0 ? "eager" : "lazy"}
                    draggable={false}
                    className="relative h-full w-full transition duration-700 group-hover:scale-105"
                    style={style}
                  />
                </Link>
              ) : (
                <div key={s.id} className="relative h-full w-full bg-black">
                  {s.video ? (
                    <video
                      src={s.video}
                      poster={s.poster || undefined}
                      controls
                      playsInline
                      preload="none"
                      className="h-full w-full object-contain"
                      onPlay={() => setPlaying(true)}
                      onPause={() => setPlaying(false)}
                      onEnded={() => setPlaying(false)}
                    />
                  ) : (
                    <Link href={href} className="flex h-full w-full items-center justify-center text-sm text-white/80">در حال پردازش ویدئو...</Link>
                  )}
                  <span className="pointer-events-none absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[0.7rem] text-white">
                    <Icon name="video" className="h-3.5 w-3.5" /> ویدئو
                  </span>
                </div>
              );
            })}
          </Slider>
        ) : (
          <div className="flex aspect-[4/3] items-center justify-center bg-gradient-to-br from-primary/30 to-gold/30 text-muted">
            <Icon name="image" className="h-10 w-10" />
          </div>
        )}
        {r.category && (
          <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-black/55 px-2.5 py-0.5 text-[0.7rem] text-white backdrop-blur">{r.category}</span>
        )}
      </div>
      <Link href={href} className="block p-3 sm:p-4">
        <h3 className="line-clamp-2 text-[0.92rem] font-extrabold leading-7 transition-colors group-hover:text-primary sm:text-base">{r.title}</h3>
        {r.description && <p className="mt-1 line-clamp-2 text-[0.72rem] leading-6 text-muted sm:text-[0.8rem]">{r.description}</p>}
        <div className="mt-2 flex items-center gap-1.5 text-[0.7rem] text-muted">
          <Icon name="calendar" className="h-3.5 w-3.5" /> {r.date}
        </div>
      </Link>
    </article>
  );
}
