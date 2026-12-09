"use client";

import { createContext, useContext } from "react";
import { usePolling } from "@/hooks/use-polling";
import type { SystemHealth } from "@/lib/domain/health";

export type SystemStatusResponse = SystemHealth & { pendingApprovals: number | null; runningTasks: number | null };

interface SystemStatusContextValue {
  status: SystemStatusResponse | null;
  error: string | null;
  loading: boolean;
  reload: () => Promise<void>;
}

const SystemStatusContext = createContext<SystemStatusContextValue | null>(null);

export function SystemStatusProvider({ children }: { children: React.ReactNode }) {
  const { data, error, loading, reload } = usePolling<SystemStatusResponse>("/api/system/status", 10_000);
  return (
    <SystemStatusContext.Provider value={{ status: data, error, loading, reload }}>
      {children}
    </SystemStatusContext.Provider>
  );
}

export function useSystemStatus(): SystemStatusContextValue {
  const ctx = useContext(SystemStatusContext);
  if (!ctx) throw new Error("useSystemStatus must be used inside SystemStatusProvider");
  return ctx;
}
