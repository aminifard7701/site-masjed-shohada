import { pageUser } from "@/lib/admin-guard";
import { MediaManager } from "@/components/admin/configs";

export default async function Page() {
  const { me } = await pageUser();
  return <MediaManager me={me} title="مدیریت رسانه‌ها" />;
}
