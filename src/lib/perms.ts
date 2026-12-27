export const PERMISSIONS: { key: string; label: string }[] = [
  { key: "panel", label: "ورود به پنل" },
  { key: "addText", label: "افزودن متن" },
  { key: "addArticle", label: "افزودن مقاله" },
  { key: "addStory", label: "افزودن روایت و داستان" },
  { key: "uploadBook", label: "بارگذاری کتاب PDF" },
  { key: "addReport", label: "افزودن گزارش تصویری" },
  { key: "uploadImage", label: "بارگذاری تصویر" },
  { key: "uploadVideo", label: "بارگذاری ویدئو" },
  { key: "addPoster", label: "افزودن پوستر" },
  { key: "publish", label: "انتشار مستقیم" },
  { key: "edit", label: "ویرایش محتوا" },
  { key: "delete", label: "حذف محتوا" },
];

export const ARTICLE_TYPE_PERM: Record<string, string> = {
  text: "addText",
  article: "addArticle",
  narration: "addStory",
  story: "addStory",
  book: "uploadBook",
  file: "addText",
};

export type SessionUser = {
  id: number;
  username: string;
  role: "super" | "member";
  permissions: Record<string, boolean>;
  profileCompleted: boolean;
  firstName: string | null;
  lastName: string | null;
};

export function can(user: SessionUser | null | undefined, perm: string): boolean {
  if (!user) return false;
  if (user.role === "super") return true;
  return !!user.permissions?.panel && !!user.permissions?.[perm];
}
