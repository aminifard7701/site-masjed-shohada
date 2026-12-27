import { cache } from "react";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { ensureInit, DEFAULT_SETTINGS } from "./init";

export type SiteSettings = typeof DEFAULT_SETTINGS;

export const getSettings = cache(async (): Promise<SiteSettings> => {
  await ensureInit();
  const rows = await db.select().from(settings);
  const out: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const r of rows) out[r.key] = r.value;
  return out as SiteSettings;
});

export async function setSetting(key: string, value: string) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}
