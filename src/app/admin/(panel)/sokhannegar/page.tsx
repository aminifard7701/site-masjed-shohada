import { pageUser, allCategories } from "@/lib/admin-guard";
import { ArticlesManager } from "@/components/admin/configs";

export default async function Page() {
  const { me } = await pageUser({ perms: ["addText", "addArticle", "addStory", "uploadBook"] });
  return <ArticlesManager me={me} cats={await allCategories()} />;
}
