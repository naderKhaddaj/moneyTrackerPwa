import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { db } from "@/lib/firebase";
import { updateTransactionSchema } from "@/lib/validators";
import { getMonthKey } from "@/lib/date";
import { ensureSavingsWithdrawalAllowed, getSavingsBalance } from "@/lib/finance";
import { omitUndefinedValues } from "@/lib/firestore-utils";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireSessionUser(request);
    const docRef = db.collection("transactions").doc(params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists || snapshot.data()?.userId !== user.id) {
      return NextResponse.json({ message: "Transaction not found" }, { status: 404 });
    }

    if (snapshot.data()?.type === "salary_payment") {
      return NextResponse.json({ message: "Salary payments cannot be deleted" }, { status: 400 });
    }

    await docRef.delete();
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Transaction DELETE error", error);
    return NextResponse.json({ message: "Unable to delete transaction" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireSessionUser(request);
    const payload = updateTransactionSchema.parse(await request.json());
    const docRef = db.collection("transactions").doc(params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists || snapshot.data()?.userId !== user.id) {
      return NextResponse.json({ message: "Transaction not found" }, { status: 404 });
    }

    const existing = snapshot.data();
    if (!existing) {
      return NextResponse.json({ message: "Transaction not found" }, { status: 404 });
    }

    if (existing.type === "income") {
      const amount = payload.amount ?? existing.amount;
      const date = payload.date ? new Date(payload.date) : new Date(existing.date);
      const updates: Record<string, unknown> = {
        amount,
        note: payload.note,
        incomeSource: payload.incomeSource ?? existing.incomeSource,
        updatedAt: new Date().toISOString(),
      };

      if (payload.date) {
        updates.date = date.toISOString();
        updates.monthKey = getMonthKey(date);
      }

      const depositCategoryId: string | null =
        payload.depositToSavingsCategoryId === undefined
          ? existing.incomeDepositToSavingsCategoryId ?? null
          : payload.depositToSavingsCategoryId || null;

      if (depositCategoryId) {
        const savingsDoc = await db.collection("categories").doc(depositCategoryId).get();
        if (!savingsDoc.exists || savingsDoc.data()?.userId !== user.id || savingsDoc.data()?.type !== "savings") {
          return NextResponse.json({ message: "Savings category not found" }, { status: 400 });
        }
      }

      updates.incomeDepositToSavingsCategoryId = depositCategoryId;
      await docRef.update(omitUndefinedValues(updates));

      const depositsSnapshot = await db
        .collection("transactions")
        .where("incomeTransactionId", "==", docRef.id)
        .get();
      const relatedDeposit = depositsSnapshot.docs[0];
      const depositData = omitUndefinedValues({
        userId: user.id,
        type: "savings_deposit",
        amount,
        date: date.toISOString(),
        monthKey: getMonthKey(date),
        savingsCategoryId: depositCategoryId || undefined,
        depositSource: "available",
        note: payload.note ?? relatedDeposit?.data()?.note ?? existing.note,
        incomeTransactionId: docRef.id,
        createdAt: relatedDeposit?.data()?.createdAt || new Date().toISOString(),
      });

      if (depositCategoryId) {
        if (relatedDeposit) {
          await relatedDeposit.ref.update(depositData);
        } else {
          await db.collection("transactions").add(depositData);
        }
      } else if (relatedDeposit) {
        await relatedDeposit.ref.delete();
      }

      return NextResponse.json({ success: true });
    }

    if (existing.type !== "expense") {
      return NextResponse.json({ message: "Only expenses can be updated" }, { status: 400 });
    }

    const amount = payload.amount ?? existing.amount;
    const date = payload.date ? new Date(payload.date) : new Date(existing.date);
    const expenseCategoryId = payload.expenseCategoryId ?? existing.expenseCategoryId;

    if (!expenseCategoryId) {
      return NextResponse.json({ message: "Expense category required" }, { status: 400 });
    }

    const expenseDoc = await db.collection("categories").doc(expenseCategoryId).get();
    if (!expenseDoc.exists || expenseDoc.data()?.userId !== user.id || expenseDoc.data()?.type !== "expense") {
      return NextResponse.json({ message: "Expense category not found" }, { status: 400 });
    }

    let paymentSource = payload.paymentSource ?? existing.paymentSource ?? "available";
    let savingsCategoryId = payload.savingsCategoryId ?? existing.savingsCategoryId ?? undefined;

    if (paymentSource.startsWith("savings:")) {
      const [, id] = paymentSource.split(":");
      savingsCategoryId = id;
    }

    if (savingsCategoryId && !paymentSource.startsWith("savings:")) {
      paymentSource = `savings:${savingsCategoryId}`;
    }

    const updates: Record<string, unknown> = {
      amount,
      expenseCategoryId,
      paymentSource,
      note: payload.note,
      updatedAt: new Date().toISOString(),
    };

    if (payload.date) {
      updates.date = date.toISOString();
      updates.monthKey = getMonthKey(date);
    }

    if (paymentSource.startsWith("savings:")) {
      if (!savingsCategoryId) {
        return NextResponse.json({ message: "Savings category required" }, { status: 400 });
      }

      const savingsDoc = await db.collection("categories").doc(savingsCategoryId).get();
      if (!savingsDoc.exists || savingsDoc.data()?.userId !== user.id || savingsDoc.data()?.type !== "savings") {
        return NextResponse.json({ message: "Savings category not found" }, { status: 400 });
      }

      const balance = await getSavingsBalance(user.id, savingsCategoryId);
      const effectiveBalance =
        balance +
        (existing.paymentSource?.startsWith("savings:") && existing.savingsCategoryId === savingsCategoryId
          ? existing.amount
          : 0);
      ensureSavingsWithdrawalAllowed(effectiveBalance, amount);
      updates.savingsCategoryId = savingsCategoryId;
    } else {
      updates.savingsCategoryId = null;
    }

    await docRef.update(omitUndefinedValues(updates));
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues?.[0]?.message || "Invalid payload" }, { status: 400 });
    }
    if (error instanceof Error && error.message.includes("Insufficient savings")) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    console.error("Transaction PATCH error", error);
    return NextResponse.json({ message: "Unable to update transaction" }, { status: 500 });
  }
}
