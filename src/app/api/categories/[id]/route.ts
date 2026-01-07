import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { updateCategorySchema } from "@/lib/validators";
import { db } from "@/lib/firebase";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireSessionUser(request);
    const payload = updateCategorySchema.parse(await request.json());
    const docRef = db.collection("categories").doc(params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists || snapshot.data()?.userId !== user.id) {
      return NextResponse.json({ message: "Category not found" }, { status: 404 });
    }

    const data = snapshot.data()!;
    if (data.isSystem) {
      return NextResponse.json({ message: "System categories cannot be edited" }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (payload.name) updates.name = payload.name;
    if (payload.description !== undefined) updates.description = payload.description;

    if (data.type === "savings") {
      if (payload.goalAmount === null) {
        updates.goalAmount = null;
      } else if (payload.goalAmount !== undefined) {
        updates.goalAmount = payload.goalAmount;
      }

      if (payload.autoTransferAmount === null) {
        updates.autoTransferAmount = null;
      } else if (payload.autoTransferAmount !== undefined) {
        updates.autoTransferAmount = payload.autoTransferAmount;
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({
        _id: snapshot.id,
        name: data.name,
        description: data.description,
        goalAmount: data.goalAmount ?? null,
        autoTransferAmount: data.autoTransferAmount ?? null,
        type: data.type,
      });
    }

    updates.updatedAt = new Date().toISOString();
    await docRef.update(updates);
    const nextData = { ...data, ...updates };

    return NextResponse.json({
      _id: snapshot.id,
      name: nextData.name,
      description: nextData.description,
      goalAmount: nextData.goalAmount ?? null,
      autoTransferAmount: nextData.autoTransferAmount ?? null,
      type: nextData.type,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ message: error.issues?.[0]?.message || "Invalid payload" }, { status: 400 });
    }

    console.error("Category PATCH error", error);
    return NextResponse.json({ message: "Unable to update category" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireSessionUser(request);
    const body = await request.json().catch(() => ({}));
    const transferToCategoryId: string | undefined = body.transferToCategoryId;

    const docRef = db.collection("categories").doc(params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists || snapshot.data()?.userId !== user.id) {
      return NextResponse.json({ message: "Category not found" }, { status: 404 });
    }

    const data = snapshot.data()!;
    if (data.isSystem) {
      return NextResponse.json({ message: "System categories cannot be deleted" }, { status: 400 });
    }

    const txCollection = db.collection("transactions");
    let references = 0;

    if (data.type === "expense") {
      const expenseRefsSnapshot = await txCollection.where("expenseCategoryId", "==", params.id).get();
      const expenseRefs = expenseRefsSnapshot.docs.filter((doc) => doc.data().userId === user.id);
      references = expenseRefs.length;
      if (references && !transferToCategoryId) {
        return NextResponse.json(
          { message: "Category in use. Provide transferToCategoryId to reassign." },
          { status: 400 }
        );
      }

      if (references && transferToCategoryId) {
        const replacement = await db.collection("categories").doc(transferToCategoryId).get();
        if (!replacement.exists || replacement.data()?.type !== "expense" || replacement.data()?.userId !== user.id) {
          return NextResponse.json({ message: "Replacement category not found" }, { status: 400 });
        }

        await Promise.all(
          expenseRefs.map((doc) => doc.ref.update({ expenseCategoryId: transferToCategoryId }))
        );
      }
    } else {
      const savingsRefsSnapshot = await txCollection.where("savingsCategoryId", "==", params.id).get();
      const paymentRefsSnapshot = await txCollection.where("paymentSource", "==", `savings:${params.id}`).get();

      const savingsRefs = savingsRefsSnapshot.docs.filter((doc) => doc.data().userId === user.id);
      const paymentRefs = paymentRefsSnapshot.docs.filter((doc) => doc.data().userId === user.id);

      references = savingsRefs.length + paymentRefs.length;
      if (references && !transferToCategoryId) {
        return NextResponse.json(
          { message: "Category in use. Provide transferToCategoryId to reassign." },
          { status: 400 }
        );
      }

      if (references && transferToCategoryId) {
        const replacement = await db.collection("categories").doc(transferToCategoryId).get();
        if (!replacement.exists || replacement.data()?.type !== "savings" || replacement.data()?.userId !== user.id) {
          return NextResponse.json({ message: "Replacement category not found" }, { status: 400 });
        }

        await Promise.all(
          savingsRefs.map((doc) => doc.ref.update({ savingsCategoryId: transferToCategoryId }))
        );
        await Promise.all(
          paymentRefs.map((doc) => doc.ref.update({ paymentSource: `savings:${transferToCategoryId}` }))
        );
      }
    }

    await docRef.delete();
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Category DELETE error", error);
    return NextResponse.json({ message: "Unable to delete category" }, { status: 500 });
  }
}
