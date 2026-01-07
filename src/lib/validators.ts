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
});

export const updateTransactionSchema = z.object({
  amount: z.coerce.number().positive().optional(),
  date: optionalDateString,
  note: z.string().max(160).optional(),
  expenseCategoryId: z.string().optional(),
  paymentSource: z.string().optional(),
  savingsCategoryId: z.string().optional(),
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
