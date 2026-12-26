import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { ProfileForm } from "@/components/admin/Forms";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "تکمیل مشخصات", robots: { index: false } };

export default async function CompleteProfile() {
  const user = await getUser();
  if (!user) redirect("/admin/login");
  if (user.profileCompleted) redirect("/admin");
  const s = await getSettings();
  return (
    <div className="pattern-bg flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="mb-5 flex flex-col items-center gap-2 text-center">
          <Logo logoId={s.logoMediaId} className="h-20" />
          <h1 className="text-xl font-extrabold">تکمیل مشخصات شخصی</h1>
          <p className="text-sm text-muted">این فرم فقط یک‌بار در اولین ورود نمایش داده می‌شود. پس از ثبت، حساب شما فعال می‌شود.</p>
        </div>
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-2xl"><ProfileForm /></div>
      </div>
    </div>
  );
}
