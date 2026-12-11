"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { replaceEqualDeep } from "@/lib/store";

interface PollingState<T> {
  data: T | null;
  error: string | null;
  hint: string | null;
  loading: boolean;
  lastUpdated: number | null;
}

/**
 * Polls a JSON endpoint. Pauses while the tab is hidden, aborts in-flight
 * requests on unmount and keeps the last good data when a request fails so the
 * UI can show both the data and the error.
 */
export function usePolling<T>(url: string | null, intervalMs: number, initial: T | null = null) {
  const [state, setState] = useState<PollingState<T>>({
    data: initial,
    error: null,
    hint: null,
    loading: initial === null && url !== null,
    lastUpdated: initial ? Date.now() : null,
  });
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    if (!url) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
      const body: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const err = (body as { error?: { message?: string; hint?: string } } | null)?.error;
        setState((s) => ({
          ...s,
          loading: false,
          error: err?.message ?? `Ошибка сервера (HTTP ${res.status})`,
          hint: err?.hint ?? null,
        }));
        return;
      }
      if (body === null) {
        // the body never arrived whole (timed out mid-read, cut connection):
        // keep the last good data instead of replacing it with nothing
        if (controller.signal.aborted && controllerRef.current !== controller) return;
        setState((s) => ({
          ...s,
          loading: false,
          error: controller.signal.aborted ? "Сервер не ответил вовремя" : "Сервер вернул неполный ответ",
          hint: null,
        }));
        return;
      }
      // unchanged parts of the answer keep their identity (memoised views skip them)
      setState((s) => ({
        data: replaceEqualDeep(s.data, body as T),
        error: null,
        hint: null,
        loading: false,
        lastUpdated: Date.now(),
      }));
    } catch (err) {
      if (controller.signal.aborted && controllerRef.current !== controller) return;
      setState((s) => ({
        ...s,
        loading: false,
        error: err instanceof Error && err.name === "AbortError" ? "Сервер не ответил вовремя" : "Нет связи с локальным сервером",
        hint: "Убедитесь, что приложение запущено (npm run dev).",
      }));
    } finally {
      clearTimeout(timeout);
    }
  }, [url]);

  useEffect(() => {
    if (!url) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer) return;
      timer = setInterval(() => void load(), intervalMs);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void load();
        start();
      } else {
        stop();
      }
    };
    void load();
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      controllerRef.current?.abort();
    };
  }, [url, intervalMs, load]);

  return { ...state, reload: load };
}
