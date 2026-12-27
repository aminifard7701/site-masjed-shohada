import { db } from "@/db";
import { users, settings, menuItems, categories } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { hashPassword, getSecrets } from "./secrets";

let initPromise: Promise<void> | null = null;

export const DEFAULT_SETTINGS: Record<string, string> = {
  siteName: "مسجد شهداء بندر ماهشهر",
  siteTagline: "پایگاه محتوایی عمومی؛ گزارش‌های تصویری، سخن‌نگار و پخش زنده",
  logoMediaId: "",
  fontMediaId: "",
  fontMediaExt: "",
  compressImages: "1",
  compressVideos: "1",
  footerText: "تمامی حقوق این پایگاه محفوظ است.",
  contactPhone: "",
  contactAddress: "بندر ماهشهر",
};

async function run() {
  getSecrets();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(eq(users.role, "super"));
  if (!n) {
    await db
      .insert(users)
      .values({
        username: process.env.ADMIN_USERNAME || "aminifard7701",
        passwordHash: hashPassword(process.env.ADMIN_PASSWORD || "Am@09359437701"),
        role: "super",
        active: true,
        profileCompleted: true,
        firstName: "مدیر",
        lastName: "اصلی",
      })
      .onConflictDoNothing();
  }
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.insert(settings).values({ key, value }).onConflictDoNothing();
  }
  const [{ m }] = await db.select({ m: sql<number>`count(*)::int` }).from(menuItems);
  if (!m) {
    await db.insert(menuItems).values([
      { title: "تصاویر", description: "گالری تصاویر و گزارش‌های تصویری", href: "/images", icon: "image", sortOrder: 1 },
      { title: "ویدئوها", description: "ویدئوهای منتشرشده", href: "/videos", icon: "video", sortOrder: 2 },
      { title: "سخن‌نگار", description: "کتابخانه متن، مقاله، روایت، داستان و کتاب", href: "/sokhannegar", icon: "pen", sortOrder: 3 },
      { title: "پخش زنده", description: "مشاهده پخش‌های زنده فعال", href: "/live", icon: "live", sortOrder: 4 },
      { title: "مدیریت", description: "ورود به پنل مدیریت", href: "/admin/login", icon: "lock", sortOrder: 5 },
      {
        title: "ارتباط با ما",
        description: "راه‌های ارتباطی با مسجد شهداء بندر ماهشهر",
        content:
          "# ارتباط با ما\n\nاز طریق این صفحه می‌توانید با مسجد شهداء بندر ماهشهر در ارتباط باشید.\n\nنشانی: بندر ماهشهر\n\nاین متن از پنل مدیریت (دسته‌بندی‌ها و منوها) قابل ویرایش است.",
        href: "/p/contact",
        slug: "contact",
        icon: "phone",
        sortOrder: 6,
      },
    ]);
  }
  const [{ c }] = await db.select({ c: sql<number>`count(*)::int` }).from(categories);
  if (!c) {
    await db.insert(categories).values([
      { name: "مراسم و مناسبت‌ها", slug: "events", sortOrder: 1 },
      { name: "فرهنگی و قرآنی", slug: "culture", sortOrder: 2 },
      { name: "خدمات‌رسانی", slug: "services", sortOrder: 3 },
      { name: "عمومی", slug: "general", sortOrder: 4 },
    ]);
  }
}

export function ensureInit(): Promise<void> {
  if (!initPromise) {
    initPromise = run().catch((e) => {
      initPromise = null;
      throw e;
    });
  }
  return initPromise;
}
