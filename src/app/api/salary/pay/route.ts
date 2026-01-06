import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { salaryPaySchema } from "@/lib/validators";
import { computeMonthlyAvailable, ensureRolloverCategory } from "@/lib/finance";
import { finalDayFromMonthKey, getMonthKey, previousMonthKey } from "@/lib/date";
import { db } from "@/lib/firebase";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const payload = salaryPaySchema.parse(await request.json());
    const date = payload.date ? new Date(payload.date) : new Date();
    const requestedMonthKey = payload.monthKey || getMonthKey(date);
    const derivedMonth = getMonthKey(date);

    if (derivedMonth !== requestedMonthKey) {
      return NextResponse.json({ message: "Month key does not match date" }, { status: 400 });
    }

    const settingsDoc = await db.collection("salarySettings").doc(user.id).get();
    const settings = settingsDoc.data();
    if (!settings || (settings.salaryAmount ?? 0) <= 0) {
      return NextResponse.json({ message: "Set your salary before marking as paid" }, { status: 400 });
    }

    const salaryAmount = payload.salaryAmountUsed ?? settings.salaryAmount;

    const existing = await db
      .collection("transactions")
      .where("userId", "==", user.id)
      .where("monthKey", "==", requestedMonthKey)
      .where("type", "==", "salary_payment")
      .limit(1)
      .get();

    if (!existing.empty) {
      return NextResponse.json({ message: "Salary already recorded for this month" }, { status: 400 });
    }

    const splits = payload.savingSplits ?? [];
    const totalSplit = splits.reduce((sum, split) => sum + split.amount, 0);
    if (totalSplit > salaryAmount) {
      return NextResponse.json({ message: "Savings plan exceeds salary amount" }, { status: 400 });
    }

    const prevMonthKey = previousMonthKey(requestedMonthKey);
    const previousAvailable = await computeMonthlyAvailable(user.id, prevMonthKey);

    if (previousAvailable > 0) {
      const alreadyRolled = await db
        .collection("transactions")
        .where("userId", "==", user.id)
        .where("type", "==", "savings_deposit")
        .where("rolloverFromMonthKey", "==", prevMonthKey)
        .limit(1)
        .get();

      if (alreadyRolled.empty) {
        const rolloverCategoryId = await ensureRolloverCategory(user.id);
        await db.collection("transactions").add({
          userId: user.id,
          type: "savings_deposit",
          amount: previousAvailable,
          date: finalDayFromMonthKey(prevMonthKey).toISOString(),
          monthKey: prevMonthKey,
          depositSource: "available",
          savingsCategoryId: rolloverCategoryId,
          note: `Rollover from ${prevMonthKey}`,
          rolloverFromMonthKey: prevMonthKey,
          createdAt: new Date().toISOString(),
        });
      }
    }

    // Validate savings categories in splits
    for (const split of splits) {
      const categoryDoc = await db.collection("categories").doc(split.savingsCategoryId).get();
      if (!categoryDoc.exists || categoryDoc.data()?.userId !== user.id || categoryDoc.data()?.type !== "savings") {
        return NextResponse.json({ message: "Invalid savings category in splits" }, { status: 400 });
      }
    }

    const isoDate = date.toISOString();
    const salaryDoc = await db.collection("transactions").add({
      userId: user.id,
      type: "salary_payment",
      amount: salaryAmount,
      date: isoDate,
      monthKey: requestedMonthKey,
      salarySettingAmount: settings.salaryAmount,
      note: "Salary paid",
      createdAt: new Date().toISOString(),
    });

    if (splits.length > 0) {
      const batch = db.batch();
      splits.forEach((split) => {
        const docRef = db.collection("transactions").doc();
        batch.set(docRef, {
          userId: user.id,
          type: "savings_deposit",
          amount: split.amount,
          date: isoDate,
          monthKey: requestedMonthKey,
          savingsCategoryId: split.savingsCategoryId,
          depositSource: "available",
          note: split.note,
          createdAt: new Date().toISOString(),
        });
      });
      await batch.commit();
    }

    return NextResponse.json({ success: true, transactionId: salaryDoc.id });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues?.[0]?.message || "Invalid payload" }, { status: 400 });
    }

    console.error("Salary pay error", error);
    return NextResponse.json({ message: "Unable to mark salary as paid" }, { status: 500 });
  }
}
