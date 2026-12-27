import type { ReactNode } from "react";

// Re-mounted on every navigation → smooth page transition
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
