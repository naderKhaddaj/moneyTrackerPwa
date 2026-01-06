import { useMemo, useState } from "react";
import { addMonths, format } from "date-fns";
import { ensureMonthKey } from "@/lib/date";

export function useMonth(initial?: string) {
  const [monthKey, setMonthKey] = useState(() => ensureMonthKey(initial));

  const displayLabel = useMemo(() => {
    const [year, month] = monthKey.split("-").map(Number);
    return format(new Date(year, month - 1, 1), "MMMM yyyy");
  }, [monthKey]);

  function move(offset: number) {
    const [year, month] = monthKey.split("-").map(Number);
    const nextDate = addMonths(new Date(year, month - 1, 1), offset);
    setMonthKey(format(nextDate, "yyyy-MM"));
  }

  return { monthKey, setMonthKey, displayLabel, next: () => move(1), previous: () => move(-1) };
}
