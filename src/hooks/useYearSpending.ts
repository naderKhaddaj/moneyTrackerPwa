import useSWR from "swr";
import { SpendingTrendPoint } from "@/types";

type Response = {
  year: number;
  data: SpendingTrendPoint[];
};

const fetchYearSpending = async (url: string): Promise<Response | null> => {
  const response = await fetch(url);
  if (!response.ok) return null;
  return response.json();
};

export function useYearSpending(year: number) {
  const { data, error, isLoading } = useSWR<Response | null>(
    `/api/analytics/year-spending?year=${year}`,
    fetchYearSpending
  );

  return {
    trend: data,
    loading: isLoading,
    error,
  };
}
