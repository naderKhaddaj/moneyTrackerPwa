import { CardClient } from "@/components/card/CardClient";
import { applyDueRecurringFees, loadCardOverview } from "@/lib/card";
import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function CardPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const autoCharges = await applyDueRecurringFees(user.id);
  const overview = await loadCardOverview(user.id);

  return <CardClient initialData={{ ...overview, autoCharges }} />;
}
