import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { db } from "@/lib/firebase";
import { computeSavingsTotals } from "@/lib/finance";

const LOOKBACK_MONTHS = 3;

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);

    const categoriesSnapshot = await db
      .collection("categories")
      .where("userId", "==", user.id)
      .where("type", "==", "savings")
      .orderBy("createdAt", "asc")
      .get();

    const totals = await computeSavingsTotals(user.id);

    const depositsSnapshot = await db
      .collection("transactions")
      .where("userId", "==", user.id)
      .where("type", "==", "savings_deposit")
      .get();

    const contributionsByCategory: Record<string, Map<string, number>> = {};
    depositsSnapshot.docs.forEach((doc) => {
      const data = doc.data();
      const categoryId = data.savingsCategoryId;
      if (!categoryId) return;
      if (!contributionsByCategory[categoryId]) {
        contributionsByCategory[categoryId] = new Map();
      }
      const monthTotals = contributionsByCategory[categoryId];
      const current = monthTotals.get(data.monthKey) || 0;
      monthTotals.set(data.monthKey, current + data.amount);
    });

    const goals = categoriesSnapshot.docs.map((doc) => {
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
