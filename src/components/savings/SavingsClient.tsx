"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { PageHeader } from "@/components/layout/PageHeader";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { useSavingsGoals } from "@/hooks/useSavingsGoals";
import { useCategories } from "@/hooks/useCategories";
import { useSalarySettings } from "@/hooks/useSalarySettings";
import { SavingsGoalCard } from "@/components/savings/SavingsGoalCard";
import { formatCurrency } from "@/utils/currency";

export function SavingsClient() {
  const { goals, refresh } = useSavingsGoals();
  const { categories: savingsCategories } = useCategories("savings");
  const { categories: expenseCategories } = useCategories("expense");
  const { settings } = useSalarySettings();
  const currency = settings?.currency || "USD";

  const [depositAmount, setDepositAmount] = useState(0);
  const [depositCategoryId, setDepositCategoryId] = useState<string>("");
  const [depositDate, setDepositDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [depositNote, setDepositNote] = useState("");
  const [savingDeposit, setSavingDeposit] = useState(false);
  const [depositMessage, setDepositMessage] = useState<string | null>(null);

  const [spendAmount, setSpendAmount] = useState(0);
  const [spendSavingsCategoryId, setSpendSavingsCategoryId] = useState<string>("");
  const [spendExpenseCategoryId, setSpendExpenseCategoryId] = useState<string>("");
  const [spendDate, setSpendDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [spendNote, setSpendNote] = useState("");
  const [spendMessage, setSpendMessage] = useState<string | null>(null);
  const [savingSpend, setSavingSpend] = useState(false);
  const [showDepositForm, setShowDepositForm] = useState(false);
  const [showSpendForm, setShowSpendForm] = useState(false);

  const totalSavings = useMemo(() => goals.reduce((sum, goal) => sum + goal.currentAmount, 0), [goals]);

  useEffect(() => {
    if (!depositCategoryId && savingsCategories.length) {
      setDepositCategoryId(savingsCategories[0]._id);
    }
  }, [savingsCategories, depositCategoryId]);

  useEffect(() => {
    if (!spendSavingsCategoryId && savingsCategories.length) {
      setSpendSavingsCategoryId(savingsCategories[0]._id);
    }
  }, [savingsCategories, spendSavingsCategoryId]);

  useEffect(() => {
    if (!spendExpenseCategoryId && expenseCategories.length) {
      setSpendExpenseCategoryId(expenseCategories[0]._id);
    }
  }, [expenseCategories, spendExpenseCategoryId]);

  async function handleDeposit(event: React.FormEvent) {
    event.preventDefault();
    setSavingDeposit(true);
    setDepositMessage(null);
    try {
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "savings_deposit",
          amount: depositAmount,
          savingsCategoryId: depositCategoryId,
          date: depositDate,
          note: depositNote,
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to save deposit");
      }
      setDepositAmount(0);
      setDepositNote("");
      refresh();
      setDepositMessage("Saved");
    } catch (error) {
      setDepositMessage(error instanceof Error ? error.message : "Unable to save deposit");
    } finally {
      setSavingDeposit(false);
    }
  }

  async function handleSpend(event: React.FormEvent) {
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
        throw new Error(data.message || "Unable to record spend");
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
      <PageHeader title="Savings" subtitle="Locked funds, goals, and withdrawals" />

      <section className="card">
        <div className="flex items-center justify-between">
          <p className="section-title mb-0">Total savings</p>
          <span className="text-sm text-gray-500">{goals.length} categories</span>
        </div>
        <p className="text-3xl font-semibold">{formatCurrency(totalSavings, currency)}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" variant={showDepositForm ? "primary" : "secondary"} onClick={() => setShowDepositForm((prev) => !prev)}>
            {showDepositForm ? "Hide deposit" : "Add deposit"}
          </Button>
          <Button type="button" variant={showSpendForm ? "primary" : "secondary"} onClick={() => setShowSpendForm((prev) => !prev)}>
            {showSpendForm ? "Hide spend" : "Spend from savings"}
          </Button>
        </div>
      </section>

      {showDepositForm && (
        <section className="card mt-5">
          <p className="section-title">Add deposit</p>
          <form onSubmit={handleDeposit} className="space-y-3">
            <Input
            type="number"
            min={0}
            step="0.01"
            placeholder="Amount"
            value={depositAmount}
            onChange={(e) => setDepositAmount(Number(e.target.value))}
            required
          />
          <Select value={depositCategoryId} onChange={(e) => setDepositCategoryId(e.target.value)} required>
            <option value="">Savings category</option>
            {savingsCategories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </Select>
          {savingsCategories.length === 0 && (
            <p className="text-sm text-gray-500">Add a savings category in Settings first.</p>
          )}
          <Input type="date" value={depositDate} onChange={(e) => setDepositDate(e.target.value)} />
          <Textarea
            rows={2}
            placeholder="Optional note"
            value={depositNote}
            onChange={(e) => setDepositNote(e.target.value)}
          />
            {depositMessage && <p className="text-sm text-gray-600">{depositMessage}</p>}
            <Button type="submit" disabled={savingDeposit}>
              {savingDeposit ? "Saving..." : "Add deposit"}
            </Button>
          </form>
        </section>
      )}

      {showSpendForm && (
        <section className="card mt-5">
          <p className="section-title">Spend from savings</p>
          <form onSubmit={handleSpend} className="space-y-3">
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
          <Select value={spendExpenseCategoryId} onChange={(e) => setSpendExpenseCategoryId(e.target.value)} required>
            <option value="">Expense category</option>
            {expenseCategories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </Select>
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
      )}

      <section className="mt-6 space-y-4">
        {goals.length === 0 && (
          <p className="text-center text-sm text-gray-500">
            Create savings categories and goals to see progress here.
          </p>
        )}
        {goals.map((goal) => (
          <SavingsGoalCard key={goal.categoryId} goal={goal} currency={currency} />
        ))}
      </section>
    </div>
  );
}
