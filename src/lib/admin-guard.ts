import { redirect } from "next/navigation";
import { getUser } from "./auth";
import { can } from "./perms";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { asc } from "drizzle-orm";

export async function pageUser(opts: { super?: boolean; perms?: string[] } = {}) {
  const user = await getUser();
  if (!user) redirect("/admin/login");
  if (opts.super && user.role !== "super") redirect("/admin");
  if (opts.perms && !opts.perms.some((p) => can(user, p))) redirect("/admin");
  return { user, me: { role: user.role, perms: user.permissions } as { role: "super" | "member"; perms: Record<string, boolean> } };
}

export async function allCategories() {
  const rows = await db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id));
  return rows.map((c) => ({ id: c.id, name: c.name }));
}
