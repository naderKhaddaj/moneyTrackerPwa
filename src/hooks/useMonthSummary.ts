import useSWR from "swr";
import { MonthSummary } from "@/types";

const fetchMonthSummary = async (url: string): Promise<MonthSummary | null> => {
  const response = await fetch(url);
  if (!response.ok) return null;
  return response.json();
};

export function useMonthSummary(monthKey: string) {
  const { data, error, isLoading, mutate } = useSWR<MonthSummary | null>(
    `/api/analytics/month-summary?monthKey=${monthKey}`,
    fetchMonthSummary
  );

  return {
    summary: data,
    loading: isLoading,
    error,
    refresh: mutate,
  };
}
