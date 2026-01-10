export type SessionUser = {
  id: string;
  email: string;
};

export type CategoryType = "expense" | "savings";

export type Category = {
  _id: string;
  type: CategoryType;
  name: string;
  description?: string;
  goalAmount?: number | null;
  autoTransferAmount?: number | null;
  isSystem?: boolean;
};

export type TransactionType =
  | "salary_payment"
  | "income"
  | "expense"
  | "savings_deposit";

export type Transaction = {
  _id: string;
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

export type SalarySettings = {
  salaryAmount: number;
  currency: string;
};

export type MonthSummary = {
  monthKey: string;
  salaryPaid: number;
  additionalIncome: number;
  expensesFromAvailable: number;
  expensesFromSavings: number;
  savingsDeposits: number;
  availableBalance: number;
  savingsTotal: number;
  savingsByCategory: Array<{ categoryId: string; name: string; total: number }>;
  comparison?: {
    previousMonthKey: string;
    spendingDifference: number;
  };
  spendingByCategory: Array<{ categoryId: string; name: string; total: number }>;
};

export type SpendingTrendPoint = {
  monthKey: string;
  total: number;
};

export type SavingsGoalSummary = {
  categoryId: string;
  name: string;
  goalAmount?: number | null;
  currentAmount: number;
  progressPercent: number;
  remainingAmount: number;
  monthsToGoal?: number;
  averageMonthlyContribution?: number;
};

export type CardTransactionType = "deposit" | "withdrawal" | "recurring_fee";

export type CardTransaction = {
  _id: string;
  type: CardTransactionType;
  amount: number;
  createdAt: string;
  note?: string;
  recurringFeeId?: string | null;
  resultingBalance?: number;
};

export type CardRecurringFee = {
  _id: string;
  name: string;
  amount: number;
  nextDueDate: string;
  repeatIntervalDays: number;
  leadDays: number;
  autoDeduct: boolean;
  lastProcessedAt?: string | null;
  lastFailedAt?: string | null;
};

export type CardTopUpReminder = {
  dueDate: string;
  feeName: string;
  shortfall: number;
  recommendedTopUp: number;
  leadDays: number;
  message: string;
};
