import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { cardTransferSchema } from "@/lib/validators";
import {
  applyDueRecurringFees,
  loadCardOverview,
  recordCardTransaction,
  InsufficientCardBalanceError,
} from "@/lib/card";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const payload = cardTransferSchema.parse(await request.json());
    const type = payload.action === "fill" ? "deposit" : "withdrawal";

    await recordCardTransaction({
      userId: user.id,
      type,
      amount: payload.amount,
      note: payload.note,
    });

    const autoCharges = await applyDueRecurringFees(user.id);
    const overview = await loadCardOverview(user.id);

    return NextResponse.json({
      ...overview,
      autoCharges,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof InsufficientCardBalanceError) {
      return NextResponse.json({ message: "Insufficient card balance" }, { status: 400 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues?.[0]?.message || "Invalid payload" }, { status: 400 });
    }

    console.error("Card transaction POST error", error);
    return NextResponse.json({ message: "Unable to update card balance" }, { status: 500 });
  }
}
