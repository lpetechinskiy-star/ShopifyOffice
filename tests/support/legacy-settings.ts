/**
 * Settings rows as the settings form saved them before Gemini (commit
 * db291f0), plus broken shapes an older or hand-edited database can hold.
 */
export const LEGACY_SETTINGS: Record<string, string> = {
  ai: JSON.stringify({
    model: null,
    temperature: 0.3,
    contextTokens: 8192,
    timeoutSec: 180,
  }),
  worker: JSON.stringify({ maxConcurrentTasks: 2 }),
  browser: JSON.stringify({
    enabled: true,
    headless: true,
    maxConcurrentPages: 2,
    pageTimeoutSec: 30,
    perHostDelayMs: 3000,
    maxPagesPerTask: 6,
  }),
  search: JSON.stringify({ searxngUrl: null, maxResults: 5 }),
  finance: JSON.stringify({
    paymentFeePercent: null,
    paymentFeeFixed: null,
    platformFeePercent: null,
    defaultCpa: null,
    taxPercent: 5,
    otherCostPerOrder: null,
  }),
};

/** Odd shapes: wrong types, out-of-range values, unknown keys, broken JSON. */
export const BROKEN_SETTINGS: Record<string, string> = {
  ai: JSON.stringify({
    provider: "openai",
    model: "qwen2.5:7b",
    temperature: "0.3",
    timeoutSec: 5000,
    extra: 1,
  }),
  worker: JSON.stringify([1, 2]),
  browser: JSON.stringify({
    enabled: "yes",
    headless: false,
    maxConcurrentPages: 3,
  }),
  search: "{not json",
  finance: JSON.stringify({ taxPercent: 7, paymentFeePercent: -1 }),
};
