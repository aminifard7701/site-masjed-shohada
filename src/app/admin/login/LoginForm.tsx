"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "خطا در ورود");
      router.push(j.next);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="u" className="mb-1 block text-sm font-bold">نام کاربری</label>
        <input id="u" className="input" dir="ltr" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} />
      </div>
      <div>
        <label htmlFor="p" className="mb-1 block text-sm font-bold">رمز عبور</label>
        <input id="p" className="input" dir="ltr" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      {err && <p className="rounded-xl bg-red-500/10 p-2.5 text-center text-sm text-red-600" role="alert">{err}</p>}
      <button className="btn btn-primary w-full py-3" disabled={busy}>{busy ? "در حال ورود..." : "ورود"}</button>
    </form>
  );
}
