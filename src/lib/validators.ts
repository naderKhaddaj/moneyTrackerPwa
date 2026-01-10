import { z } from "zod";

const optionalDateString = z.preprocess(
  (value) => {
    if (value === undefined || value === null) return undefined;
    if (typeof value === "string") {
      const trimmed = value.trim();
      return trimmed === "" ? undefined : trimmed;
    }
    return value;
  },
  z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), { message: "Invalid date" })
    .optional(),
);

const requiredDateString = z.preprocess(
  (value) => {
    if (value instanceof Date) {
      return value.toISOString();
    }
    if (typeof value === "string") {
      return value.trim();
    }
    return value;
  },
  z
    .string()
    .min(1)
    .refine((value) => !Number.isNaN(Date.parse(value)), { message: "Invalid date" }),
);

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const loginSchema = registerSchema;

export const categorySchema = z.object({
  name: z.string().min(1).max(60),
  type: z.enum(["expense", "savings"]),
  description: z.string().max(160).optional().or(z.literal("")),
  goalAmount: z.coerce.number().min(0).optional(),
  autoTransferAmount: z.coerce.number().min(0).optional(),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1).max(60).optional(),
  description: z.string().max(160).optional().or(z.literal("")),
  goalAmount: z.coerce.number().min(0).optional().nullable(),
  autoTransferAmount: z.coerce.number().min(0).optional().nullable(),
});

export const salarySettingSchema = z.object({
  salaryAmount: z.coerce.number().min(0),
  currency: z.string().min(1).max(10),
});

export const salaryPaySchema = z.object({
  monthKey: z.string().regex(/^\d{4}-\d{2}$/),
  date: optionalDateString,
  salaryAmountUsed: z.coerce.number().min(0).optional(),
  savingSplits: z
    .array(
      z.object({
        savingsCategoryId: z.string(),
        amount: z.coerce.number().min(0),
        note: z.string().max(160).optional(),
      }),
    )
    .optional(),
});

export const transactionSchema = z.object({
  type: z.enum(["income", "expense", "savings_deposit"]),
  amount: z.coerce.number().positive(),
  date: optionalDateString,
  note: z.string().max(160).optional(),
  incomeSource: z.string().min(1).optional(),
  expenseCategoryId: z.string().optional(),
  paymentSource: z.string().optional(),
  savingsCategoryId: z.string().optional(),
  depositSource: z.enum(["available"]).optional(),
  depositToSavingsCategoryId: z.string().optional(),
});

export const updateTransactionSchema = z.object({
  amount: z.coerce.number().positive().optional(),
  date: optionalDateString,
  note: z.string().max(160).optional(),
  expenseCategoryId: z.string().optional(),
  paymentSource: z.string().optional(),
  savingsCategoryId: z.string().optional(),
  incomeSource: z.string().min(1).optional(),
  depositToSavingsCategoryId: z.string().optional().nullable(),
});

export const savingsSpendSchema = z.object({
  savingsCategoryId: z.string(),
  expenseCategoryId: z.string(),
  amount: z.coerce.number().positive(),
  date: optionalDateString,
  note: z.string().max(160).optional(),
});

export const monthQuerySchema = z.object({
  monthKey: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const cardTransferSchema = z.object({
  action: z.enum(["fill", "withdraw"]),
  amount: z.coerce.number().positive(),
  note: z.string().max(160).optional(),
});

export const cardAccountSettingsSchema = z.object({
  emergencyBuffer: z.coerce.number().min(0).max(100000),
});

export const cardRecurringFeeSchema = z.object({
  name: z.string().min(1).max(80),
  amount: z.coerce.number().positive(),
  nextDueDate: requiredDateString,
  repeatIntervalDays: z.coerce.number().int().min(1).max(365).default(30),
  leadDays: z.coerce.number().int().min(0).max(60).default(5),
  autoDeduct: z.boolean().optional(),
  note: z.string().max(160).optional(),
});

export const cardRecurringFeeUpdateSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  amount: z.coerce.number().positive().optional(),
  nextDueDate: requiredDateString.optional(),
  repeatIntervalDays: z.coerce.number().int().min(1).max(365).optional(),
  leadDays: z.coerce.number().int().min(0).max(60).optional(),
  autoDeduct: z.boolean().optional(),
  note: z.string().max(160).optional(),
});

const pushKeysSchema = z.object({
  p256dh: z.string().min(1),
  auth: z.string().min(1),
});

export const pushSubscriptionSchema = z.object({
  subscription: z.object({
    endpoint: z.string().url(),
    keys: pushKeysSchema,
  }),
  userAgent: z.string().optional(),
});

export const pushTestSchema = z.object({
  title: z.string().optional(),
  body: z.string().optional(),
});
