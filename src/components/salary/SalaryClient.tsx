"use client";

import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useSalarySettings, SalaryResponse } from "@/hooks/useSalarySettings";
import { useCategories } from "@/hooks/useCategories";
import { useMonth } from "@/hooks/useMonth";
import { useMonthSummary } from "@/hooks/useMonthSummary";
import { useSavingsGoals } from "@/hooks/useSavingsGoals";
import { formatCurrency } from "@/utils/currency";
import { Category, SavingsGoalSummary } from "@/types";

type Props = {
  initialSettings?: SalaryResponse | null;
};

type SalaryPlanOption = {
  category: Category;
  goal?: SavingsGoalSummary;
  plannedAmount: number;
  remainingAmount: number;
};

export function SalaryClient({ initialSettings }: Props) {
  const { settings, refresh } = useSalarySettings(initialSettings);
  const [salaryAmount, setSalaryAmount] = useState(settings?.salaryAmount || 0);
  const [currency, setCurrency] = useState(settings?.currency || "USD");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const month = useMonth();
  const { summary, refresh: refreshSummary } = useMonthSummary(month.monthKey);
  const { categories: savingCategories } = useCategories("savings");
  const { goals, refresh: refreshGoals } = useSavingsGoals();
  const [planSelections, setPlanSelections] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [payMessage, setPayMessage] = useState<string | null>(null);
  const [removingSalary, setRemovingSalary] = useState(false);
  const [showSettingsForm, setShowSettingsForm] = useState(false);
  const [showPayForm, setShowPayForm] = useState(false);

  useEffect(() => {
    if (settings) {
      setSalaryAmount(settings.salaryAmount);
      setCurrency(settings.currency);
    }
  }, [settings]);

  const goalMap = useMemo(() => {
    const map = new Map<string, SavingsGoalSummary>();
    goals.forEach((goal) => {
      map.set(goal.categoryId, goal);
    });
    return map;
  }, [goals]);

  const automaticPlans = useMemo(() => {
    return savingCategories
      .map((category) => {
        const autoAmount = category.autoTransferAmount ?? 0;
        if (!autoAmount || autoAmount <= 0) {
          return null;
        }
        const goal = goalMap.get(category._id);
        const hasGoal = goal?.goalAmount && goal.goalAmount > 0;
        const remaining = hasGoal ? Math.max(goal?.remainingAmount ?? 0, 0) : Number.POSITIVE_INFINITY;
        if (hasGoal && remaining <= 0) {
          return null;
        }
        const plannedAmount = hasGoal ? Math.min(autoAmount, remaining) : autoAmount;
        if (!plannedAmount || plannedAmount <= 0) {
          return null;
        }
        return {
          category,
          goal,
          plannedAmount,
          remainingAmount: remaining,
        } as SalaryPlanOption;
      })
      .filter(Boolean) as SalaryPlanOption[];
  }, [savingCategories, goalMap]);

  useEffect(() => {
    setPlanSelections((prev) => {
      const next: Record<string, boolean> = {};
      automaticPlans.forEach((plan) => {
        next[plan.category._id] = prev[plan.category._id] ?? true;
      });
      return next;
    });
  }, [automaticPlans]);

  const selectedPlanTotal = useMemo(
    () =>
      automaticPlans.reduce(
        (sum, plan) => ((planSelections[plan.category._id] ?? true) ? sum + plan.plannedAmount : sum),
        0
      ),
    [automaticPlans, planSelections]
  );

  async function handleSettingsSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/salary/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ salaryAmount, currency }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to save settings");
      }
      setFeedback("Saved");
      refresh();
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Unable to save settings");
    } finally {
      setSaving(false);
    }
  }

  async function handleSalaryPay(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setPayMessage(null);

    if (selectedPlanTotal > salaryAmount) {
      setPayMessage("Savings plan exceeds salary amount");
      setSubmitting(false);
      return;
    }
    const activePlans = automaticPlans.filter((plan) => planSelections[plan.category._id] ?? true);
    try {
      const response = await fetch("/api/salary/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthKey: month.monthKey,
          salaryAmountUsed: salaryAmount,
          savingSplits: activePlans.map((plan) => ({
            savingsCategoryId: plan.category._id,
            amount: plan.plannedAmount,
          })),
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to mark salary as paid");
      }
      setPayMessage("Salary recorded");
      refreshSummary();
      refreshGoals();
      refresh();
    } catch (error) {
      setPayMessage(error instanceof Error ? error.message : "Unable to submit");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUndoSalary() {
    setRemovingSalary(true);
    setPayMessage(null);
    try {
      const response = await fetch(`/api/salary/pay?monthKey=${month.monthKey}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to remove salary");
      }
      setPayMessage("Salary entry removed");
      refreshSummary();
      refreshGoals();
      refresh();
    } catch (error) {
      setPayMessage(error instanceof Error ? error.message : "Unable to remove salary");
    } finally {
      setRemovingSalary(false);
    }
  }

  const salaryAlreadyPaid = (summary?.salaryPaid || 0) > 0;

  return (
    <div>
      <PageHeader
        title="Salary plan"
        subtitle="Salary amount, payment, and rollovers"
      />

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="section-title mb-0">Salary settings</p>
            <p className="text-xs text-gray-500">Base amount and currency are used across reports.</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant={showSettingsForm ? "primary" : "secondary"}
            onClick={() => setShowSettingsForm((prev) => !prev)}
          >
            {showSettingsForm ? "Hide form" : "Edit settings"}
          </Button>
        </div>
        {showSettingsForm && (
          <form onSubmit={handleSettingsSubmit} className="surface mt-4 space-y-3">
            <Input
              type="number"
              min={0}
              step="0.01"
              value={salaryAmount}
              onChange={(e) => setSalaryAmount(Number(e.target.value))}
              placeholder="Monthly salary"
              required
            />
            <Input
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              placeholder="Currency (USD)"
              maxLength={5}
              required
            />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Saving..." : "Save settings"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setShowSettingsForm(false)}
              >
                Done
              </Button>
            </div>
            {feedback && <p className="text-xs text-gray-500">{feedback}</p>}
          </form>
        )}
      </section>

      <section className="card mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="section-title mb-0">Mark salary as paid</p>
            <p className="text-xs text-gray-500">Record monthly payout and send planned savings.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-[24px] border border-white/15 bg-white/5 px-4 py-2 text-sm">
              <button type="button" onClick={month.previous} className="text-gray-500">
                ◀
              </button>
              <span className="font-semibold">{month.displayLabel}</span>
              <button type="button" onClick={month.next} className="text-gray-500">
                ▶
              </button>
            </div>
            <Button
              type="button"
              size="sm"
              variant={showPayForm ? "primary" : "secondary"}
              onClick={() => setShowPayForm((prev) => !prev)}
            >
              {showPayForm ? "Hide form" : "Mark as paid"}
            </Button>
          </div>
        </div>
        {salaryAlreadyPaid ? (
          <div className="mt-4 space-y-2">
            <p className="text-sm text-green-500">Salary already recorded for this month.</p>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleUndoSalary}
              disabled={removingSalary || submitting}
            >
              {removingSalary ? "Removing..." : "Remove salary record"}
            </Button>
          </div>
        ) : (
          <p className="mt-4 text-sm text-gray-500">Remaining balance moves to savings automatically.</p>
        )}
        {showPayForm && (
          <form onSubmit={handleSalaryPay} className="mt-4 space-y-4">
            <div className="surface space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Planned salary</span>
                <span className="font-semibold">{formatCurrency(salaryAmount || 0, currency)}</span>
              </div>
              {automaticPlans.length > 0 && (
                <div className="flex justify-between text-xs text-gray-500">
                  <span>Selected savings</span>
                  <span>{formatCurrency(selectedPlanTotal, currency)}</span>
                </div>
              )}
            </div>
            <div className="space-y-3">
              <p className="text-sm font-semibold">Automatic savings</p>
              {automaticPlans.length === 0 ? (
                <p className="text-sm text-gray-500">
                  Set monthly transfer amounts on your savings categories to plan automatic
                  deductions.
                </p>
              ) : (
                <div className="space-y-2">
                  {automaticPlans.map((plan) => {
                    const goalInfo = plan.goal?.goalAmount && plan.goal.goalAmount > 0;
                    const adjustedAmount =
                      plan.goal && goalInfo && plan.plannedAmount !== (plan.category.autoTransferAmount ?? 0);
                    return (
                      <label
                        key={plan.category._id}
                        className="surface flex items-start gap-3 text-sm"
                      >
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={planSelections[plan.category._id] ?? true}
                          onChange={(e) =>
                            setPlanSelections((prev) => ({
                              ...prev,
                              [plan.category._id]: e.target.checked,
                            }))
                          }
                        />
                        <div className="flex-1">
                          <div className="flex justify-between">
                            <p className="font-semibold">{plan.category.name}</p>
                            <span>{formatCurrency(plan.plannedAmount, currency)}</span>
                          </div>
                          <p className="text-xs text-gray-500">
                            {goalInfo && plan.goal
                              ? `${formatCurrency(plan.goal.remainingAmount, currency)} remaining`
                              : "Auto transfer planned"}
                          </p>
                          {adjustedAmount && (
                            <p className="text-xs text-gray-500">Adjusted to finish the goal this month.</p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            {payMessage && <p className="text-sm text-gray-500">{payMessage}</p>}
            <Button type="submit" disabled={salaryAlreadyPaid || submitting}>
              {salaryAlreadyPaid ? "Already paid" : submitting ? "Recording..." : "Mark as paid"}
            </Button>
          </form>
        )}
      </section>

      <section className="card mt-5">
        <p className="section-title">Salary history</p>
        <div className="space-y-2 text-sm">
          {settings?.history?.map((entry) => (
            <div key={entry._id} className="flex justify-between">
              <span>{entry.monthKey}</span>
              <span>{formatCurrency(entry.amount, settings?.currency || currency)}</span>
            </div>
          )) || <p className="text-gray-500">No salary transactions yet.</p>}
       </div>
     </section>
    </div>
  );
}
