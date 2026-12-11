"use client";

import { useCallback, useEffect } from "react";
import { createStore, useStore } from "@/lib/store";

const DEMO_KEY = "office-demo";
/** Demo mode is one switch for the whole app (home and office), per tab. */
const demoStore = createStore(false);

export function useDemoMode() {
  const demo = useStore(demoStore, (d) => d);
  useEffect(() => {
    if (sessionStorage.getItem(DEMO_KEY) === "1") demoStore.set(true);
  }, []);
  const setDemo = useCallback((on: boolean) => {
    demoStore.set(on);
    if (on) sessionStorage.setItem(DEMO_KEY, "1");
    else sessionStorage.removeItem(DEMO_KEY);
  }, []);
  return [demo, setDemo] as const;
}
