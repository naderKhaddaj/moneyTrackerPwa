import { ReactNode } from "react";

export function FormActions({ children }: { children: ReactNode }) {
  return <div className="mt-4 flex gap-2">{children}</div>;
}
