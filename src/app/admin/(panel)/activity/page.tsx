import { desc } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";
import { pageUser } from "@/lib/admin-guard";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  await pageUser({ super: true });
  const rows = await db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(200);
  return (
    <div>
      <h1 className="mb-5 text-2xl font-extrabold">تاریخچه فعالیت</h1>
      <div className="overflow-x-auto rounded-3xl border border-border bg-surface">
        <table className="w-full min-w-[600px] text-right text-sm">
          <thead className="bg-surface2 text-xs text-muted"><tr><th className="p-3">زمان</th><th className="p-3">کاربر</th><th className="p-3">عملیات</th><th className="p-3">مورد</th><th className="p-3">جزئیات</th><th className="p-3">IP</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="p-3 text-xs">{formatDate(r.createdAt, true)}</td>
                <td className="p-3" dir="auto">{r.username || "—"}</td>
                <td className="p-3">{r.action}</td>
                <td className="p-3">{r.entity} {r.entityId}</td>
                <td className="p-3 text-xs text-muted" dir="auto">{r.details}</td>
                <td className="p-3 text-xs" dir="ltr">{r.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
