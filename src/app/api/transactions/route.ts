import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { transactionSchema } from "@/lib/validators";
import { getMonthKey } from "@/lib/date";
import { ensureSavingsWithdrawalAllowed, getSavingsBalance } from "@/lib/finance";
import { db } from "@/lib/firebase";
import { omitUndefinedValues } from "@/lib/firestore-utils";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

function mapTransaction(doc: FirebaseFirestore.QueryDocumentSnapshot<FirebaseFirestore.DocumentData>) {
  const data = doc.data();
  return {
    _id: doc.id,
    type: data.type,
    amount: data.amount,
    date: data.date,
    monthKey: data.monthKey,
    note: data.note,
    incomeSource: data.incomeSource,
    expenseCategoryId: data.expenseCategoryId,
    paymentSource: data.paymentSource,
    savingsCategoryId: data.savingsCategoryId,
    depositSource: data.depositSource,
    salaryPaymentId: data.salaryPaymentId,
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const monthKey = request.nextUrl.searchParams.get("monthKey");
    const type = request.nextUrl.searchParams.get("type");

    const snapshot = await db.collection("transactions").where("userId", "==", user.id).get();
    const response = snapshot.docs
      .map(mapTransaction)
      .filter((txn) => (monthKey ? txn.monthKey === monthKey : true))
      .filter((txn) => (type ? txn.type === type : true))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Transactions GET error", error);
    return NextResponse.json({ message: "Unable to load transactions" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const payload = transactionSchema.parse(await request.json());
    const date = payload.date ? new Date(payload.date) : new Date();
    const monthKey = getMonthKey(date);
    const isoDate = date.toISOString();

    if (payload.type === "income") {
      if (!payload.incomeSource) {
        return NextResponse.json({ message: "Income source required" }, { status: 400 });
      }

      let savingsCategoryId: string | null = null;
      if (payload.depositToSavingsCategoryId) {
        const savingsDoc = await db.collection("categories").doc(payload.depositToSavingsCategoryId).get();
        if (!savingsDoc.exists || savingsDoc.data()?.userId !== user.id || savingsDoc.data()?.type !== "savings") {
          return NextResponse.json({ message: "Savings category not found" }, { status: 400 });
        }
        savingsCategoryId = savingsDoc.id;
      }

      const docRef = await db.collection("transactions").add(
        omitUndefinedValues({
          userId: user.id,
          type: "income",
          amount: payload.amount,
          date: isoDate,
          monthKey,
          note: payload.note,
          incomeSource: payload.incomeSource,
          incomeDepositToSavingsCategoryId: savingsCategoryId,
          createdAt: new Date().toISOString(),
        })
      );

      if (savingsCategoryId) {
        await db.collection("transactions").add(
          omitUndefinedValues({
            userId: user.id,
            type: "savings_deposit",
            amount: payload.amount,
            date: isoDate,
            monthKey,
            savingsCategoryId,
            depositSource: "available",
            note: payload.note,
            incomeTransactionId: docRef.id,
            createdAt: new Date().toISOString(),
          })
        );
      }

      return NextResponse.json({ _id: docRef.id });
    }

    if (payload.type === "expense") {
      if (!payload.expenseCategoryId) {
        return NextResponse.json({ message: "Expense category required" }, { status: 400 });
      }

      const categoryDoc = await db.collection("categories").doc(payload.expenseCategoryId).get();
      if (!categoryDoc.exists || categoryDoc.data()?.userId !== user.id || categoryDoc.data()?.type !== "expense") {
        return NextResponse.json({ message: "Expense category not found" }, { status: 400 });
      }

      let paymentSource = payload.paymentSource || "available";
      let savingsCategoryId = payload.savingsCategoryId;

      if (paymentSource.startsWith("savings:")) {
        const id = paymentSource.split(":")[1];
        savingsCategoryId = id;
      }

      if (savingsCategoryId && !paymentSource.startsWith("savings:")) {
        paymentSource = `savings:${savingsCategoryId}`;
      }

      if (paymentSource.startsWith("savings:")) {
        if (!savingsCategoryId) {
          return NextResponse.json({ message: "Savings category required" }, { status: 400 });
        }

        const savingsDoc = await db.collection("categories").doc(savingsCategoryId).get();
        if (!savingsDoc.exists || savingsDoc.data()?.userId !== user.id || savingsDoc.data()?.type !== "savings") {
          return NextResponse.json({ message: "Savings category not found" }, { status: 400 });
        }

        const balance = await getSavingsBalance(user.id, savingsDoc.id);
        ensureSavingsWithdrawalAllowed(balance, payload.amount);
      }

      const docRef = await db.collection("transactions").add(
        omitUndefinedValues({
          userId: user.id,
          type: "expense",
          amount: payload.amount,
          date: isoDate,
          monthKey,
          note: payload.note,
          expenseCategoryId: payload.expenseCategoryId,
          paymentSource,
          savingsCategoryId: savingsCategoryId || null,
          createdAt: new Date().toISOString(),
        })
      );

      return NextResponse.json({ _id: docRef.id });
    }

    if (payload.type === "savings_deposit") {
      if (!payload.savingsCategoryId) {
        return NextResponse.json({ message: "Savings category required" }, { status: 400 });
      }

      const categoryDoc = await db.collection("categories").doc(payload.savingsCategoryId).get();
      if (!categoryDoc.exists || categoryDoc.data()?.userId !== user.id || categoryDoc.data()?.type !== "savings") {
        return NextResponse.json({ message: "Savings category not found" }, { status: 400 });
      }

      const docRef = await db.collection("transactions").add(
        omitUndefinedValues({
          userId: user.id,
          type: "savings_deposit",
          amount: payload.amount,
          date: isoDate,
          monthKey,
          note: payload.note,
          savingsCategoryId: payload.savingsCategoryId,
          depositSource: payload.depositSource || "available",
          createdAt: new Date().toISOString(),
        })
      );

      return NextResponse.json({ _id: docRef.id });
    }

    return NextResponse.json({ message: "Unsupported transaction type" }, { status: 400 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues?.[0]?.message || "Invalid payload" }, { status: 400 });
    }

    console.error("Transaction POST error", error);
    return NextResponse.json({ message: "Unable to save transaction" }, { status: 500 });
  }
}
