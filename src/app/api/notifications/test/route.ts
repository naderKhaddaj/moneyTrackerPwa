import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { pushTestSchema } from "@/lib/validators";
import { sendNotificationToUser } from "@/lib/push";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const rawBody = await request.text();
    const parsedPayload = rawBody ? pushTestSchema.parse(JSON.parse(rawBody)) : {};
    const title = parsedPayload.title || "Money Tracker";
    const body = parsedPayload.body || "Test notification from Money Tracker";

    const result = await sendNotificationToUser(user.id, {
      title,
      body,
      data: { url: "/card", type: "test" },
    });

    return NextResponse.json({ ok: true, result });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues?.[0]?.message || "Invalid payload" }, { status: 400 });
    }
    console.error("Push test error", error);
    return NextResponse.json({ message: "Unable to send notification" }, { status: 500 });
  }
}
