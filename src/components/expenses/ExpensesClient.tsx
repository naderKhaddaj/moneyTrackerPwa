"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { PageHeader } from "@/components/layout/PageHeader";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { useMonth } from "@/hooks/useMonth";
import { useTransactions } from "@/hooks/useTransactions";
import { useCategories } from "@/hooks/useCategories";
import { useSalarySettings } from "@/hooks/useSalarySettings";
import { formatCurrency } from "@/utils/currency";

export function ExpensesClient() {
  const month = useMonth();
  const { transactions, refresh } = useTransactions({ monthKey: month.monthKey, type: "expense" });
  const { categories: expenseCategories } = useCategories("expense");
  const { categories: savingsCategories } = useCategories("savings");
  const { settings } = useSalarySettings();
  const currency = settings?.currency || "USD";

  const [expenseAmount, setExpenseAmount] = useState(0);
  const [expenseCategoryId, setExpenseCategoryId] = useState<string>("");
  const [paymentSource, setPaymentSource] = useState<"available" | "savings">("available");
  const [savingsCategoryId, setSavingsCategoryId] = useState<string>("");
  const [expenseDate, setExpenseDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [expenseNote, setExpenseNote] = useState("");
  const [savingExpense, setSavingExpense] = useState(false);
  const [expenseMessage, setExpenseMessage] = useState<string | null>(null);

  const [spendAmount, setSpendAmount] = useState(0);
  const [spendExpenseCategoryId, setSpendExpenseCategoryId] = useState<string>("");
  const [spendSavingsCategoryId, setSpendSavingsCategoryId] = useState<string>("");
  const [spendNote, setSpendNote] = useState("");
  const [spendDate, setSpendDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [spendMessage, setSpendMessage] = useState<string | null>(null);
  const [savingSpend, setSavingSpend] = useState(false);

  const totals = useMemo(() => {
    return transactions.reduce(
      (acc, txn) => {
        if (txn.paymentSource?.startsWith("savings")) {
          acc.savings += txn.amount;
        } else {
          acc.available += txn.amount;
        }
        return acc;
      },
      { available: 0, savings: 0 }
    );
  }, [transactions]);

  useEffect(() => {
    if (!expenseCategoryId && expenseCategories.length) {
      setExpenseCategoryId(expenseCategories[0]._id);
    }
  }, [expenseCategories, expenseCategoryId]);

  useEffect(() => {
    if (!spendExpenseCategoryId && expenseCategories.length) {
      setSpendExpenseCategoryId(expenseCategories[0]._id);
    }
  }, [expenseCategories, spendExpenseCategoryId]);

  useEffect(() => {
    if (!savingsCategoryId && savingsCategories.length) {
      setSavingsCategoryId(savingsCategories[0]._id);
    }
  }, [savingsCategories, savingsCategoryId]);

  useEffect(() => {
    if (!spendSavingsCategoryId && savingsCategories.length) {
      setSpendSavingsCategoryId(savingsCategories[0]._id);
    }
  }, [savingsCategories, spendSavingsCategoryId]);

  async function handleExpenseSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSavingExpense(true);
    setExpenseMessage(null);
    try {
      if (!expenseCategoryId) {
        throw new Error("Choose a category");
      }
      if (paymentSource === "savings" && !savingsCategoryId) {
        throw new Error("Choose a savings category");
      }
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "expense",
          amount: expenseAmount,
          expenseCategoryId,
          paymentSource:
            paymentSource === "savings" ? `savings:${savingsCategoryId}` : "available",
          savingsCategoryId: paymentSource === "savings" ? savingsCategoryId : undefined,
          date: expenseDate,
          note: expenseNote,
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to save expense");
      }
      setExpenseAmount(0);
      setExpenseNote("");
      refresh();
      setExpenseMessage("Saved");
    } catch (error) {
      setExpenseMessage(error instanceof Error ? error.message : "Unable to save expense");
    } finally {
      setSavingExpense(false);
    }
  }

  async function handleSpendSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSavingSpend(true);
    setSpendMessage(null);
    try {
      const response = await fetch("/api/savings/spend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: spendAmount,
          savingsCategoryId: spendSavingsCategoryId,
          expenseCategoryId: spendExpenseCategoryId,
          date: spendDate,
          note: spendNote,
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to spend from savings");
      }
      setSpendAmount(0);
      setSpendNote("");
      refresh();
      setSpendMessage("Recorded");
    } catch (error) {
      setSpendMessage(error instanceof Error ? error.message : "Unable to record spend");
    } finally {
      setSavingSpend(false);
    }
  }

  return (
    <div>
      <PageHeader title="Expenses" subtitle="Track categories and payment sources" />

      <section className="card">
        <p className="section-title">Add expense</p>
        <form onSubmit={handleExpenseSubmit} className="space-y-3">
          <Input
            type="number"
            min={0}
            step="0.01"
            placeholder="Amount"
            value={expenseAmount}
            onChange={(e) => setExpenseAmount(Number(e.target.value))}
            required
          />
          <Select value={expenseCategoryId} onChange={(e) => setExpenseCategoryId(e.target.value)} required>
            <option value="">Select category</option>
            {expenseCategories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </Select>
          {expenseCategories.length === 0 && (
            <p className="text-sm text-gray-500">
              Create expense categories in Settings to classify spending.
            </p>
          )}
          <div className="flex gap-3 text-sm">
            <button
              type="button"
              className={`flex-1 rounded-2xl border px-3 py-2 ${
                paymentSource === "available" ? "border-primary text-primary" : "border-black/10"
              }`}
              onClick={() => setPaymentSource("available")}
            >
              Available balance
            </button>
            <button
              type="button"
              className={`flex-1 rounded-2xl border px-3 py-2 ${
                paymentSource === "savings" ? "border-primary text-primary" : "border-black/10"
              }`}
              onClick={() => setPaymentSource("savings")}
            >
              Savings
            </button>
          </div>
          {paymentSource === "savings" && (
            <div className="space-y-2">
              <Select value={savingsCategoryId} onChange={(e) => setSavingsCategoryId(e.target.value)} required>
                <option value="">Select savings category</option>
                {savingsCategories.map((category) => (
                  <option key={category._id} value={category._id}>
                    {category.name}
                  </option>
                ))}
              </Select>
              {savingsCategories.length === 0 && (
                <p className="text-sm text-gray-500">
                  Create savings categories to spend from locked funds.
                </p>
              )}
            </div>
          )}
          <Input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
          <Textarea
            rows={2}
            placeholder="Optional note"
            value={expenseNote}
            onChange={(e) => setExpenseNote(e.target.value)}
          />
          {expenseMessage && <p className="text-sm text-gray-600">{expenseMessage}</p>}
          <Button type="submit" disabled={savingExpense}>
            {savingExpense ? "Saving..." : "Save expense"}
          </Button>
        </form>
      </section>

      <section className="card mt-5">
        <p className="section-title">Spend from savings</p>
        <form onSubmit={handleSpendSubmit} className="space-y-3">
          <Input
            type="number"
            min={0}
            step="0.01"
            placeholder="Amount"
            value={spendAmount}
            onChange={(e) => setSpendAmount(Number(e.target.value))}
            required
          />
          <Select value={spendSavingsCategoryId} onChange={(e) => setSpendSavingsCategoryId(e.target.value)} required>
            <option value="">Savings category</option>
            {savingsCategories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </Select>
          {savingsCategories.length === 0 && (
            <p className="text-sm text-gray-500">
              Add a savings category in Settings to unlock this flow.
            </p>
          )}
          <Select value={spendExpenseCategoryId} onChange={(e) => setSpendExpenseCategoryId(e.target.value)} required>
            <option value="">Expense category</option>
            {expenseCategories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </Select>
          {expenseCategories.length === 0 && (
            <p className="text-sm text-gray-500">Add an expense category first in Settings.</p>
          )}
          <Input type="date" value={spendDate} onChange={(e) => setSpendDate(e.target.value)} />
          <Textarea
            rows={2}
            placeholder="Optional note"
            value={spendNote}
            onChange={(e) => setSpendNote(e.target.value)}
          />
          {spendMessage && <p className="text-sm text-gray-600">{spendMessage}</p>}
          <Button type="submit" disabled={savingSpend}>
            {savingSpend ? "Saving..." : "Record spend"}
          </Button>
        </form>
      </section>

      <section className="card mt-5">
        <div className="flex items-center justify-between">
          <p className="section-title mb-0">This month</p>
          <div className="flex items-center gap-2 text-sm">
            <button type="button" onClick={month.previous} className="text-gray-500">
              ◀
            </button>
            <span>{month.displayLabel}</span>
            <button type="button" onClick={month.next} className="text-gray-500">
              ▶
            </button>
          </div>
        </div>
        <div className="flex gap-3 text-sm">
          <div className="flex-1 rounded-2xl bg-muted p-3 text-center">
            <p className="text-gray-500">Available</p>
            <p className="text-lg font-semibold">{formatCurrency(totals.available, currency)}</p>
          </div>
          <div className="flex-1 rounded-2xl bg-muted p-3 text-center">
            <p className="text-gray-500">Savings</p>
            <p className="text-lg font-semibold">{formatCurrency(totals.savings, currency)}</p>
          </div>
        </div>
        <div className="mt-4 space-y-3">
          {transactions.length === 0 && <p className="text-sm text-gray-500">No expenses recorded.</p>}
          {transactions.map((txn) => (
            <div key={txn._id} className="rounded-2xl border border-black/5 p-3 text-sm">
              <div className="flex justify-between">
                <div>
                  <p className="font-semibold">
                    {expenseCategories.find((cat) => cat._id === txn.expenseCategoryId)?.name || "Expense"}
                  </p>
                  {txn.note && <p className="text-gray-500">{txn.note}</p>}
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatCurrency(txn.amount, currency)}</p>
                  <p className="text-xs text-gray-500">{format(new Date(txn.date), "MMM d")}</p>
                </div>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                Paid from {txn.paymentSource?.startsWith("savings") ? "savings" : "available"}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
