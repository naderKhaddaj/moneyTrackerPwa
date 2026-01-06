import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { db } from "@/lib/firebase";
import { computeSavingsTotals, fetchUserTransactions } from "@/lib/finance";

const LOOKBACK_MONTHS = 3;

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);

    const categoriesSnapshot = await db.collection("categories").where("userId", "==", user.id).get();
    const savingsCategories = categoriesSnapshot.docs
      .filter((doc) => doc.data().type === "savings")
      .sort((a, b) => {
        const aDate = typeof a.data().createdAt === "string" ? Date.parse(a.data().createdAt) : 0;
        const bDate = typeof b.data().createdAt === "string" ? Date.parse(b.data().createdAt) : 0;
        return aDate - bDate;
      });

    const transactions = await fetchUserTransactions(user.id);
    const totals = await computeSavingsTotals(user.id, transactions);

    const contributionsByCategory: Record<string, Map<string, number>> = {};
    transactions
      .filter((txn) => txn.type === "savings_deposit" && txn.savingsCategoryId)
      .forEach((txn) => {
        const categoryId = txn.savingsCategoryId!;
        if (!contributionsByCategory[categoryId]) {
          contributionsByCategory[categoryId] = new Map();
        }
        const monthTotals = contributionsByCategory[categoryId];
        const current = monthTotals.get(txn.monthKey) || 0;
        monthTotals.set(txn.monthKey, current + txn.amount);
      });

    const goals = savingsCategories.map((doc) => {
      const data = doc.data();
      const categoryId = doc.id;
      const currentAmount = totals[categoryId] || 0;
      const goalAmount = data.goalAmount ?? null;
      const monthTotals = contributionsByCategory[categoryId];

      let averageMonthlyContribution: number | undefined;
      let monthsToGoal: number | undefined;

      if (monthTotals) {
        const sorted = Array.from(monthTotals.entries()).sort((a, b) => (a[0] > b[0] ? -1 : 1));
        const recent = sorted.slice(0, LOOKBACK_MONTHS);
        if (recent.length) {
          const total = recent.reduce((sum, [, value]) => sum + value, 0);
          averageMonthlyContribution = total / recent.length;
        }
      }

      let remainingAmount = 0;
      let progressPercent = 0;
      if (goalAmount && goalAmount > 0) {
        remainingAmount = Math.max(goalAmount - currentAmount, 0);
        progressPercent = Math.min((currentAmount / goalAmount) * 100, 100);
        if (averageMonthlyContribution && averageMonthlyContribution > 0) {
          monthsToGoal = Math.ceil(remainingAmount / averageMonthlyContribution);
        }
      }

      return {
        categoryId,
        name: data.name as string,
        goalAmount,
        currentAmount,
        remainingAmount,
        progressPercent,
        monthsToGoal,
        averageMonthlyContribution,
      };
    });

    return NextResponse.json({ goals });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Savings goals error", error);
    return NextResponse.json({ message: "Unable to load savings goals" }, { status: 500 });
  }
}
