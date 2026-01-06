import useSWR from "swr";
import { SessionUser } from "@/types";

const fetcher = (url: string) => fetch(url).then((res) => (res.ok ? res.json() : null));

export function useSession() {
  const { data, error, isLoading, mutate } = useSWR<SessionUser | null>(
    "/api/auth/me",
    fetcher,
    { refreshInterval: 60_000 }
  );

  return {
    user: data ?? null,
    loading: isLoading,
    error,
    refresh: mutate,
  };
}
