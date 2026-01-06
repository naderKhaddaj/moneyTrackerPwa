import useSWR from "swr";
import { Transaction } from "@/types";

const fetchTransactions = async (request: string): Promise<Transaction[]> => {
  const response = await fetch(request);
  if (!response.ok) return [];
  return response.json();
};

export function useTransactions(params: { monthKey?: string; type?: string }) {
  const search = new URLSearchParams();
  if (params.monthKey) search.set("monthKey", params.monthKey);
  if (params.type) search.set("type", params.type);
  const url = `/api/transactions${search.toString() ? `?${search.toString()}` : ""}`;
  const { data, error, isLoading, mutate } = useSWR<Transaction[]>(url, fetchTransactions);

  return {
    transactions: data || [],
    loading: isLoading,
    error,
    refresh: mutate,
  };
}
