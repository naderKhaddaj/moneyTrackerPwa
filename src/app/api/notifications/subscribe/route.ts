import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { savePushSubscription } from "@/lib/push";
import { pushSubscriptionSchema } from "@/lib/validators";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const payload = pushSubscriptionSchema.parse(await request.json());
    await savePushSubscription(user.id, payload.subscription, {
      userAgent: payload.userAgent,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues?.[0]?.message || "Invalid subscription" }, { status: 400 });
    }
    console.error("Push subscribe error", error);
    return NextResponse.json({ message: "Unable to save subscription" }, { status: 500 });
  }
}
