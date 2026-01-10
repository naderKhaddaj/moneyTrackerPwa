import { ReactNode } from "react";

export function PageHeader({
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  if (!action) {
    return null;
  }
  return <div className="mb-6 flex justify-end">{action}</div>;
}
