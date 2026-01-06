"use client";

import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useSalarySettings, SalaryResponse } from "@/hooks/useSalarySettings";
import { useCategories } from "@/hooks/useCategories";
import { useMonth } from "@/hooks/useMonth";
import { useMonthSummary } from "@/hooks/useMonthSummary";
import { formatCurrency } from "@/utils/currency";

type Props = {
  initialSettings?: SalaryResponse | null;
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
  const [splits, setSplits] = useState<Array<{ id: string; savingsCategoryId: string; amount: number; note?: string }>>([]);
  const [submitting, setSubmitting] = useState(false);
  const [payMessage, setPayMessage] = useState<string | null>(null);

  useEffect(() => {
    if (settings) {
      setSalaryAmount(settings.salaryAmount);
      setCurrency(settings.currency);
    }
  }, [settings]);

  function createSplitId() {
    return Math.random().toString(36).slice(2);
  }

  function addSplit() {
    if (!savingCategories.length) return;
    setSplits((prev) => [
      ...prev,
      { id: createSplitId(), savingsCategoryId: savingCategories[0]._id, amount: 0 },
    ]);
  }

  function updateSplit(id: string, updates: Partial<{ savingsCategoryId: string; amount: number; note?: string }>) {
    setSplits((prev) => prev.map((split) => (split.id === id ? { ...split, ...updates } : split)));
  }

  function removeSplit(id: string) {
    setSplits((prev) => prev.filter((split) => split.id !== id));
  }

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

    const totalSplit = splits.reduce((sum, split) => sum + (split.amount || 0), 0);
    if (totalSplit > salaryAmount) {
      setPayMessage("Savings plan exceeds salary amount");
      setSubmitting(false);
      return;
    }
    try {
      const response = await fetch("/api/salary/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthKey: month.monthKey,
          salaryAmountUsed: salaryAmount,
          savingSplits: splits.map(({ savingsCategoryId, amount, note }) => ({
            savingsCategoryId,
            amount,
            note,
          })),
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to mark salary as paid");
      }
      setPayMessage("Salary recorded");
      setSplits([]);
      refreshSummary();
    } catch (error) {
      setPayMessage(error instanceof Error ? error.message : "Unable to submit");
    } finally {
      setSubmitting(false);
    }
  }

  const salaryAlreadyPaid = (summary?.salaryPaid || 0) > 0;
  const totalSplitPreview = useMemo(
    () => splits.reduce((sum, split) => sum + (split.amount || 0), 0),
    [splits]
  );

  return (
    <div>
      <PageHeader
        title="Salary plan"
        subtitle="Salary amount, payment, and rollovers"
      />

      <section className="card">
        <p className="section-title">Salary settings</p>
        <form onSubmit={handleSettingsSubmit} className="space-y-3">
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
          {feedback && <p className="text-sm text-gray-500">{feedback}</p>}
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save settings"}
          </Button>
        </form>
      </section>

      <section className="card mt-5">
        <div className="flex items-center justify-between">
          <p className="section-title mb-0">Mark salary as paid</p>
          <div className="flex items-center gap-2 rounded-2xl bg-muted px-3 py-2 text-sm">
            <button type="button" onClick={month.previous} className="text-gray-500">
              ◀
            </button>
            <span>{month.displayLabel}</span>
            <button type="button" onClick={month.next} className="text-gray-500">
              ▶
            </button>
          </div>
        </div>
        {salaryAlreadyPaid ? (
          <p className="text-sm text-green-600">Salary already recorded for this month.</p>
        ) : (
          <p className="text-sm text-gray-500">Remaining balance moves to savings automatically.</p>
        )}
        <form onSubmit={handleSalaryPay} className="mt-4 space-y-4">
          <div className="rounded-2xl bg-muted p-3 text-sm">
            <div className="flex justify-between">
              <span>Planned amount</span>
              <span>{formatCurrency(salaryAmount || 0, currency)}</span>
            </div>
            {splits.length > 0 && (
              <div className="mt-1 flex justify-between text-xs text-gray-600">
                <span>Savings plan</span>
                <span>{formatCurrency(totalSplitPreview, currency)}</span>
              </div>
            )}
          </div>
          <div className="space-y-3">
            <p className="text-sm font-semibold">Savings plan</p>
            {splits.map((split) => (
              <div key={split.id} className="rounded-2xl border border-black/5 p-3">
                <div className="flex gap-2">
                  <Select
                    value={split.savingsCategoryId}
                    onChange={(e) => updateSplit(split.id, { savingsCategoryId: e.target.value })}
                    required
                  >
                    {savingCategories.map((category) => (
                      <option key={category._id} value={category._id}>
                        {category.name}
                      </option>
                    ))}
                  </Select>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={split.amount}
                    onChange={(e) => updateSplit(split.id, { amount: Number(e.target.value) })}
                    placeholder="Amount"
                  />
                </div>
                <Input
                  className="mt-2"
                  placeholder="Note"
                  value={split.note || ""}
                  onChange={(e) => updateSplit(split.id, { note: e.target.value })}
                />
                <button type="button" className="mt-2 text-sm text-danger" onClick={() => removeSplit(split.id)}>
                  Remove
                </button>
              </div>
            ))}
            {savingCategories.length === 0 && (
              <p className="text-sm text-gray-500">
                Create a savings category first in Settings or the Savings tab.
              </p>
            )}
            <Button type="button" variant="secondary" onClick={addSplit} disabled={!savingCategories.length}>
              Add split
            </Button>
          </div>
          {payMessage && <p className="text-sm text-gray-500">{payMessage}</p>}
          <Button type="submit" disabled={salaryAlreadyPaid || submitting}>
            {salaryAlreadyPaid ? "Already paid" : submitting ? "Recording..." : "Mark as paid"}
          </Button>
        </form>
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
