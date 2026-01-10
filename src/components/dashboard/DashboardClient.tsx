"use client";

import Link from "next/link";
import { useMemo } from "react";
import { format } from "date-fns";
import { PageHeader } from "@/components/layout/PageHeader";
import { useMonth } from "@/hooks/useMonth";
import { useMonthSummary } from "@/hooks/useMonthSummary";
import { useSalarySettings } from "@/hooks/useSalarySettings";
import { useYearSpending } from "@/hooks/useYearSpending";
import { useCardAccount } from "@/hooks/useCardAccount";
import { formatCurrency } from "@/utils/currency";

function MonthSwitcher({
  label,
  onPrev,
  onNext,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-muted px-3 py-2 text-sm font-semibold">
      <button type="button" onClick={onPrev} className="px-3 py-1 text-gray-500">
        ◀
      </button>
      <span>{label}</span>
      <button type="button" onClick={onNext} className="px-3 py-1 text-gray-500">
        ▶
      </button>
    </div>
  );
}

function TrendBars({
  data,
  currency,
}: {
  data?: { monthKey: string; total: number }[];
  currency: string;
}) {
  if (!data?.length) {
    return <p className="text-sm text-gray-500">Add expenses to see the yearly trend.</p>;
  }
  const max = data.reduce((maxValue, entry) => Math.max(maxValue, entry.total), 0) || 1;

  return (
    <div className="mt-4 space-y-2">
      {data.map((entry) => (
        <div key={entry.monthKey}>
          <div className="flex justify-between text-xs text-gray-500">
            <span>{entry.monthKey}</span>
            <span>{formatCurrency(entry.total, currency)}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(entry.total / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardClient() {
  const month = useMonth();
  const { summary, loading } = useMonthSummary(month.monthKey);
  const { settings } = useSalarySettings();
  const currency = settings?.currency ?? "USD";
  const year = Number(month.monthKey.split("-")[0]);
  const { trend } = useYearSpending(year);
  const { card: cardOverview, loading: cardLoading } = useCardAccount();
  const cardCurrency = cardOverview?.account.currency || currency;

  const totalExpenses =
    (summary?.expensesFromAvailable || 0) + (summary?.expensesFromSavings || 0);

  const cards = useMemo(
    () => [
      { label: "Salary", value: summary?.salaryPaid || 0 },
      { label: "Income", value: summary?.additionalIncome || 0 },
      { label: "Expenses", value: totalExpenses },
      { label: "Savings", value: summary?.savingsDeposits || 0 },
    ],
    [summary, totalExpenses]
  );

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Monthly overview, goals, and trends"
        action={<Link href="/expenses" className="text-sm text-primary">+ Expense</Link>}
      />

      <section className="card">
        <div className="flex items-center justify-between">
          <MonthSwitcher label={month.displayLabel} onPrev={month.previous} onNext={month.next} />
          <div className="text-right text-sm">
            <p className="text-gray-500">Available</p>
            <p className="text-xl font-semibold">
              {loading ? "..." : formatCurrency(summary?.availableBalance || 0, currency)}
            </p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          {cards.map((card) => (
            <div key={card.label} className="rounded-2xl bg-white/70 p-3 text-center">
              <p className="text-gray-500">{card.label}</p>
              <p className="text-lg font-semibold">{formatCurrency(card.value, currency)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card mt-5">
        <p className="section-title">Spending vs last month</p>
        <p className="text-3xl font-semibold">
          {formatCurrency(
            (summary?.expensesFromAvailable || 0) + (summary?.expensesFromSavings || 0),
            currency
          )}
        </p>
        <p className="text-sm text-gray-500">
          {!!summary?.comparison &&
            (summary?.comparison.spendingDifference || 0) > 0 &&
            `Up ${formatCurrency(summary.comparison.spendingDifference, currency)} vs ${summary.comparison.previousMonthKey}`}
          {!!summary?.comparison &&
            (summary?.comparison.spendingDifference || 0) <= 0 &&
            `Down ${formatCurrency(
              Math.abs(summary.comparison.spendingDifference || 0),
              currency
            )} vs ${summary.comparison.previousMonthKey}`}
        </p>
      </section>

      <section className="card mt-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="section-title mb-0">Card balance</p>
            <p className="text-3xl font-semibold">
              {cardLoading ? "..." : formatCurrency(cardOverview?.account.balance || 0, cardCurrency)}
            </p>
            <p className="text-sm text-gray-500">
              Emergency buffer {formatCurrency(cardOverview?.account.emergencyBuffer || 0, cardCurrency)}
            </p>
          </div>
          <Link href="/card" className="text-sm font-semibold text-primary">
            Open card →
          </Link>
        </div>
        {cardOverview?.reminder ? (
          <div className="mt-4 rounded-3xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p className="font-semibold">Upcoming shortfall</p>
            <p className="mt-1">{cardOverview.reminder.message}</p>
          </div>
        ) : (
          <p className="mt-4 text-sm text-gray-500">All upcoming fees are covered.</p>
        )}
        <div className="mt-4">
          <p className="text-xs uppercase tracking-wide text-gray-500">Next charges</p>
          <ul className="mt-2 space-y-2 text-sm">
            {(cardOverview?.upcomingFees || []).slice(0, 3).map((fee) => (
              <li key={fee.feeId} className="flex items-center justify-between rounded-2xl border border-black/5 px-3 py-2">
                <div>
                  <p className="font-semibold">{fee.name}</p>
                  <p className="text-xs text-gray-500">Due {format(new Date(fee.nextDueDate), "MMM d")}</p>
                </div>
                <p className="font-semibold">
                  {formatCurrency(fee.amount, cardCurrency)}
                </p>
              </li>
            ))}
            {!(cardOverview?.upcomingFees?.length || 0) && (
              <li className="text-xs text-gray-500">No scheduled fees in the next cycle.</li>
            )}
          </ul>
        </div>
      </section>

      <section className="card mt-5">
        <p className="section-title">Spending by category</p>
        <div className="space-y-3">
          {summary?.spendingByCategory?.length ? (
            summary.spendingByCategory.map((item) => (
              <div key={item.categoryId}>
                <div className="flex justify-between text-sm">
                  <span>{item.name}</span>
                  <span>{formatCurrency(item.total, currency)}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-gray-100">
                  <div
                    className="h-2 rounded-full bg-primary"
                    style={{ width: `${((item.total || 0) / (totalExpenses || 1)) * 100}%` }}
                  />
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-gray-500">No expenses recorded for this month.</p>
          )}
        </div>
      </section>

      <section className="card mt-5">
        <p className="section-title">Yearly spending trend</p>
        <TrendBars data={trend?.data} currency={currency} />
      </section>

      <section className="card mt-5">
        <div className="flex items-center justify-between">
          <p className="section-title mb-0">Savings overview</p>
          <Link href="/savings" className="text-sm text-primary">
            Manage
          </Link>
        </div>
        <p className="text-3xl font-semibold">
          {formatCurrency(summary?.savingsTotal || 0, currency)}
        </p>
        <div className="mt-4 space-y-2 text-sm">
          {summary?.savingsByCategory?.map((item) => (
            <div key={item.categoryId} className="flex justify-between">
              <span>{item.name}</span>
              <span>{formatCurrency(item.total, currency)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
