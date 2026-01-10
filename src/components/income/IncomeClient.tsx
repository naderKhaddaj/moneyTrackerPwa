"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { PageHeader } from "@/components/layout/PageHeader";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useMonth } from "@/hooks/useMonth";
import { useTransactions } from "@/hooks/useTransactions";
import { useSalarySettings } from "@/hooks/useSalarySettings";
import { useCategories } from "@/hooks/useCategories";
import { formatCurrency } from "@/utils/currency";

export function IncomeClient() {
  const month = useMonth();
  const { transactions, refresh } = useTransactions({ monthKey: month.monthKey, type: "income" });
  const { settings } = useSalarySettings();
  const { categories: savingsCategories } = useCategories("savings");
  const currency = settings?.currency || "USD";
  const [amount, setAmount] = useState(0);
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [destination, setDestination] = useState<"available" | "savings">("available");
  const [targetSavingsCategoryId, setTargetSavingsCategoryId] = useState<string>("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingForm, setEditingForm] = useState({
    amount: 0,
    source: "",
    date: format(new Date(), "yyyy-MM-dd"),
    note: "",
    destination: "available" as "available" | "savings",
    savingsCategoryId: "",
  });
  const [editingSaving, setEditingSaving] = useState(false);
  const [transactionMessages, setTransactionMessages] = useState<Record<string, string | null>>({});

  const total = transactions.reduce((sum, txn) => sum + txn.amount, 0);

  useEffect(() => {
    if (destination === "savings" && !targetSavingsCategoryId && savingsCategories.length) {
      setTargetSavingsCategoryId(savingsCategories[0]._id);
    }
  }, [destination, savingsCategories, targetSavingsCategoryId]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const payload: Record<string, unknown> = {
        type: "income",
        amount,
        incomeSource: source,
        date,
        note,
      };
      if (destination === "savings" && targetSavingsCategoryId) {
        payload.depositToSavingsCategoryId = targetSavingsCategoryId;
      }
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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

  function startEditing(txn: (typeof transactions)[number]) {
    setEditingId(txn._id);
    setEditingForm({
      amount: txn.amount,
      source: txn.incomeSource || "",
      date: format(new Date(txn.date), "yyyy-MM-dd"),
      note: txn.note || "",
      destination: txn.incomeDepositToSavingsCategoryId ? "savings" : "available",
      savingsCategoryId:
        txn.incomeDepositToSavingsCategoryId || savingsCategories[0]?._id || "",
    });
    setTransactionMessages((prev) => ({ ...prev, [txn._id]: null }));
  }

  async function handleUpdate(transactionId: string) {
    if (!editingForm.source.trim()) {
      setTransactionMessages((prev) => ({ ...prev, [transactionId]: "Source is required" }));
      return;
    }
    if (editingForm.destination === "savings" && !editingForm.savingsCategoryId) {
      setTransactionMessages((prev) => ({ ...prev, [transactionId]: "Choose a savings category" }));
      return;
    }
    setEditingSaving(true);
    setTransactionMessages((prev) => ({ ...prev, [transactionId]: null }));
    try {
      const payload: Record<string, unknown> = {
        amount: editingForm.amount,
        incomeSource: editingForm.source,
        date: editingForm.date,
        note: editingForm.note,
        depositToSavingsCategoryId:
          editingForm.destination === "savings" ? editingForm.savingsCategoryId : null,
      };
      const response = await fetch(`/api/transactions/${transactionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to update income");
      }
      setTransactionMessages((prev) => ({ ...prev, [transactionId]: "Saved" }));
      setEditingId(null);
      refresh();
    } catch (error) {
      setTransactionMessages((prev) => ({
        ...prev,
        [transactionId]: error instanceof Error ? error.message : "Unable to update income",
      }));
    } finally {
      setEditingSaving(false);
    }
  }

  return (
    <div>
      <PageHeader title="Income" subtitle="Track freelance, bonuses, and other earnings" />

      <section className="card">
        <div className="flex items-center justify-between gap-2">
          <p className="section-title mb-0">Add income</p>
          <Button type="button" variant={showForm ? "primary" : "secondary"} onClick={() => setShowForm((prev) => !prev)}>
            {showForm ? "Hide form" : "Add entry"}
          </Button>
        </div>
        {showForm && (
          <form onSubmit={handleSubmit} className="mt-3 space-y-3">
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
        <div className="flex gap-3 text-sm">
          <button
            type="button"
            className={`flex-1 rounded-2xl border px-3 py-2 transition ${
              destination === "available"
                ? "border-[hsl(var(--primary))] bg-[hsla(var(--primary),_0.15)] text-[hsl(var(--foreground))]"
                : "border-white/20 text-gray-400"
            }`}
            onClick={() => setDestination("available")}
          >
            Available balance
          </button>
          <button
            type="button"
            className={`flex-1 rounded-2xl border px-3 py-2 transition ${
              destination === "savings"
                ? "border-[hsl(var(--primary))] bg-[hsla(var(--primary),_0.15)] text-[hsl(var(--foreground))]"
                : "border-white/20 text-gray-400"
            }`}
            onClick={() => setDestination("savings")}
          >
            Savings
            </button>
          </div>
          {destination === "savings" && (
            <Select
              value={targetSavingsCategoryId}
              onChange={(e) => setTargetSavingsCategoryId(e.target.value)}
              required
            >
              <option value="">Select savings category</option>
              {savingsCategories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </Select>
          )}
            {message && <p className="text-sm text-gray-600">{message}</p>}
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save income"}
            </Button>
          </form>
        )}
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
          {transactions.map((txn) => {
            const isEditing = editingId === txn._id;
            return (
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
                <div className="mt-2 flex flex-wrap justify-end gap-3 text-xs font-semibold">
                  <button type="button" className="text-primary" onClick={() => startEditing(txn)}>
                    {isEditing ? "Close" : "Edit"}
                  </button>
                  <button
                    type="button"
                    className="text-danger hover:underline disabled:opacity-60"
                    onClick={() => handleDelete(txn._id)}
                    disabled={deletingId === txn._id}
                  >
                    {deletingId === txn._id ? "Deleting..." : "Delete"}
                  </button>
                </div>
                {isEditing && (
                  <div className="mt-3 space-y-2 rounded-2xl bg-muted/30 p-3">
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={editingForm.amount}
                      onChange={(e) =>
                        setEditingForm((prev) => ({ ...prev, amount: Number(e.target.value) }))
                      }
                    />
                    <Input
                      placeholder="Source"
                      value={editingForm.source}
                      onChange={(e) =>
                        setEditingForm((prev) => ({ ...prev, source: e.target.value }))
                      }
                      required
                    />
                    <Input
                      type="date"
                      value={editingForm.date}
                      onChange={(e) =>
                        setEditingForm((prev) => ({ ...prev, date: e.target.value }))
                      }
                    />
                    <Textarea
                      rows={2}
                      placeholder="Optional note"
                      value={editingForm.note}
                      onChange={(e) =>
                        setEditingForm((prev) => ({ ...prev, note: e.target.value }))
                      }
                    />
                    <div className="flex gap-3 text-sm">
                      <button
                        type="button"
                        className={`flex-1 rounded-2xl border px-3 py-2 transition ${
                          editingForm.destination === "available"
                            ? "border-[hsl(var(--primary))] bg-[hsla(var(--primary),_0.15)] text-[hsl(var(--foreground))]"
                            : "border-white/20 text-gray-400"
                        }`}
                        onClick={() =>
                          setEditingForm((prev) => ({ ...prev, destination: "available" }))
                        }
                      >
                        Available balance
                      </button>
                      <button
                        type="button"
                        className={`flex-1 rounded-2xl border px-3 py-2 transition ${
                          editingForm.destination === "savings"
                            ? "border-[hsl(var(--primary))] bg-[hsla(var(--primary),_0.15)] text-[hsl(var(--foreground))]"
                            : "border-white/20 text-gray-400"
                        }`}
                        onClick={() =>
                          setEditingForm((prev) => ({
                            ...prev,
                            destination: "savings",
                            savingsCategoryId:
                              prev.savingsCategoryId || savingsCategories[0]?._id || "",
                          }))
                        }
                      >
                        Savings
                      </button>
                    </div>
                    {editingForm.destination === "savings" && (
                      <Select
                        value={editingForm.savingsCategoryId}
                        onChange={(e) =>
                          setEditingForm((prev) => ({
                            ...prev,
                            savingsCategoryId: e.target.value,
                          }))
                        }
                        required
                      >
                        <option value="">Select savings category</option>
                        {savingsCategories.map((category) => (
                          <option key={category._id} value={category._id}>
                            {category.name}
                          </option>
                        ))}
                      </Select>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => handleUpdate(txn._id)}
                        disabled={editingSaving}
                      >
                        {editingSaving ? "Saving..." : "Save changes"}
                      </Button>
                      <Button type="button" variant="ghost" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    </div>
                    {transactionMessages[txn._id] && (
                      <p className="text-xs text-gray-500">{transactionMessages[txn._id]}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
