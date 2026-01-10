import useSWR from "swr";
import type { AutoChargeResult, CardOverview } from "@/lib/card";

type CardApiResponse = CardOverview & {
  autoCharges: AutoChargeResult;
};

const fetcher = async (url: string): Promise<CardApiResponse> => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Unable to load card details");
  }
  return response.json();
};

export function useCardAccount(initialData?: CardApiResponse | null) {
  const { data, error, isLoading, mutate } = useSWR<CardApiResponse>("/api/card/account", fetcher, {
    fallbackData: initialData ?? undefined,
  });

  return {
    card: data,
    loading: isLoading,
    error,
    refresh: mutate,
  };
}

export type { CardApiResponse };
