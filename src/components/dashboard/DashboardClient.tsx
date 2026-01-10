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

type DonutSegment = {
  label: string;
  value: number;
  color: string;
};

function DonutChart({
  segments,
  currency,
  totalLabel,
}: {
  segments: DonutSegment[];
  currency: string;
  totalLabel: string;
}) {
  const positiveSegments = segments.filter((segment) => segment.value > 0);
  const total = positiveSegments.reduce((sum, segment) => sum + segment.value, 0);

  if (!total) {
    return <p className="text-sm text-gray-500">No data for this month.</p>;
  }

  const size = 180;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-4">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img">
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {positiveSegments.map((segment) => {
            const strokeDasharray = (segment.value / total) * circumference;
            const circle = (
              <circle
                key={segment.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke={segment.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${strokeDasharray} ${circumference}`}
                strokeDashoffset={-offset}
                strokeLinecap="round"
              />
            );
            offset += strokeDasharray;
            return circle;
          })}
        </g>
        <text
          x="50%"
          y="45%"
          textAnchor="middle"
          className="text-xs font-medium fill-gray-400"
        >
          {totalLabel}
        </text>
        <text
          x="50%"
          y="60%"
          textAnchor="middle"
          className="text-lg font-semibold fill-white"
        >
          {formatCurrency(total, currency)}
        </text>
      </svg>
      <div className="flex flex-wrap justify-center gap-4 text-xs">
        {positiveSegments.map((segment) => (
          <div key={segment.label} className="flex items-center gap-2">
            <span className="inline-flex h-3 w-3 rounded-full" style={{ backgroundColor: segment.color }} />
            <span className="text-gray-400">{segment.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniBarChart({
  data,
  currency,
}: {
  data: { label: string; value: number }[];
  currency: string;
}) {
  if (!data.length) {
    return <p className="text-sm text-gray-500">No data.</p>;
  }

  const max = data.reduce((highest, entry) => Math.max(highest, entry.value), 0) || 1;
  const barWidth = 28;
  const gap = 16;
  const height = 140;
  const width = data.length * barWidth + (data.length - 1) * gap;

  return (
    <div className="overflow-x-auto">
      <svg width={width} height={height + 30} role="img">
        {data.map((entry, index) => {
          const barHeight = (entry.value / max) * height;
          const x = index * (barWidth + gap);
          const y = height - barHeight;
          return (
            <g key={entry.label} transform={`translate(${x}, 0)`}>
              <rect
                x={0}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={10}
                fill="url(#barGradient)"
              />
              <text x={barWidth / 2} y={height + 14} textAnchor="middle" className="text-[10px] fill-gray-400">
                {entry.label}
              </text>
              <text
                x={barWidth / 2}
                y={y - 6}
                textAnchor="middle"
                className="text-[10px] font-semibold fill-gray-300"
              >
                {formatCurrency(entry.value, currency)}
              </text>
            </g>
          );
        })}
        <defs>
          <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
        </defs>
      </svg>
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

  const donutSegments = [
    { label: "Available", value: summary?.availableBalance || 0, color: "#34d399" },
    { label: "Expenses", value: totalExpenses, color: "#fb7185" },
    { label: "Savings", value: summary?.savingsDeposits || 0, color: "#60a5fa" },
  ];

  const categoryChartData = (summary?.spendingByCategory || []).slice(0, 6).map((item) => ({
    label: item.name,
    value: item.total,
  }));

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
        <div className="flex flex-col gap-6 lg:flex-row">
          <div className="flex-1">
            <MonthSwitcher label={month.displayLabel} onPrev={month.previous} onNext={month.next} />
            <div className="mt-6 rounded-2xl border border-black/5 p-4">
              <DonutChart segments={donutSegments} currency={currency} totalLabel="Month inflow" />
            </div>
          </div>
          <div className="flex flex-1 flex-col gap-4">
            <div className="rounded-2xl border border-black/5 p-4 text-sm">
              <p className="text-[10px] uppercase tracking-[0.4em] text-gray-500">Available</p>
              <p className="mt-2 text-3xl font-semibold">
                {loading ? "..." : formatCurrency(summary?.availableBalance || 0, currency)}
              </p>
            </div>
            <div className="grid gap-4 text-sm sm:grid-cols-2">
              {cards.map((card) => (
                <div key={card.label} className="rounded-2xl border border-black/5 p-4">
                  <p className="text-[10px] uppercase tracking-[0.4em] text-gray-500">{card.label}</p>
                  <p className="mt-3 text-2xl font-semibold">{formatCurrency(card.value, currency)}</p>
                </div>
              ))}
            </div>
          </div>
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
        {categoryChartData.length ? (
          <MiniBarChart data={categoryChartData} currency={currency} />
        ) : (
          <p className="text-sm text-gray-500">No expenses recorded for this month.</p>
        )}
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
