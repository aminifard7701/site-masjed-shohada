import { pageUser } from "@/lib/admin-guard";
import { MediaManager } from "@/components/admin/configs";

export default async function Page() {
  const { me } = await pageUser({ perms: ["uploadVideo"] });
  return <MediaManager me={me} kind="video" scope="gallery" title="ویدئوها" />;
}
