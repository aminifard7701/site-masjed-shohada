import { pageUser, allCategories } from "@/lib/admin-guard";
import { ReportsManager } from "@/components/admin/configs";

export default async function Page() {
  const { me } = await pageUser({ perms: ["addReport", "edit", "delete"] });
  return <ReportsManager me={me} cats={await allCategories()} />;
}
