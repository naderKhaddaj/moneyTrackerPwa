import useSWR from "swr";
import { Category } from "@/types";

const fetchCategories = async (url: string): Promise<Category[]> => {
  const response = await fetch(url);
  if (!response.ok) {
    return [];
  }
  return response.json();
};

export function useCategories(type?: "expense" | "savings") {
  const query = type ? `?type=${type}` : "";
  const { data, error, isLoading, mutate } = useSWR<Category[]>(
    `/api/categories${query}`,
    fetchCategories
  );

  return {
    categories: data || [],
    loading: isLoading,
    error,
    refresh: mutate,
  };
}
