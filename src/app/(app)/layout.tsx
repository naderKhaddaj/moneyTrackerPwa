import { ReactNode } from "react";
import { redirect } from "next/navigation";
import { BottomNav } from "@/components/navigation/BottomNav";
import { DesktopNav } from "@/components/navigation/DesktopNav";
import { getSessionUser } from "@/lib/auth";

export default async function AppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-background">
      <DesktopNav />
      <div className="mx-auto flex min-h-screen flex-col md:max-w-5xl md:px-8">
        <div className="flex-1 pb-24 md:pb-12">
          <main>{children}</main>
        </div>
        <div className="md:hidden">
          <BottomNav />
        </div>
      </div>
    </div>
  );
}
