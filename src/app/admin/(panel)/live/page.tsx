import { pageUser } from "@/lib/admin-guard";
import { LivesManager } from "@/components/admin/configs";

export default async function Page() {
  await pageUser({ super: true });
  return <LivesManager />;
}
