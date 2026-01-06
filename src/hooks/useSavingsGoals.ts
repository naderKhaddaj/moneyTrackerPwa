import useSWR from "swr";
import { SavingsGoalSummary } from "@/types";

type Response = {
  goals: SavingsGoalSummary[];
};

const fetchSavingsGoals = async (url: string): Promise<Response | null> => {
  const response = await fetch(url);
  if (!response.ok) return null;
  return response.json();
};

export function useSavingsGoals() {
  const { data, error, isLoading, mutate } = useSWR<Response | null>(
    "/api/analytics/savings-goals",
    fetchSavingsGoals
  );

  return {
    goals: data?.goals ?? [],
    loading: isLoading,
    error,
    refresh: mutate,
  };
}
