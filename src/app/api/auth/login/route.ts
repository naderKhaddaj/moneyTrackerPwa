import { NextRequest, NextResponse } from "next/server";
import { loginSchema } from "@/lib/validators";
import { respondWithSession, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/firebase";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const payload = loginSchema.parse(await request.json());
    const email = payload.email.toLowerCase();
    const snapshot = await db
      .collection("users")
      .where("email", "==", email)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return NextResponse.json({ message: "Invalid credentials" }, { status: 401 });
    }

    const doc = snapshot.docs[0];
    const data = doc.data();
    const match = await verifyPassword(payload.password, data.passwordHash);
    if (!match) {
      return NextResponse.json({ message: "Invalid credentials" }, { status: 401 });
    }

    const user = { id: doc.id, email: data.email };
    return respondWithSession(user, user);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues?.[0]?.message || "Invalid payload" }, { status: 400 });
    }

    console.error("Login error", error);
    return NextResponse.json({ message: "Unable to login" }, { status: 500 });
  }
}
