import { pageUser } from "@/lib/admin-guard";
import { PostersManager } from "@/components/admin/configs";

export default async function Page() {
  const { me } = await pageUser({ perms: ["addPoster"] });
  return <PostersManager me={me} />;
}
