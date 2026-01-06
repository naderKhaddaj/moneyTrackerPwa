import { z } from "zod";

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
});

export const updateCategorySchema = z.object({
  name: z.string().min(1).max(60).optional(),
  description: z.string().max(160).optional().or(z.literal("")),
  goalAmount: z.coerce.number().min(0).optional().nullable(),
});

export const salarySettingSchema = z.object({
  salaryAmount: z.coerce.number().min(0),
  currency: z.string().min(1).max(10),
});

export const salaryPaySchema = z.object({
  monthKey: z.string().regex(/^\d{4}-\d{2}$/),
  date: z.string().datetime().optional(),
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
  date: z.string().datetime().optional(),
  note: z.string().max(160).optional(),
  incomeSource: z.string().min(1).optional(),
  expenseCategoryId: z.string().optional(),
  paymentSource: z.string().optional(),
  savingsCategoryId: z.string().optional(),
  depositSource: z.enum(["available"]).optional(),
});

export const savingsSpendSchema = z.object({
  savingsCategoryId: z.string(),
  expenseCategoryId: z.string(),
  amount: z.coerce.number().positive(),
  date: z.string().datetime().optional(),
  note: z.string().max(160).optional(),
});

export const monthQuerySchema = z.object({
  monthKey: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});
