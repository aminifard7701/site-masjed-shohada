"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icon";

type Props = {
  children: ReactNode;
  interval?: number;
  aspect?: string; // css aspect-ratio value e.g. "16/9"
  className?: string;
  dots?: boolean;
  arrows?: boolean;
  hold?: boolean; // external pause (e.g. a video is playing)
  label?: string;
  size?: "sm" | "md";
};

export function Slider({ children, interval = 3000, aspect = "16/9", className = "", dots = true, arrows = true, hold = false, label = "اسلایدر", size = "md" }: Props) {
  const items = Children.toArray(children);
  const count = items.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startX = useRef<number | null>(null);
  const moved = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  const go = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);

  useEffect(() => {
    if (count < 2 || paused || hold || dragging) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), interval);
    return () => clearTimeout(t);
  }, [index, count, paused, hold, dragging, interval]);

  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  function down(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest("button,video[controls]")) return;
    startX.current = e.clientX;
    moved.current = false;
    setDragging(true);
    if (e.pointerType === "touch") setPaused(true);
  }
  function move(e: React.PointerEvent) {
    if (startX.current === null) return;
    const d = e.clientX - startX.current;
    if (Math.abs(d) > 8) moved.current = true;
    setDx(d);
  }
  function up() {
    if (startX.current === null) return;
    const w = box.current?.clientWidth || 300;
    if (Math.abs(dx) > Math.min(60, w / 5)) go(index + (dx > 0 ? 1 : -1)); // RTL: swipe right → next
    startX.current = null;
    setDx(0);
    setDragging(false);
    setTimeout(() => setPaused(false), 1200);
  }

  if (!count) return null;
  const btn = size === "sm" ? "h-8 w-8" : "h-10 w-10";

  return (
    <div
      ref={box}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      className={`group relative overflow-hidden select-none ${className}`}
      style={{ aspectRatio: aspect, touchAction: "pan-y" }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={() => dragging && up()}
      onClickCapture={(e) => {
        if (moved.current) {
          e.preventDefault();
          e.stopPropagation();
          moved.current = false;
        }
      }}
      onDragStart={(e) => e.preventDefault()}
    >
      <div
        className="flex h-full w-full"
        style={{
          transform: `translateX(calc(${index * 100}% + ${dx}px))`,
          transition: dragging ? "none" : "transform 0.7s cubic-bezier(0.22, 0.8, 0.2, 1)",
        }}
      >
        {items.map((it, i) => (
          <div key={i} className="h-full w-full shrink-0" aria-hidden={i !== index} aria-roledescription="slide">
            {it}
          </div>
        ))}
      </div>

      {arrows && count > 1 && (
        <>
          <button
            type="button"
            aria-label="قبلی"
            onClick={() => go(index - 1)}
            className={`absolute right-2 top-1/2 z-10 flex -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur transition hover:scale-110 hover:bg-black/70 focus:opacity-100 group-hover:opacity-100 max-sm:opacity-80 ${btn}`}
          >
            <Icon name="chevR" className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="بعدی"
            onClick={() => go(index + 1)}
            className={`absolute left-2 top-1/2 z-10 flex -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur transition hover:scale-110 hover:bg-black/70 focus:opacity-100 group-hover:opacity-100 max-sm:opacity-80 ${btn}`}
          >
            <Icon name="chevL" className="h-5 w-5" />
          </button>
        </>
      )}

      {dots && count > 1 && (
        <div className="absolute inset-x-0 bottom-2 z-10 flex justify-center gap-1.5" dir="ltr">
          {items.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`اسلاید ${i + 1}`}
              onClick={() => go(i)}
              className={`h-1.5 rounded-full transition-all duration-500 ${i === index ? "w-6 bg-white" : "w-1.5 bg-white/50 hover:bg-white/80"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
