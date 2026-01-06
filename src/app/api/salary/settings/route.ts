import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { salarySettingSchema } from "@/lib/validators";
import { db } from "@/lib/firebase";
import { fetchUserTransactions } from "@/lib/finance";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const settingsDoc = await db.collection("salarySettings").doc(user.id).get();
    const salaryAmount = settingsDoc.data()?.salaryAmount ?? 0;
    const currency = settingsDoc.data()?.currency ?? "USD";

    const transactions = await fetchUserTransactions(user.id);
    const history = transactions
      .filter((txn) => txn.type === "salary_payment")
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 12)
      .map((txn) => ({
        _id: txn.id,
        amount: txn.amount,
        monthKey: txn.monthKey,
        date: txn.date,
      }));

    return NextResponse.json(
      {
        salaryAmount,
        currency,
        history,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Salary settings GET error", error);
    return NextResponse.json({ message: "Unable to load settings" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const payload = salarySettingSchema.parse(await request.json());

    await db
      .collection("salarySettings")
      .doc(user.id)
      .set(
        {
          salaryAmount: payload.salaryAmount,
          currency: payload.currency,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );

    return NextResponse.json({
      salaryAmount: payload.salaryAmount,
      currency: payload.currency,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
    }

    console.error("Salary settings PUT error", error);
    return NextResponse.json({ message: "Unable to save settings" }, { status: 500 });
  }
}
