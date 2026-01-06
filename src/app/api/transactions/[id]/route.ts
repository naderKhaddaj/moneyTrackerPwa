import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { db } from "@/lib/firebase";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireSessionUser(request);
    const docRef = db.collection("transactions").doc(params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists || snapshot.data()?.userId !== user.id) {
      return NextResponse.json({ message: "Transaction not found" }, { status: 404 });
    }

    if (snapshot.data()?.type === "salary_payment") {
      return NextResponse.json({ message: "Salary payments cannot be deleted" }, { status: 400 });
    }

    await docRef.delete();
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Transaction DELETE error", error);
    return NextResponse.json({ message: "Unable to delete transaction" }, { status: 500 });
  }
}
