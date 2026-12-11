"use client";

import { createContext, useContext, useLayoutEffect, useState } from "react";
import { usePolling } from "@/hooks/use-polling";
import { createStore, useStore, type Store } from "@/lib/store";
import type { SystemHealth } from "@/lib/domain/health";

export type SystemStatusResponse = SystemHealth & { pendingApprovals: number | null; runningTasks: number | null; queuedTasks?: number | null };

interface SystemStatusContextValue {
  status: SystemStatusResponse | null;
  error: string | null;
  loading: boolean;
  reload: () => Promise<void>;
}

/**
 * The status lives in a store, not in the context value: each poll would
 * otherwise re-render every reader (the whole sidebar). Readers pick the
 * fields they show and re-render only when those change.
 */
const SystemStatusContext = createContext<Store<SystemStatusContextValue> | null>(null);

export function SystemStatusProvider({ children }: { children: React.ReactNode }) {
  const { data, error, loading, reload } = usePolling<SystemStatusResponse>("/api/system/status", 10_000);
  const [store] = useState(() => createStore<SystemStatusContextValue>({ status: data, error, loading, reload }));
  useLayoutEffect(() => store.set({ status: data, error, loading, reload }), [store, data, error, loading, reload]);
  return <SystemStatusContext.Provider value={store}>{children}</SystemStatusContext.Provider>;
}

const whole = (v: SystemStatusContextValue) => v;

/**
 * The system status, or the part of it `select` picks: the reader re-renders
 * only when that part changes (pick fields, never build new objects).
 */
export function useSystemStatus(): SystemStatusContextValue;
export function useSystemStatus<T>(select: (value: SystemStatusContextValue) => T): T;
export function useSystemStatus<T>(select?: (value: SystemStatusContextValue) => T) {
  const store = useContext(SystemStatusContext);
  if (!store) throw new Error("useSystemStatus must be used inside SystemStatusProvider");
  return useStore<SystemStatusContextValue, T | SystemStatusContextValue>(store, select ?? whole);
}
