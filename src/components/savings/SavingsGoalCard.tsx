import { SavingsGoalSummary } from "@/types";
import { formatCurrency } from "@/utils/currency";

export function SavingsGoalCard({ goal, currency }: { goal: SavingsGoalSummary; currency: string }) {
  const progress = goal.progressPercent || 0;
  return (
    <div className="rounded-3xl border border-black/5 p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{goal.name}</p>
          <p className="text-xl font-semibold">{formatCurrency(goal.currentAmount, currency)}</p>
        </div>
        {goal.goalAmount && (
          <span className="rounded-full bg-muted px-3 py-1 text-xs">
            Goal {formatCurrency(goal.goalAmount, currency)}
          </span>
        )}
      </div>
      {goal.goalAmount && (
        <>
          <div className="mt-3 h-2 rounded-full bg-gray-100">
            <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(progress, 100)}%` }} />
          </div>
          <p className="mt-2 text-xs text-gray-500">
            {goal.remainingAmount <= 0
              ? "Goal achieved"
              : goal.monthsToGoal
              ? `~${goal.monthsToGoal} months to goal`
              : "No estimate yet"}
          </p>
        </>
      )}
    </div>
  );
}
