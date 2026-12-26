import { pageUser } from "@/lib/admin-guard";
import { MediaManager } from "@/components/admin/configs";

export default async function Page() {
  const { me } = await pageUser({ perms: ["uploadImage"] });
  return <MediaManager me={me} kind="image" scope="gallery" title="تصاویر" />;
}
