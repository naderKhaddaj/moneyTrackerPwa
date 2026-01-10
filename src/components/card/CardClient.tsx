"use client";

import { useEffect, useMemo, useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { PageHeader } from "@/components/layout/PageHeader";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { useCardAccount, CardApiResponse } from "@/hooks/useCardAccount";
import { formatCurrency } from "@/utils/currency";

const createRecurringFormState = () => ({
  name: "",
  amount: "",
  nextDueDate: new Date().toISOString().split("T")[0],
  repeatIntervalDays: "30",
  leadDays: "5",
  autoDeduct: true,
  note: "",
});

type Props = {
  initialData?: CardApiResponse | null;
};

export function CardClient({ initialData }: Props) {
  const { card, loading, refresh } = useCardAccount(initialData);
  const [fillAmount, setFillAmount] = useState("");
  const [fillNote, setFillNote] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawNote, setWithdrawNote] = useState("");
  const [bufferValue, setBufferValue] = useState(card?.account.emergencyBuffer?.toString() ?? "10");
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingBuffer, setSavingBuffer] = useState(false);
  const [transferLoading, setTransferLoading] = useState<"fill" | "withdraw" | null>(null);
  const [recurringForm, setRecurringForm] = useState(createRecurringFormState);
  const [recurringLoading, setRecurringLoading] = useState(false);
  const [recurringMessage, setRecurringMessage] = useState<string | null>(null);
  const [activeFeeAction, setActiveFeeAction] = useState<string | null>(null);
  const [showBufferForm, setShowBufferForm] = useState(false);
  const [showFillForm, setShowFillForm] = useState(false);
  const [showWithdrawForm, setShowWithdrawForm] = useState(false);
  const [showRecurringForm, setShowRecurringForm] = useState(false);

  useEffect(() => {
    if (card?.account) {
      setBufferValue(card.account.emergencyBuffer.toString());
    }
  }, [card?.account]);

  const currency = card?.account.currency ?? "USD";

  async function handleTransfer(event: React.FormEvent<HTMLFormElement>, action: "fill" | "withdraw") {
    event.preventDefault();
    setFormError(null);
    setFormMessage(null);
    setTransferLoading(action);
    try {
      const amountValue = Number(action === "fill" ? fillAmount : withdrawAmount);
      if (!Number.isFinite(amountValue) || amountValue <= 0) {
        throw new Error("Amount must be greater than zero");
      }
      const response = await fetch("/api/card/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          amount: amountValue,
          note: action === "fill" ? fillNote : withdrawNote,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to update card");
      }
      setFormMessage(action === "fill" ? "Balance updated" : "Withdrawal recorded");
      setFillNote("");
      setWithdrawNote("");
      setFillAmount("");
      setWithdrawAmount("");
      await refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Unable to submit");
    } finally {
      setTransferLoading(null);
    }
  }

  async function handleBufferSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setFormMessage(null);
    setSavingBuffer(true);
    try {
      const value = Number(bufferValue);
      if (!Number.isFinite(value) || value < 0) {
        throw new Error("Emergency buffer must be zero or more");
      }
      const response = await fetch("/api/card/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emergencyBuffer: value }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to save settings");
      }
      setFormMessage("Emergency buffer updated");
      await refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Unable to save settings");
    } finally {
      setSavingBuffer(false);
    }
  }

  async function handleRecurringSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRecurringMessage(null);
    setFormError(null);
    setRecurringLoading(true);
    try {
      const response = await fetch("/api/card/recurring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: recurringForm.name,
          amount: Number(recurringForm.amount),
          nextDueDate: recurringForm.nextDueDate,
          repeatIntervalDays: Number(recurringForm.repeatIntervalDays),
          leadDays: Number(recurringForm.leadDays),
          autoDeduct: recurringForm.autoDeduct,
          note: recurringForm.note || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to add recurring fee");
      }
      setRecurringMessage("Recurring fee added");
      setRecurringForm(createRecurringFormState());
      await refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Unable to add recurring fee");
    } finally {
      setRecurringLoading(false);
    }
  }

  async function handleFeeAction(feeId: string, payload: Record<string, unknown>, successMessage: string) {
    setFormError(null);
    setRecurringMessage(null);
    setActiveFeeAction(feeId);
    try {
      const response = await fetch(`/api/card/recurring/${feeId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to update recurring fee");
      }
      setRecurringMessage(successMessage);
      await refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Unable to update recurring fee");
    } finally {
      setActiveFeeAction(null);
    }
  }

  async function handleDeleteFee(feeId: string) {
    setFormError(null);
    setRecurringMessage(null);
    setActiveFeeAction(feeId);
    try {
      const response = await fetch(`/api/card/recurring/${feeId}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to delete recurring fee");
      }
      setRecurringMessage("Recurring fee removed");
      await refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Unable to delete recurring fee");
    } finally {
      setActiveFeeAction(null);
    }
  }

  const upcomingLabels = useMemo(() => {
    return (card?.upcomingFees || []).map((fee) => ({
      ...fee,
      formattedDate: format(new Date(fee.nextDueDate), "MMM d"),
      daysAway: formatDistanceToNow(new Date(fee.nextDueDate), { addSuffix: true }),
    }));
  }, [card?.upcomingFees]);

  if (!card && loading) {
    return (
      <div className="card">
        <p>Loading card data…</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Card" subtitle="Track card balance, top-ups, and recurring fees" />

      {formError && (
        <div className="mb-4 rounded-3xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {formError}
        </div>
      )}

      {(formMessage || recurringMessage) && (
        <div className="mb-4 rounded-3xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {formMessage || recurringMessage}
        </div>
      )}

      {card?.reminder && (
        <div className="mb-6 rounded-3xl border border-amber-400/40 bg-amber-300/10 px-5 py-4 text-sm text-[hsl(var(--foreground))]">
          <p className="font-semibold">Top-up reminder</p>
          <p className="mt-1">
            {card.reminder.message} Shortfall: {formatCurrency(card.reminder.shortfall, currency)}.
          </p>
        </div>
      )}

      <section className="card grid gap-6 md:grid-cols-2">
        <div>
          <p className="text-sm font-medium text-gray-500">Current balance</p>
          <p className="mt-2 text-4xl font-semibold">{formatCurrency(card?.account.balance || 0, currency)}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-gray-500">
              Emergency buffer: {formatCurrency(card?.account.emergencyBuffer || 0, currency)}
            </p>
            <Button
              type="button"
              variant={showBufferForm ? "primary" : "secondary"}
              size="sm"
              onClick={() => setShowBufferForm((prev) => !prev)}
            >
              {showBufferForm ? "Hide form" : "Update buffer"}
            </Button>
          </div>

          {showBufferForm && (
            <form onSubmit={handleBufferSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <Input
                type="number"
                min="0"
                step="0.01"
                value={bufferValue}
                onChange={(event) => setBufferValue(event.target.value)}
                aria-label="Emergency buffer amount"
              />
              <Button type="submit" disabled={savingBuffer}>
                {savingBuffer ? "Saving…" : "Save emergency buffer"}
              </Button>
            </form>
          )}

          <div className="mt-6">
            <p className="text-sm font-medium text-gray-500">Upcoming charges</p>
            <ul className="mt-3 space-y-3">
              {upcomingLabels.length === 0 && <li className="text-sm text-gray-500">No upcoming fees</li>}
              {upcomingLabels.map((fee) => (
                <li key={fee.feeId} className="surface flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">{fee.name}</p>
                    <p className="text-xs text-gray-500">
                      Due {fee.formattedDate} ({fee.daysAway})
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">{formatCurrency(fee.amount, currency)}</p>
                    <p className="text-xs text-gray-500">Lead time {fee.leadDays}d</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-6">
          <div className="surface">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">Fill card</p>
              <Button
                type="button"
                variant={showFillForm ? "primary" : "secondary"}
                size="sm"
                onClick={() => setShowFillForm((prev) => !prev)}
              >
                {showFillForm ? "Hide form" : "Add funds"}
              </Button>
            </div>
            {showFillForm && (
              <form className="mt-3 grid gap-3" onSubmit={(event) => handleTransfer(event, "fill")}>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={fillAmount}
                  onChange={(event) => setFillAmount(event.target.value)}
                  placeholder="Amount"
                  required
                />
                <Textarea
                  value={fillNote}
                  onChange={(event) => setFillNote(event.target.value)}
                  placeholder="Note (optional)"
                  rows={2}
                />
                <Button type="submit" className="mt-3 w-full" disabled={transferLoading === "fill"}>
                  {transferLoading === "fill" ? "Submitting…" : "Save top-up"}
                </Button>
              </form>
            )}
          </div>

          <div className="surface">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">Withdraw from card</p>
              <Button
                type="button"
                variant={showWithdrawForm ? "primary" : "secondary"}
                size="sm"
                onClick={() => setShowWithdrawForm((prev) => !prev)}
              >
                {showWithdrawForm ? "Hide form" : "Withdraw"}
              </Button>
            </div>
            {showWithdrawForm && (
              <form className="mt-3 grid gap-3" onSubmit={(event) => handleTransfer(event, "withdraw")}>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={withdrawAmount}
                  onChange={(event) => setWithdrawAmount(event.target.value)}
                  placeholder="Amount"
                  required
                />
                <Textarea
                  value={withdrawNote}
                  onChange={(event) => setWithdrawNote(event.target.value)}
                  placeholder="Note (optional)"
                  rows={2}
                />
                <Button type="submit" className="mt-3 w-full" disabled={transferLoading === "withdraw"}>
                  {transferLoading === "withdraw" ? "Submitting…" : "Record withdrawal"}
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>

      <section className="card mt-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <p className="text-lg font-semibold">Recurring fees</p>
            <p className="mt-1 text-sm text-gray-500">Automatic deductions keep essential payments covered.</p>
            <div className="mt-4 space-y-3">
              {(card?.recurringFees || []).length === 0 && <p className="text-sm text-gray-500">No recurring fees yet.</p>}
              {(card?.recurringFees || []).map((fee) => (
                <div key={fee._id} className="surface">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{fee.name}</p>
                      <p className="text-xs text-gray-500">
                        Next due {format(new Date(fee.nextDueDate), "MMM d, yyyy")} · repeats every {fee.repeatIntervalDays}d
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold">{formatCurrency(fee.amount, currency)}</p>
                      <p className="text-xs text-gray-500">Lead {fee.leadDays}d</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-gray-500">
                    <span
                      className={`rounded-full border px-3 py-1 ${
                        fee.autoDeduct
                          ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-300"
                          : "border-white/20 bg-white/5 text-[hsl(var(--foreground))]"
                      }`}
                    >
                      {fee.autoDeduct ? "Auto deduct" : "Manual"}
                    </span>
                    {fee.lastProcessedAt && <span>Paid {formatDistanceToNow(new Date(fee.lastProcessedAt), { addSuffix: true })}</span>}
                    {fee.lastFailedAt && <span className="text-red-600">Failed {formatDistanceToNow(new Date(fee.lastFailedAt), { addSuffix: true })}</span>}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={activeFeeAction === fee._id}
                      onClick={() =>
                        handleFeeAction(
                          fee._id,
                          { autoDeduct: !fee.autoDeduct },
                          fee.autoDeduct ? "Auto deductions disabled" : "Auto deductions enabled"
                        )
                      }
                    >
                      {activeFeeAction === fee._id ? "Saving…" : fee.autoDeduct ? "Disable auto" : "Enable auto"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={activeFeeAction === fee._id}
                      onClick={() => handleDeleteFee(fee._id)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-lg font-semibold">Add recurring fee</p>
              <Button
                type="button"
                variant={showRecurringForm ? "primary" : "secondary"}
                size="sm"
                onClick={() => setShowRecurringForm((prev) => !prev)}
              >
                {showRecurringForm ? "Hide form" : "Add fee"}
              </Button>
            </div>
            {showRecurringForm && (
              <form className="surface mt-4 space-y-3" onSubmit={handleRecurringSubmit}>
                <Input
                  placeholder="Name"
                  value={recurringForm.name}
                  onChange={(event) => setRecurringForm((prev) => ({ ...prev, name: event.target.value }))}
                  required
                />
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Amount"
                  value={recurringForm.amount}
                  onChange={(event) => setRecurringForm((prev) => ({ ...prev, amount: event.target.value }))}
                  required
                />
                <label className="flex flex-col text-sm font-medium text-gray-600">
                  First due date
                  <Input
                    type="date"
                    value={recurringForm.nextDueDate}
                    onChange={(event) => setRecurringForm((prev) => ({ ...prev, nextDueDate: event.target.value }))}
                    required
                  />
                </label>
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="text-sm text-gray-600">
                    Repeat every (days)
                    <Input
                      type="number"
                      min="1"
                      value={recurringForm.repeatIntervalDays}
                      onChange={(event) =>
                        setRecurringForm((prev) => ({ ...prev, repeatIntervalDays: event.target.value }))
                      }
                      required
                    />
                  </label>
                  <label className="text-sm text-gray-600">
                    Reminder lead days
                    <Input
                      type="number"
                      min="0"
                      value={recurringForm.leadDays}
                      onChange={(event) => setRecurringForm((prev) => ({ ...prev, leadDays: event.target.value }))}
                      required
                    />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={recurringForm.autoDeduct}
                    onChange={(event) => setRecurringForm((prev) => ({ ...prev, autoDeduct: event.target.checked }))}
                  />
                  Enable automatic deduction
                </label>
                <Textarea
                  rows={2}
                  placeholder="Notes (optional)"
                  value={recurringForm.note}
                  onChange={(event) => setRecurringForm((prev) => ({ ...prev, note: event.target.value }))}
                />
                <Button type="submit" disabled={recurringLoading} fullWidth>
                  {recurringLoading ? "Saving…" : "Save recurring fee"}
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>

      <section className="card mt-6">
        <p className="text-lg font-semibold">Recent card activity</p>
        <ul className="mt-4 space-y-3">
          {(card?.transactions || []).length === 0 && <li className="text-sm text-gray-500">No card movements yet.</li>}
          {(card?.transactions || []).map((txn) => (
            <li key={txn._id} className="surface flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold capitalize">{txn.type.replace("_", " ")}</p>
                <p className="text-xs text-gray-500">{format(new Date(txn.createdAt), "MMM d, yyyy HH:mm")}</p>
                {txn.note && <p className="text-xs text-gray-600">{txn.note}</p>}
              </div>
              <div className="text-right">
                <p className={`text-sm font-semibold ${txn.type === "deposit" ? "text-emerald-400" : "text-rose-400"}`}>
                  {txn.type === "deposit" ? "+" : "-"}
                  {formatCurrency(txn.amount, currency)}
                </p>
                {txn.resultingBalance !== undefined && (
                  <p className="text-xs text-gray-500">Balance {formatCurrency(txn.resultingBalance, currency)}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {card?.autoCharges && (card.autoCharges.processed.length > 0 || card.autoCharges.skipped.length > 0) && (
        <section className="card mt-6">
          <p className="text-lg font-semibold">Automation log</p>
          <div className="mt-3 space-y-3 text-sm">
            {card.autoCharges.processed.map((entry) => (
              <div
                key={`${entry.transactionId}-${entry.feeId}`}
                className="rounded-3xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-[hsl(var(--foreground))]"
              >
                Deducted {formatCurrency(entry.amount, currency)} for {entry.name} ({formatDistanceToNow(new Date(entry.chargedAt), { addSuffix: true })}).
              </div>
            ))}
            {card.autoCharges.skipped.map((entry) => (
              <div
                key={entry.feeId}
                className="rounded-3xl border border-amber-400/40 bg-amber-300/15 px-4 py-3 text-[hsl(var(--foreground))]"
              >
                Not enough balance to cover {entry.name} ({formatCurrency(entry.amount, currency)} due {format(new Date(entry.dueDate), "MMM d")}).
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
