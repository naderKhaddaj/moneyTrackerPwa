import { NextRequest, NextResponse } from "next/server";
import { DocumentData, QueryDocumentSnapshot } from "firebase-admin/firestore";
import { requireSessionUser, UnauthorizedError } from "@/lib/auth";
import { db } from "@/lib/firebase";

export const dynamic = "force-dynamic";

const TRANSACTIONS_COLLECTION = "transactions";
const CARD_ACCOUNT_COLLECTION = "cardAccounts";
const CARD_TRANSACTIONS_COLLECTION = "cardTransactions";
const CARD_RECURRING_FEES_COLLECTION = "cardRecurringFees";

type FirestoreDoc = QueryDocumentSnapshot<DocumentData>;

async function deleteDocs(docs: FirestoreDoc[]) {
  const chunkSize = 500;
  for (let i = 0; i < docs.length; i += chunkSize) {
    const chunk = docs.slice(i, i + chunkSize);
    const batch = db.batch();
    chunk.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }
  return docs.length;
}

async function deleteUserDocs(collection: string, userId: string) {
  const snapshot = await db.collection(collection).where("userId", "==", userId).get();
  if (snapshot.empty) {
    return 0;
  }
  return deleteDocs(snapshot.docs);
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireSessionUser(request);

    const [transactions, cardTransactions, cardRecurringFees] = await Promise.all([
      deleteUserDocs(TRANSACTIONS_COLLECTION, user.id),
      deleteUserDocs(CARD_TRANSACTIONS_COLLECTION, user.id),
      deleteUserDocs(CARD_RECURRING_FEES_COLLECTION, user.id),
    ]);

    const accountRef = db.collection(CARD_ACCOUNT_COLLECTION).doc(user.id);
    const accountSnapshot = await accountRef.get();
    if (accountSnapshot.exists) {
      await accountRef.set(
        {
          balance: 0,
          lastReminderHash: null,
          lastReminderSentAt: null,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }

    return NextResponse.json({
      success: true,
      cleared: {
        transactions,
        cardTransactions,
        cardRecurringFees,
        cardAccountReset: accountSnapshot.exists,
      },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    console.error("Data restore error", error);
    return NextResponse.json({ message: "Unable to restore data" }, { status: 500 });
  }
}
