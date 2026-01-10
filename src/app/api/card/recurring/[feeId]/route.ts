import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { cardRecurringFeeUpdateSchema } from "@/lib/validators";
import { deleteRecurringFee, loadCardOverview, updateRecurringFee } from "@/lib/card";
import { ZodError } from "zod";

type RouteContext = {
  params: {
    feeId: string;
  };
};

export const dynamic = "force-dynamic";

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireSessionUser(request);
    const payload = cardRecurringFeeUpdateSchema.parse(await request.json());
    await updateRecurringFee(user.id, context.params.feeId, payload);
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
    console.error("Card recurring PUT error", error);
    return NextResponse.json({ message: "Unable to update recurring fee" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireSessionUser(request);
    await deleteRecurringFee(user.id, context.params.feeId);
    const overview = await loadCardOverview(user.id);
    return NextResponse.json({
      ...overview,
      autoCharges: { processed: [], skipped: [] },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Card recurring DELETE error", error);
    return NextResponse.json({ message: "Unable to delete recurring fee" }, { status: 500 });
  }
}
