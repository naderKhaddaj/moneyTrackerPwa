"use client";

import { useState } from "react";
import { format } from "date-fns";
import { PageHeader } from "@/components/layout/PageHeader";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { useMonth } from "@/hooks/useMonth";
import { useTransactions } from "@/hooks/useTransactions";
import { useSalarySettings } from "@/hooks/useSalarySettings";
import { formatCurrency } from "@/utils/currency";

export function IncomeClient() {
  const month = useMonth();
  const { transactions, refresh } = useTransactions({ monthKey: month.monthKey, type: "income" });
  const { settings } = useSalarySettings();
  const currency = settings?.currency || "USD";
  const [amount, setAmount] = useState(0);
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const total = transactions.reduce((sum, txn) => sum + txn.amount, 0);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "income",
          amount,
          incomeSource: source,
          date,
          note,
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to save income");
      }
      setAmount(0);
      setSource("");
      setNote("");
      refresh();
      setMessage("Saved");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save income");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(transactionId: string) {
    if (!window.confirm("Delete this income entry?")) return;
    setDeletingId(transactionId);
    setMessage(null);
    try {
      const response = await fetch(`/api/transactions/${transactionId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to delete income");
      }
      setMessage("Deleted");
      refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to delete income");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <PageHeader title="Income" subtitle="Track freelance, bonuses, and other earnings" />

      <section className="card">
        <p className="section-title">Add income</p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            type="number"
            min={0}
            step="0.01"
            placeholder="Amount"
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            required
          />
          <Input
            placeholder="Source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            required
          />
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <Textarea
            rows={2}
            placeholder="Optional note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {message && <p className="text-sm text-gray-600">{message}</p>}
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save income"}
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
        <p className="text-2xl font-semibold">{formatCurrency(total, currency)}</p>
        <div className="mt-4 space-y-3">
          {transactions.length === 0 && <p className="text-sm text-gray-500">No income entries yet.</p>}
          {transactions.map((txn) => (
            <div key={txn._id} className="rounded-2xl border border-black/5 p-3">
              <div className="flex justify-between text-sm">
                <div>
                  <p className="font-semibold">{txn.incomeSource}</p>
                  {txn.note && <p className="text-gray-500">{txn.note}</p>}
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatCurrency(txn.amount, currency)}</p>
                  <p className="text-xs text-gray-500">{format(new Date(txn.date), "MMM d")}</p>
                </div>
              </div>
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  className="text-xs font-semibold text-danger hover:underline disabled:opacity-60"
                  onClick={() => handleDelete(txn._id)}
                  disabled={deletingId === txn._id}
                >
                  {deletingId === txn._id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
