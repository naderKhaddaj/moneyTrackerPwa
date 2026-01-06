import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { db } from "@/lib/firebase";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const yearParam = request.nextUrl.searchParams.get("year");
    const year = yearParam ? Number(yearParam) : new Date().getFullYear();

    const expensesSnapshot = await db
      .collection("transactions")
      .where("userId", "==", user.id)
      .where("type", "==", "expense")
      .get();

    const monthlyTotals = new Map<string, number>();
    expensesSnapshot.docs.forEach((doc) => {
      const data = doc.data();
      const txnDate = new Date(data.date);
      if (txnDate.getFullYear() !== year) return;
      const key = data.monthKey;
      monthlyTotals.set(key, (monthlyTotals.get(key) || 0) + data.amount);
    });

    const data = Array.from({ length: 12 }, (_, index) => {
      const monthKey = `${year}-${String(index + 1).padStart(2, "0")}`;
      return {
        monthKey,
        total: monthlyTotals.get(monthKey) || 0,
      };
    });

    return NextResponse.json({ year, data });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Year spending error", error);
    return NextResponse.json({ message: "Unable to load spending" }, { status: 500 });
  }
}
