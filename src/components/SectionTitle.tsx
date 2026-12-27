import Link from "next/link";
import { Icon } from "./Icon";

export function SectionTitle({ title, sub, href, linkText = "مشاهده همه", icon }: { title: string; sub?: string; href?: string; linkText?: string; icon?: string }) {
  return (
    <div className="mb-5">
      <div className="flex items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          {icon && (
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary2 text-pfg shadow-lg">
              <Icon name={icon} />
            </span>
          )}
          <div>
            <h2 className="text-xl font-extrabold sm:text-2xl">{title}</h2>
            {sub && <p className="text-xs text-muted sm:text-sm">{sub}</p>}
          </div>
        </div>
        {href && (
          <Link href={href} className="group flex shrink-0 items-center gap-1 text-sm font-bold text-primary">
            {linkText} <Icon name="chevL" className="h-4 w-4 transition group-hover:-translate-x-1" />
          </Link>
        )}
      </div>
      <div className="ornament mt-3" />
    </div>
  );
}
