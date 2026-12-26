import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { LoginForm } from "./LoginForm";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "ورود به پنل مدیریت", robots: { index: false } };

export default async function LoginPage() {
  const user = await getUser();
  if (user) redirect(user.profileCompleted || user.role === "super" ? "/admin" : "/admin/complete-profile");
  const s = await getSettings();
  return (
    <div className="pattern-bg relative flex min-h-screen items-center justify-center p-4">
      <div className="absolute left-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Logo logoId={s.logoMediaId} className="h-24" />
          <h1 className="text-xl font-extrabold"><span className="gold-text">{s.siteName}</span></h1>
        </div>
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-2xl">
          <LoginForm />
        </div>
        <p className="mt-4 text-center text-sm"><Link href="/" className="text-muted hover:text-primary">بازگشت به سایت</Link></p>
      </div>
    </div>
  );
}
