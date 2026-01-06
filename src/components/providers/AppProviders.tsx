"use client";

import { ReactNode } from "react";
import { SWRConfig } from "swr";
import { PwaProvider } from "./PwaProvider";
import { ThemeProvider } from "./ThemeProvider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <SWRConfig
        value={{
          fetcher: (resource, init) =>
            fetch(resource, { cache: "no-store", credentials: "same-origin", ...init }).then((res) => {
              if (!res.ok) {
                throw new Error("Request failed");
              }
              return res.json();
            }),
        }}
      >
        {children}
        <PwaProvider />
      </SWRConfig>
    </ThemeProvider>
  );
}
