import useSWR from "swr";

export type SalaryResponse = {
  salaryAmount: number;
  currency: string;
  history: Array<{ _id: string; amount: number; monthKey: string; date: string }>;
};

const fetchSalarySettings = async (url: string): Promise<SalaryResponse | null> => {
  const response = await fetch(url);
  if (!response.ok) return null;
  return response.json();
};

export function useSalarySettings(initialData?: SalaryResponse | null) {
  const { data, error, isLoading, mutate } = useSWR<SalaryResponse | null>(
    "/api/salary/settings",
    fetchSalarySettings,
    {
      fallbackData: initialData ?? undefined,
    }
  );

  return {
    settings: data,
    loading: isLoading,
    error,
    refresh: mutate,
  };
}
