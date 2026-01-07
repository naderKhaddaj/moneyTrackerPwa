import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { categorySchema } from "@/lib/validators";
import { db } from "@/lib/firebase";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const type = request.nextUrl.searchParams.get("type");
    const snapshot = await db.collection("categories").where("userId", "==", user.id).get();
    const categories = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        return {
          sortValue: typeof data.createdAt === "string" ? Date.parse(data.createdAt) : 0,
          payload: {
            _id: doc.id,
            name: data.name,
            type: data.type,
            description: data.description,
            goalAmount: data.goalAmount ?? null,
            autoTransferAmount: data.autoTransferAmount ?? null,
            isSystem: data.isSystem ?? false,
          },
        };
      })
      .filter((entry) => (type ? entry.payload.type === type : true))
      .sort((a, b) => a.sortValue - b.sortValue)
      .map((entry) => entry.payload);

    return NextResponse.json(categories, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Categories GET error", error);
    return NextResponse.json({ message: "Unable to load categories" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);
    const payload = categorySchema.parse(await request.json());

    const docRef = db.collection("categories").doc();
    await docRef.set({
      userId: user.id,
      type: payload.type,
      name: payload.name,
      description: payload.description,
      goalAmount: payload.type === "savings" ? payload.goalAmount ?? null : null,
      autoTransferAmount:
        payload.type === "savings" ? payload.autoTransferAmount ?? null : null,
      isSystem: false,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      _id: docRef.id,
      name: payload.name,
      type: payload.type,
      goalAmount: payload.type === "savings" ? payload.goalAmount ?? null : null,
      autoTransferAmount: payload.type === "savings" ? payload.autoTransferAmount ?? null : null,
      description: payload.description,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues?.[0]?.message || "Invalid input" }, { status: 400 });
    }

    console.error("Category POST error", error);
    return NextResponse.json({ message: "Unable to create category" }, { status: 500 });
  }
}
