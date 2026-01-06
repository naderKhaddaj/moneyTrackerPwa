import { NextRequest, NextResponse } from "next/server";
import { registerSchema } from "@/lib/validators";
import { hashPassword, respondWithSession } from "@/lib/auth";
import { db } from "@/lib/firebase";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = registerSchema.parse(await request.json());
    const email = payload.email.toLowerCase();

    const existing = await db
      .collection("users")
      .where("email", "==", email)
      .limit(1)
      .get();

    if (!existing.empty) {
      return NextResponse.json({ message: "Email already registered" }, { status: 400 });
    }

    const passwordHash = await hashPassword(payload.password);
    const userRef = db.collection("users").doc();
    await userRef.set({
      email,
      passwordHash,
      createdAt: new Date().toISOString(),
    });

    await db.collection("salarySettings").doc(userRef.id).set({
      salaryAmount: 0,
      currency: "USD",
      updatedAt: new Date().toISOString(),
    });

    const user = { id: userRef.id, email };
    return respondWithSession(user, user);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues?.[0]?.message || "Invalid payload" }, { status: 400 });
    }

    console.error("Register error", error);
    return NextResponse.json({ message: "Unable to register" }, { status: 500 });
  }
}
