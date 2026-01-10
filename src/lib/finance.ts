import { db } from "./firebase";
import { TransactionType } from "@/types";

export type FirestoreTransaction = {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  date: string;
  monthKey: string;
  note?: string;
  incomeSource?: string;
  expenseCategoryId?: string;
  paymentSource?: string;
  savingsCategoryId?: string;
  depositSource?: "available";
  rolloverFromMonthKey?: string | null;
  salarySettingAmount?: number;
  salaryPaymentId?: string;
  incomeDepositToSavingsCategoryId?: string;
  incomeTransactionId?: string;
};

function mapTransaction(doc: FirebaseFirestore.QueryDocumentSnapshot<FirebaseFirestore.DocumentData>) {
  const data = doc.data();
  return {
    id: doc.id,
    userId: data.userId,
    type: data.type,
    amount: data.amount,
    date: data.date,
    monthKey: data.monthKey,
    note: data.note,
    incomeSource: data.incomeSource,
    expenseCategoryId: data.expenseCategoryId,
    paymentSource: data.paymentSource,
    savingsCategoryId: data.savingsCategoryId,
    depositSource: data.depositSource,
    rolloverFromMonthKey: data.rolloverFromMonthKey,
    salarySettingAmount: data.salarySettingAmount,
    salaryPaymentId: data.salaryPaymentId,
    incomeDepositToSavingsCategoryId: data.incomeDepositToSavingsCategoryId,
    incomeTransactionId: data.incomeTransactionId,
  } as FirestoreTransaction;
}

export async function fetchUserTransactions(userId: string) {
  const snapshot = await db.collection("transactions").where("userId", "==", userId).get();
  return snapshot.docs.map(mapTransaction);
}

export async function computeMonthlyTransactions(
  userId: string,
  monthKey: string,
  transactions?: FirestoreTransaction[]
) {
  const source = transactions ?? (await fetchUserTransactions(userId));
  return source
    .filter((txn) => txn.monthKey === monthKey)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

export function calculateAvailableBalance(transactions: FirestoreTransaction[]) {
  return transactions.reduce((acc, txn) => {
    if (txn.type === "salary_payment" || txn.type === "income") {
      return acc + txn.amount;
    }

    if (txn.type === "expense" && txn.paymentSource === "available") {
      return acc - txn.amount;
    }

    if (txn.type === "savings_deposit" && txn.depositSource === "available") {
      return acc - txn.amount;
    }

    return acc;
  }, 0);
}

export async function computeMonthlyAvailable(
  userId: string,
  monthKey: string,
  transactions?: FirestoreTransaction[]
) {
  const txns = await computeMonthlyTransactions(userId, monthKey, transactions);
  return calculateAvailableBalance(txns);
}

export async function computeSavingsTotals(
  userId: string,
  transactions?: FirestoreTransaction[]
) {
  const source = transactions ?? (await fetchUserTransactions(userId));
  const totals: Record<string, number> = {};

  source.forEach((txn) => {
    if (txn.type === "savings_deposit" && txn.savingsCategoryId) {
      totals[txn.savingsCategoryId] = (totals[txn.savingsCategoryId] || 0) + txn.amount;
    }
    if (txn.type === "expense" && txn.savingsCategoryId) {
      totals[txn.savingsCategoryId] = (totals[txn.savingsCategoryId] || 0) - txn.amount;
    }
  });

  return totals;
}

export async function getSavingsBalance(
  userId: string,
  categoryId: string,
  transactions?: FirestoreTransaction[]
) {
  const totals = await computeSavingsTotals(userId, transactions);
  return totals[categoryId] || 0;
}

export async function ensureRolloverCategory(userId: string) {
  const snapshot = await db.collection("categories").where("userId", "==", userId).get();
  const existing = snapshot.docs.find((doc) => {
    const data = doc.data();
    return data.type === "savings" && data.name === "Remaining Salary Accumulation";
  });

  if (existing) {
    return existing.id;
  }

  const docRef = db.collection("categories").doc();
  await docRef.set({
    userId,
    type: "savings",
    name: "Remaining Salary Accumulation",
    description: "Automatic rollovers from previous months",
    isSystem: true,
    createdAt: new Date().toISOString(),
  });

  return docRef.id;
}

export function ensureSavingsWithdrawalAllowed(currentBalance: number, amount: number) {
  if (amount > currentBalance) {
    throw new Error("Insufficient savings in this category.");
  }
}
