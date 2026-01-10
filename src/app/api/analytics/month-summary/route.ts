import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { computeMonthlyTransactions, computeSavingsTotals, fetchUserTransactions } from "@/lib/finance";
import { ensureMonthKey, previousMonthKey } from "@/lib/date";
import { db } from "@/lib/firebase";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const monthKey = ensureMonthKey(request.nextUrl.searchParams.get("monthKey") || undefined);

    const allTransactions = await fetchUserTransactions(user.id);
    const transactions = await computeMonthlyTransactions(user.id, monthKey, allTransactions);

    const summary = transactions.reduce(
      (acc, txn) => {
        if (txn.type === "salary_payment") acc.salaryPaid += txn.amount;
        if (txn.type === "income") acc.additionalIncome += txn.amount;
        if (txn.type === "expense") {
          if (txn.paymentSource?.startsWith("savings:")) {
            acc.expensesFromSavings += txn.amount;
          } else {
            acc.expensesFromAvailable += txn.amount;
          }
        }
        if (txn.type === "savings_deposit") acc.savingsDeposits += txn.amount;
        return acc;
      },
      {
        salaryPaid: 0,
        additionalIncome: 0,
        expensesFromAvailable: 0,
        expensesFromSavings: 0,
        savingsDeposits: 0,
      }
    );

    const savingsFromSalary = transactions
      .filter((txn) => txn.type === "savings_deposit" && !!txn.salaryPaymentId)
      .reduce((sum, txn) => sum + txn.amount, 0);
    const incomeToAvailable = transactions
      .filter((txn) => txn.type === "income" && !txn.incomeDepositToSavingsCategoryId)
      .reduce((sum, txn) => sum + txn.amount, 0);
    const availableBalance = Math.max(summary.salaryPaid + incomeToAvailable - savingsFromSalary, 0);

    const categoriesSnapshot = await db
      .collection("categories")
      .where("userId", "==", user.id)
      .get();
    const categories = categoriesSnapshot.docs.map((doc) => {
      const data = doc.data() as { name?: string; type?: string };
      return { id: doc.id, ...data };
    });
    const categoryMap = new Map(categories.map((cat) => [cat.id, cat.name || "Unnamed"]));

    const spendingByCategory: Array<{ categoryId: string; name: string; total: number }> = [];
    const spendingMap = new Map<string, number>();
    transactions
      .filter((txn) => txn.type === "expense" && txn.expenseCategoryId)
      .forEach((txn) => {
        const key = txn.expenseCategoryId!.toString();
        spendingMap.set(key, (spendingMap.get(key) || 0) + txn.amount);
      });

    spendingMap.forEach((total, key) => {
      spendingByCategory.push({
        categoryId: key,
        name: categoryMap.get(key) || "Unnamed",
        total,
      });
    });

    const prevKey = previousMonthKey(monthKey);
    const previousTransactions = await computeMonthlyTransactions(user.id, prevKey, allTransactions);
    const previousSpending = previousTransactions.reduce((sum, txn) =>
      txn.type === "expense" ? sum + txn.amount : sum,
    0);
    const currentSpending = summary.expensesFromAvailable + summary.expensesFromSavings;

    const savingsTotals = await computeSavingsTotals(user.id, allTransactions);
    const savingsCategories = categories.filter((cat) => cat.type === "savings");
    const savingsByCategory = savingsCategories.map((cat) => ({
      categoryId: cat.id,
      name: cat.name as string,
      total: savingsTotals[cat.id] || 0,
    }));
    const savingsTotal = savingsByCategory.reduce((sum, item) => sum + item.total, 0);

    return NextResponse.json({
      monthKey,
      ...summary,
      availableBalance,
      savingsTotal,
      savingsByCategory,
      comparison: {
        previousMonthKey: prevKey,
        spendingDifference: currentSpending - previousSpending,
      },
      spendingByCategory,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Month summary error", error);
    return NextResponse.json({ message: "Unable to load summary" }, { status: 500 });
  }
}
