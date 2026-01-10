import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { cardRecurringFeeSchema } from "@/lib/validators";
import { createRecurringFee, fetchRecurringFees, loadCardOverview } from "@/lib/card";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const fees = await fetchRecurringFees(user.id);
    return NextResponse.json(fees);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Card recurring GET error", error);
    return NextResponse.json({ message: "Unable to load recurring fees" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const payload = cardRecurringFeeSchema.parse(await request.json());
    await createRecurringFee(user.id, payload);
    const overview = await loadCardOverview(user.id);
    return NextResponse.json({
      ...overview,
      autoCharges: { processed: [], skipped: [] },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues?.[0]?.message || "Invalid payload" }, { status: 400 });
    }
    console.error("Card recurring POST error", error);
    return NextResponse.json({ message: "Unable to create recurring fee" }, { status: 500 });
  }
}
