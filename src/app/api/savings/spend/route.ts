import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { savingsSpendSchema } from "@/lib/validators";
import { getMonthKey } from "@/lib/date";
import { ensureSavingsWithdrawalAllowed, getSavingsBalance } from "@/lib/finance";
import { db } from "@/lib/firebase";
import { ZodError } from "zod";
import { omitUndefinedValues } from "@/lib/firestore-utils";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const payload = savingsSpendSchema.parse(await request.json());
    const date = payload.date ? new Date(payload.date) : new Date();
    const monthKey = getMonthKey(date);

    const savingsDoc = await db.collection("categories").doc(payload.savingsCategoryId).get();
    if (!savingsDoc.exists || savingsDoc.data()?.userId !== user.id || savingsDoc.data()?.type !== "savings") {
      return NextResponse.json({ message: "Savings category not found" }, { status: 400 });
    }

    const expenseDoc = await db.collection("categories").doc(payload.expenseCategoryId).get();
    if (!expenseDoc.exists || expenseDoc.data()?.userId !== user.id || expenseDoc.data()?.type !== "expense") {
      return NextResponse.json({ message: "Expense category not found" }, { status: 400 });
    }

    const balance = await getSavingsBalance(user.id, savingsDoc.id);
    ensureSavingsWithdrawalAllowed(balance, payload.amount);

    const docRef = await db.collection("transactions").add(
      omitUndefinedValues({
        userId: user.id,
        type: "expense",
        amount: payload.amount,
        date: date.toISOString(),
        monthKey,
        note: payload.note,
        expenseCategoryId: payload.expenseCategoryId,
        paymentSource: `savings:${payload.savingsCategoryId}`,
        savingsCategoryId: payload.savingsCategoryId,
        createdAt: new Date().toISOString(),
      })
    );

    return NextResponse.json({ _id: docRef.id });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues?.[0]?.message || "Invalid payload" }, { status: 400 });
    }

    console.error("Spend from savings error", error);
    return NextResponse.json({ message: "Unable to spend from savings" }, { status: 500 });
  }
}
