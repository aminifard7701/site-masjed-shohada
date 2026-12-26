import { PasswordForm } from "@/components/admin/Forms";

export default function AccountPage() {
  return (
    <div>
      <h1 className="mb-5 text-2xl font-extrabold">حساب من</h1>
      <div className="rounded-3xl border border-border bg-surface p-5">
        <h2 className="mb-4 font-extrabold">تغییر رمز عبور</h2>
        <PasswordForm />
      </div>
    </div>
  );
}
