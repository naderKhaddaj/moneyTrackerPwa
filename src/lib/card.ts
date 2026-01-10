import { addDays, differenceInCalendarDays } from "date-fns";
import { db } from "@/lib/firebase";
import { omitUndefinedValues } from "@/lib/firestore-utils";
import { formatCurrency } from "@/utils/currency";
import { sendNotificationToUser } from "@/lib/push";
import { CardRecurringFee, CardTopUpReminder, CardTransaction } from "@/types";

const CARD_ACCOUNT_COLLECTION = "cardAccounts";
const CARD_TRANSACTIONS_COLLECTION = "cardTransactions";
const CARD_RECURRING_FEES_COLLECTION = "cardRecurringFees";

const DEFAULT_EMERGENCY_BUFFER = 10;
const DEFAULT_INTERVAL_DAYS = 30;
const DEFAULT_LEAD_DAYS = 5;

export class InsufficientCardBalanceError extends Error {
  constructor(message = "Insufficient card balance") {
    super(message);
    this.name = "InsufficientCardBalanceError";
  }
}

export type CardAccountRecord = {
  balance: number;
  emergencyBuffer?: number;
  currency?: string;
  createdAt?: string;
  updatedAt?: string;
  lastReminderHash?: string | null;
  lastReminderSentAt?: string | null;
};

export type CardTransactionInput = {
  userId: string;
  type: "deposit" | "withdrawal" | "recurring_fee";
  amount: number;
  note?: string;
  recurringFeeId?: string;
};

export type UpcomingCardFee = {
  feeId: string;
  name: string;
  amount: number;
  nextDueDate: string;
  leadDays: number;
  autoDeduct: boolean;
};

export type AutoChargeResult = {
  processed: Array<{ feeId: string; amount: number; chargedAt: string; transactionId: string; name: string }>;
  skipped: Array<{ feeId: string; amount: number; dueDate: string; name: string }>;
};

const toNumber = (value: number | undefined, fallback: number) => {
  if (typeof value === "number" && !Number.isNaN(value)) {
    return value;
  }
  return fallback;
};

export async function ensureCardAccount(userId: string, currency = "USD"): Promise<CardAccountRecord> {
  const docRef = db.collection(CARD_ACCOUNT_COLLECTION).doc(userId);
  const snapshot = await docRef.get();
  const now = new Date().toISOString();
  if (!snapshot.exists) {
    const account: CardAccountRecord = {
      balance: 0,
      emergencyBuffer: DEFAULT_EMERGENCY_BUFFER,
      currency,
      createdAt: now,
      updatedAt: now,
    };
    await docRef.set(account);
    return account;
  }
  const data = snapshot.data() as CardAccountRecord;
  if (!data.currency && currency) {
    await docRef.set({ currency, updatedAt: now }, { merge: true });
    data.currency = currency;
  }
  return {
    balance: data.balance ?? 0,
    emergencyBuffer: data.emergencyBuffer ?? DEFAULT_EMERGENCY_BUFFER,
    currency: data.currency ?? currency,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    lastReminderHash: data.lastReminderHash ?? null,
    lastReminderSentAt: data.lastReminderSentAt ?? null,
  };
}

export async function updateCardAccountSettings(userId: string, updates: Partial<{ emergencyBuffer: number; currency: string }>) {
  const docRef = db.collection(CARD_ACCOUNT_COLLECTION).doc(userId);
  const now = new Date().toISOString();
  await docRef.set(
    omitUndefinedValues({
      ...updates,
      updatedAt: now,
    }),
    { merge: true }
  );
}

function normalizeAmount(value: number) {
  return Math.round(value * 100) / 100;
}

export async function recordCardTransaction(input: CardTransactionInput) {
  const { userId, type, amount, note, recurringFeeId } = input;
  const now = new Date().toISOString();
  const accountRef = db.collection(CARD_ACCOUNT_COLLECTION).doc(userId);
  const transactionRef = db.collection(CARD_TRANSACTIONS_COLLECTION).doc();

  let resultingBalance = 0;

  await db.runTransaction(async (tx) => {
    const accountSnap = await tx.get(accountRef);
    if (!accountSnap.exists) {
      tx.set(accountRef, {
        balance: 0,
        emergencyBuffer: DEFAULT_EMERGENCY_BUFFER,
        currency: "USD",
        createdAt: now,
        updatedAt: now,
      });
    }
    const accountData = (accountSnap.data() as CardAccountRecord) || { balance: 0 };
    const currentBalance = accountData.balance ?? 0;
    const delta = type === "deposit" ? amount : -amount;

    if (type !== "deposit" && currentBalance + delta < -0.0001) {
      throw new InsufficientCardBalanceError();
    }

    resultingBalance = normalizeAmount(currentBalance + delta);

    tx.set(
      transactionRef,
      omitUndefinedValues({
        userId,
        type,
        amount,
        note,
        createdAt: now,
        recurringFeeId: recurringFeeId ?? null,
        resultingBalance,
      })
    );

    tx.set(
      accountRef,
      {
        balance: resultingBalance,
        updatedAt: now,
      },
      { merge: true }
    );
  });

  return {
    transactionId: transactionRef.id,
    resultingBalance,
  };
}

export async function fetchCardTransactions(userId: string, limit = 25): Promise<CardTransaction[]> {
  const snapshot = await db.collection(CARD_TRANSACTIONS_COLLECTION).where("userId", "==", userId).get();
  return snapshot.docs
    .map((doc) => {
      const data = doc.data();
      return {
        _id: doc.id,
        type: data.type,
        amount: data.amount,
        createdAt: data.createdAt,
        note: data.note,
        recurringFeeId: data.recurringFeeId,
        resultingBalance: data.resultingBalance,
      } as CardTransaction;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);
}

export async function fetchRecurringFees(userId: string): Promise<CardRecurringFee[]> {
  const snapshot = await db.collection(CARD_RECURRING_FEES_COLLECTION).where("userId", "==", userId).get();
  return snapshot.docs
    .map((doc) => {
      const data = doc.data();
      return {
        _id: doc.id,
        name: data.name,
        amount: data.amount,
        nextDueDate: data.nextDueDate,
        repeatIntervalDays: data.repeatIntervalDays ?? DEFAULT_INTERVAL_DAYS,
        leadDays: toNumber(data.leadDays, DEFAULT_LEAD_DAYS),
        autoDeduct: data.autoDeduct ?? true,
        lastProcessedAt: data.lastProcessedAt ?? null,
        lastFailedAt: data.lastFailedAt ?? null,
      } as CardRecurringFee;
    })
    .sort((a, b) => new Date(a.nextDueDate).getTime() - new Date(b.nextDueDate).getTime());
}

export async function createRecurringFee(
  userId: string,
  payload: {
    name: string;
    amount: number;
    nextDueDate: string;
    repeatIntervalDays: number;
    leadDays: number;
    autoDeduct?: boolean;
    note?: string;
  }
) {
  const docRef = db.collection(CARD_RECURRING_FEES_COLLECTION).doc();
  const now = new Date().toISOString();
  await docRef.set(
    omitUndefinedValues({
      userId,
      name: payload.name,
      amount: payload.amount,
      nextDueDate: new Date(payload.nextDueDate).toISOString(),
      repeatIntervalDays: payload.repeatIntervalDays,
      leadDays: payload.leadDays,
      autoDeduct: payload.autoDeduct ?? true,
      note: payload.note,
      createdAt: now,
      updatedAt: now,
    })
  );
  return docRef.id;
}

export async function updateRecurringFee(
  userId: string,
  feeId: string,
  payload: Partial<{
    name: string;
    amount: number;
    nextDueDate: string;
    repeatIntervalDays: number;
    leadDays: number;
    autoDeduct: boolean;
    note: string;
  }>
) {
  const docRef = db.collection(CARD_RECURRING_FEES_COLLECTION).doc(feeId);
  const snapshot = await docRef.get();
  if (!snapshot.exists || snapshot.data()?.userId !== userId) {
    throw new Error("Recurring fee not found");
  }
  const now = new Date().toISOString();
  await docRef.set(
    omitUndefinedValues({
      ...payload,
      nextDueDate: payload.nextDueDate ? new Date(payload.nextDueDate).toISOString() : undefined,
      updatedAt: now,
    }),
    { merge: true }
  );
}

export async function deleteRecurringFee(userId: string, feeId: string) {
  const docRef = db.collection(CARD_RECURRING_FEES_COLLECTION).doc(feeId);
  const snapshot = await docRef.get();
  if (!snapshot.exists || snapshot.data()?.userId !== userId) {
    throw new Error("Recurring fee not found");
  }
  await docRef.delete();
}

function computeNextDueDate(currentDueDate: string, repeatIntervalDays?: number, now = new Date()) {
  const interval = repeatIntervalDays && repeatIntervalDays > 0 ? repeatIntervalDays : DEFAULT_INTERVAL_DAYS;
  let next = addDays(new Date(currentDueDate), interval);
  while (next.getTime() <= now.getTime()) {
    next = addDays(next, interval);
  }
  return next.toISOString();
}

function reminderHash(reminder: CardTopUpReminder) {
  const shortfallKey = Math.round(reminder.shortfall * 100);
  return `${reminder.feeName}|${reminder.dueDate}|${shortfallKey}`;
}

async function markReminderAsSent(userId: string, hash: string) {
  const accountRef = db.collection(CARD_ACCOUNT_COLLECTION).doc(userId);
  const now = new Date().toISOString();
  return db.runTransaction(async (tx) => {
    const snapshot = await tx.get(accountRef);
    const data = ((snapshot.data() as CardAccountRecord | undefined) ?? {}) as Partial<CardAccountRecord>;
    if (data.lastReminderHash === hash) {
      return false;
    }
    tx.set(
      accountRef,
      {
        lastReminderHash: hash,
        lastReminderSentAt: now,
      },
      { merge: true }
    );
    return true;
  });
}

async function clearReminderHash(userId: string, hash: string) {
  const accountRef = db.collection(CARD_ACCOUNT_COLLECTION).doc(userId);
  await db.runTransaction(async (tx) => {
    const snapshot = await tx.get(accountRef);
    const data = snapshot.data() as CardAccountRecord | undefined;
    if (!data || data.lastReminderHash !== hash) {
      return;
    }
    tx.set(
      accountRef,
      {
        lastReminderHash: null,
        lastReminderSentAt: null,
      },
      { merge: true }
    );
  });
}

async function maybeSendReminderPush(userId: string, reminder: CardTopUpReminder) {
  try {
    const hash = reminderHash(reminder);
    const shouldSend = await markReminderAsSent(userId, hash);
    if (!shouldSend) {
      return;
    }
    const result = await sendNotificationToUser(userId, {
      title: `Card reminder: ${reminder.feeName}`,
      body: reminder.message,
      data: {
        url: "/card",
        type: "card-reminder",
        feeName: reminder.feeName,
        dueDate: reminder.dueDate,
      },
    });
    if (!result.delivered) {
      await clearReminderHash(userId, hash);
    }
  } catch (error) {
    console.error("Card reminder push error", error);
  }
}

export async function applyDueRecurringFees(userId: string, now = new Date()): Promise<AutoChargeResult> {
  const fees = await fetchRecurringFees(userId);
  const dueFees = fees.filter((fee) => fee.autoDeduct !== false && new Date(fee.nextDueDate).getTime() <= now.getTime());

  const processed: AutoChargeResult["processed"] = [];
  const skipped: AutoChargeResult["skipped"] = [];

  for (const fee of dueFees) {
    const note = `Auto fee: ${fee.name}`;
    try {
      const { transactionId } = await recordCardTransaction({
        userId,
        type: "recurring_fee",
        amount: fee.amount,
        note,
        recurringFeeId: fee._id,
      });
      const nextDueDate = computeNextDueDate(fee.nextDueDate, fee.repeatIntervalDays, now);
      await db
        .collection(CARD_RECURRING_FEES_COLLECTION)
        .doc(fee._id)
        .set(
          {
            nextDueDate,
            lastProcessedAt: now.toISOString(),
          },
          { merge: true }
        );
      processed.push({
        feeId: fee._id,
        amount: fee.amount,
        chargedAt: now.toISOString(),
        transactionId,
        name: fee.name,
      });
    } catch (error) {
      if (error instanceof InsufficientCardBalanceError) {
        await db
          .collection(CARD_RECURRING_FEES_COLLECTION)
          .doc(fee._id)
          .set(
            {
              lastFailedAt: now.toISOString(),
            },
            { merge: true }
          );
        skipped.push({ feeId: fee._id, amount: fee.amount, dueDate: fee.nextDueDate, name: fee.name });
      } else {
        throw error;
      }
    }
  }

  return { processed, skipped };
}

export function calculateTopUpReminder(
  balance: number,
  emergencyBuffer: number,
  fees: UpcomingCardFee[],
  currency = "USD",
  now = new Date()
): CardTopUpReminder | null {
  const relevantFees = fees
    .filter((fee) => {
      const daysUntilDue = differenceInCalendarDays(new Date(fee.nextDueDate), now);
      return daysUntilDue >= 0 && daysUntilDue <= fee.leadDays;
    })
    .sort((a, b) => new Date(a.nextDueDate).getTime() - new Date(b.nextDueDate).getTime());

  let runningTotal = 0;
  for (const fee of relevantFees) {
    runningTotal += fee.amount;
    if (balance >= runningTotal) {
      continue;
    }
    const shortfall = runningTotal - balance;
    const dueDateLabel = new Date(fee.nextDueDate).toLocaleDateString();
    return {
      dueDate: fee.nextDueDate,
      feeName: fee.name,
      shortfall,
      recommendedTopUp: shortfall + emergencyBuffer,
      leadDays: fee.leadDays,
      message: `Add ${formatCurrency(shortfall + emergencyBuffer, currency)} before ${dueDateLabel} to cover ${
        fee.name
      } (includes a ${formatCurrency(emergencyBuffer, currency)} emergency buffer).`,
    };
  }

  return null;
}

export type CardOverview = {
  account: { balance: number; emergencyBuffer: number; currency: string };
  transactions: CardTransaction[];
  recurringFees: CardRecurringFee[];
  upcomingFees: UpcomingCardFee[];
  reminder: CardTopUpReminder | null;
};

export async function loadCardOverview(userId: string): Promise<CardOverview> {
  const settingsDoc = await db.collection("salarySettings").doc(userId).get();
  const currency = settingsDoc.data()?.currency ?? "USD";
  const account = await ensureCardAccount(userId, currency);
  const transactions = await fetchCardTransactions(userId, 30);
  const recurringFees = await fetchRecurringFees(userId);

  const upcomingFees: UpcomingCardFee[] = recurringFees.map((fee) => ({
    feeId: fee._id,
    name: fee.name,
    amount: fee.amount,
    nextDueDate: fee.nextDueDate,
    leadDays: fee.leadDays,
    autoDeduct: fee.autoDeduct,
  }));

  const reminder = calculateTopUpReminder(
    account.balance ?? 0,
    account.emergencyBuffer ?? DEFAULT_EMERGENCY_BUFFER,
    upcomingFees,
    currency
  );

  if (reminder) {
    await maybeSendReminderPush(userId, reminder);
  }

  return {
    account: {
      balance: account.balance ?? 0,
      emergencyBuffer: account.emergencyBuffer ?? DEFAULT_EMERGENCY_BUFFER,
      currency,
    },
    transactions,
    recurringFees,
    upcomingFees: upcomingFees.sort((a, b) => new Date(a.nextDueDate).getTime() - new Date(b.nextDueDate).getTime()),
    reminder,
  };
}
