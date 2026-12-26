import { pageUser, allCategories } from "@/lib/admin-guard";
import { CategoriesManager, MenuManager } from "@/components/admin/configs";
import { db } from "@/db";
import { menuItems } from "@/db/schema";
import { asc } from "drizzle-orm";

export default async function Page() {
  await pageUser({ super: true });
  const cats = await allCategories();
  const menu = await db.select({ id: menuItems.id, title: menuItems.title }).from(menuItems).orderBy(asc(menuItems.sortOrder));
  return (
    <div className="space-y-14">
      <MenuManager items={menu} />
      <CategoriesManager cats={cats} />
    </div>
  );
}
