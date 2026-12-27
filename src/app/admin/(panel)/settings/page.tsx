import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { SettingsForm } from "@/components/admin/Forms";
import { FontSettings } from "@/components/admin/FontSettings";

export default async function SettingsPage() {
  const u = await getUser();
  if (u?.role !== "super") redirect("/admin");
  return (
    <div>
      <h1 className="mb-5 text-2xl font-extrabold">تنظیمات سایت</h1>
      <SettingsForm />
      <div className="mt-6">
        <FontSettings />
      </div>
    </div>
  );
}
