import { SalaryClient } from "@/components/salary/SalaryClient";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/firebase";
import { redirect } from "next/navigation";

export default async function SalaryPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const settingsDoc = await db.collection("salarySettings").doc(user.id).get();
  const salaryAmount = settingsDoc.data()?.salaryAmount ?? 0;
  const currency = settingsDoc.data()?.currency ?? "USD";

  const recentTransactions = await db
    .collection("transactions")
    .where("userId", "==", user.id)
    .get();

  const history = recentTransactions.docs
    .map((doc) => ({
      id: doc.id,
      data: doc.data(),
    }))
    .filter(({ data }) => data.type === "salary_payment")
    .sort((a, b) => new Date(b.data.date).getTime() - new Date(a.data.date).getTime())
    .slice(0, 12)
    .map(({ id, data }) => ({
      _id: id,
      amount: data.amount,
      monthKey: data.monthKey,
      date: data.date,
    }));

  return <SalaryClient initialSettings={{ salaryAmount, currency, history }} />;
}
