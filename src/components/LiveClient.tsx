"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

function b64ToUint8(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

type State = "loading" | "unsupported" | "denied" | "on" | "off";

export function PushToggle({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<State>("loading");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setState("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setState("denied");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const sub = await reg.pushManager.getSubscription();
        setState(sub && Notification.permission === "granted" ? "on" : "off");
      } catch {
        setState("unsupported");
      }
    })();
  }, []);

  async function enable() {
    setBusy(true);
    setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState(perm === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const { key } = await (await fetch("/api/push/key")).json();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(key) });
      const res = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      if (!res.ok) throw new Error();
      setState("on");
      setMsg("اعلان پخش زنده فعال شد.");
    } catch {
      setMsg("فعال‌سازی اعلان انجام نشد. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState("off");
      setMsg("اعلان پخش زنده غیرفعال شد.");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return null;
  if (state === "unsupported")
    return <p className="rounded-xl bg-surface2 px-3 py-2 text-xs text-muted">مرورگر یا دستگاه شما از اعلان (Push Notification) پشتیبانی نمی‌کند. در iOS ابتدا سایت را به «صفحه اصلی» اضافه کنید.</p>;
  if (state === "denied")
    return <p className="rounded-xl bg-surface2 px-3 py-2 text-xs text-muted">اجازه اعلان در مرورگر مسدود است. از تنظیمات مرورگر، اعلان این سایت را مجاز کنید.</p>;

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        onClick={state === "on" ? disable : enable}
        disabled={busy}
        aria-pressed={state === "on"}
        className={`btn ${state === "on" ? "btn-primary" : "btn-ghost"} ${compact ? "btn-sm" : ""}`}
      >
        <Icon name={state === "on" ? "bell" : "bellOff"} className="h-5 w-5" />
        {state === "on" ? "اعلان پخش زنده فعال است (غیرفعال‌سازی)" : "فعال‌سازی اعلان پخش زنده"}
      </button>
      {msg && <span className="text-xs text-muted">{msg}</span>}
    </div>
  );
}

export function LivePlayer({ url, title }: { url: string; title: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const isHls = /\.m3u8(\?|$)/i.test(url);
  const isFile = /\.(mp4|webm|ogg)(\?|$)/i.test(url);

  useEffect(() => {
    if (!isHls || !ref.current) return;
    const video = ref.current;
    let hls: { destroy: () => void } | null = null;
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = url;
    } else {
      import("hls.js").then(({ default: Hls }) => {
        if (Hls.isSupported()) {
          const h = new Hls({ lowLatencyMode: true });
          h.loadSource(url);
          h.attachMedia(video);
          hls = h;
        }
      });
    }
    return () => hls?.destroy();
  }, [url, isHls]);

  if (isHls || isFile)
    return <video ref={ref} src={isFile ? url : undefined} controls autoPlay playsInline className="aspect-video w-full rounded-3xl bg-black" title={title} />;
  return <iframe src={url} title={title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="no-referrer" className="aspect-video w-full rounded-3xl bg-black" />;
}

export function MiniShare({ path, title }: { path: string; title: string }) {
  const [ok, setOk] = useState(false);
  async function go() {
    const url = location.origin + path;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      setOk(true);
      setTimeout(() => setOk(false), 1800);
    } catch {}
  }
  return (
    <button onClick={go} className="btn btn-ghost btn-sm" aria-label="اشتراک‌گذاری پخش">
      <Icon name={ok ? "check" : "share"} className="h-4 w-4" /> {ok ? "کپی شد" : "اشتراک"}
    </button>
  );
}
