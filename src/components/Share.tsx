"use client";

import { useEffect, useState } from "react";
import { Icon, SocialIcon } from "./Icon";

export function Share({ title, path, url }: { title: string; path?: string; url?: string }) {
  const [full, setFull] = useState(url || "");
  const [copied, setCopied] = useState(false);
  const [canNative, setCanNative] = useState(false);

  useEffect(() => {
    setFull(url || window.location.origin + (path || window.location.pathname));
    setCanNative(typeof navigator !== "undefined" && !!navigator.share);
  }, [url, path]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(full);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = full;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const enc = encodeURIComponent(full);
  const t = encodeURIComponent(title);
  const links = [
    { n: "تلگرام", i: "telegram" as const, h: `https://t.me/share/url?url=${enc}&text=${t}`, c: "bg-sky-500" },
    { n: "واتساپ", i: "whatsapp" as const, h: `https://wa.me/?text=${t}%20${enc}`, c: "bg-green-500" },
    { n: "ایتا", i: "telegram" as const, h: `https://eitaa.com/share/url?url=${enc}&text=${t}`, c: "bg-orange-500" },
    { n: "بله", i: "telegram" as const, h: `https://ble.ir/share/?url=${enc}&text=${t}`, c: "bg-teal-500" },
    { n: "ایکس", i: "x" as const, h: `https://twitter.com/intent/tweet?url=${enc}&text=${t}`, c: "bg-neutral-800" },
    { n: "فیس‌بوک", i: "facebook" as const, h: `https://www.facebook.com/sharer/sharer.php?u=${enc}`, c: "bg-blue-600" },
  ];

  return (
    <div className="rounded-3xl border border-border bg-surface p-4">
      <div className="mb-3 flex items-center gap-2 font-bold">
        <Icon name="share" className="h-5 w-5 text-primary" /> اشتراک‌گذاری
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={copy} className="btn btn-ghost btn-sm">
          <Icon name={copied ? "check" : "copy"} className="h-4 w-4" /> {copied ? "کپی شد" : "کپی لینک"}
        </button>
        {canNative && (
          <button onClick={() => navigator.share({ title, url: full }).catch(() => {})} className="btn btn-primary btn-sm">
            <Icon name="share" className="h-4 w-4" /> اشتراک از گوشی
          </button>
        )}
        {links.map((l) => (
          <a key={l.n} href={l.h} target="_blank" rel="noopener noreferrer" title={l.n} aria-label={`اشتراک در ${l.n}`} className={`flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:-translate-y-1 hover:shadow-lg ${l.c}`}>
            <SocialIcon name={l.i} className="h-4 w-4" />
          </a>
        ))}
      </div>
      <input readOnly value={full} dir="ltr" onFocus={(e) => e.currentTarget.select()} className="input mt-3 text-xs text-muted" aria-label="لینک صفحه" />
    </div>
  );
}
