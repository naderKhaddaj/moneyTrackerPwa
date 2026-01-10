import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { getPublicVapidKey } from "@/lib/push";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireSessionUser(request);
    const publicKey = getPublicVapidKey();
    return NextResponse.json({ publicKey }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Push public key error", error);
    return NextResponse.json({ message: "Push notifications not configured" }, { status: 500 });
  }
}
