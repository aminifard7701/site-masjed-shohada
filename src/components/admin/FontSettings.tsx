"use client";

import { useState } from "react";

export function FontSettings() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  async function upload() {
    if (!file) {
      setMessage("ابتدا فایل فونت را انتخاب کنید.");
      setSuccess(false);
      return;
    }

    const ext = file.name.split(".").pop()?.toLowerCase();

    if (!["woff2", "woff", "ttf"].includes(ext || "")) {
      setMessage("فقط فایل‌های WOFF2، WOFF و TTF مجاز هستند.");
      setSuccess(false);
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setMessage("حجم فونت نباید بیشتر از ۱۵ مگابایت باشد.");
      setSuccess(false);
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const form = new FormData();
      form.append("file", file);
      form.append("scope", "font");
      form.append("allowDownload", "1");

      const response = await fetch("/api/admin/upload", {
        method: "POST",
        body: form,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "بارگذاری فونت ناموفق بود.");
      }

      setSuccess(true);
      setMessage("فونت با موفقیت بارگذاری شد.");
      setFile(null);
    } catch (error) {
      setSuccess(false);
      setMessage(
        error instanceof Error
          ? error.message
          : "خطا در بارگذاری فونت"
      );
    }

    setBusy(false);
  }

  return (
    <section className="rounded-3xl border border-border bg-surface p-5 space-y-4">
      <div>
        <h2 className="font-extrabold text-lg">
          مدیریت فونت سایت
        </h2>

        <p className="mt-2 text-sm text-muted">
          فونت دلخواه خود را بارگذاری کنید تا در صفحات سایت استفاده شود.
        </p>
      </div>

      <div className="rounded-xl border border-border p-4 space-y-3">
        <label className="block text-sm font-bold">
          انتخاب فایل فونت
        </label>

        <input
          type="file"
          accept=".woff2,.woff,.ttf"
          className="input"
          onChange={(e) =>
            setFile(e.target.files?.[0] || null)
          }
        />

        {file && (
          <p className="text-sm text-muted">
            فایل انتخاب‌شده: {file.name}
          </p>
        )}

        <button
          type="button"
          onClick={upload}
          disabled={busy || !file}
          className="btn btn-primary w-full"
        >
          {busy ? "در حال بارگذاری..." : "بارگذاری و فعال‌سازی فونت"}
        </button>

        {message && (
          <p
            role="status"
            className={text-sm ${
              success ? "text-emerald-600" : "text-red-600"
            }}
          >
            {message}
          </p>
        )}

        {success && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn btn-ghost w-full"
          >
            بارگذاری مجدد سایت
          </button>
        )}
      </div>

      <div className="rounded-xl bg-surface2 p-4">
        <p className="text-sm font-bold mb-2">
          راهنمای انتخاب فونت
        </p>

        <p className="text-sm text-muted">
          فرمت پیشنهادی WOFF2 است.
          فرمت‌های WOFF و TTF نیز پشتیبانی می‌شوند.
        </p>
      </div>
    </section>
  );
}
