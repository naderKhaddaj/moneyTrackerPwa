import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { cardAccountSettingsSchema } from "@/lib/validators";
import {
  applyDueRecurringFees,
  loadCardOverview,
  updateCardAccountSettings,
} from "@/lib/card";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const autoCharges = await applyDueRecurringFees(user.id);
    const overview = await loadCardOverview(user.id);
    return NextResponse.json(
      {
        ...overview,
        autoCharges,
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
    console.error("Card account GET error", error);
    return NextResponse.json({ message: "Unable to load card account" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const payload = cardAccountSettingsSchema.parse(await request.json());
    await updateCardAccountSettings(user.id, payload);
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
    console.error("Card account PATCH error", error);
    return NextResponse.json({ message: "Unable to update settings" }, { status: 500 });
  }
}
