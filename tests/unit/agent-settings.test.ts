import { describe, expect, it } from "vitest";
import { parseAgentSettingsForm } from "@/lib/agents/settings-schema";

function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

describe("parseAgentSettingsForm", () => {
  it("parses a valid form, empty temperature means global", () => {
    const r = parseAgentSettingsForm(form({ enabled: "on", temperature: "", maxRetries: "2", notes: "x" }));
    expect(r.success && r.data).toEqual({ enabled: true, temperature: null, maxRetries: 2, notes: "x" });
  });
  it("accepts a comma decimal separator", () => {
    const r = parseAgentSettingsForm(form({ temperature: "0,7", maxRetries: "1", notes: "" }));
    expect(r.success && r.data.temperature).toBe(0.7);
    expect(r.success && r.data.enabled).toBe(false);
  });
  it("rejects out-of-range values", () => {
    expect(parseAgentSettingsForm(form({ temperature: "3", maxRetries: "1", notes: "" })).success).toBe(false);
    expect(parseAgentSettingsForm(form({ temperature: "", maxRetries: "9", notes: "" })).success).toBe(false);
    expect(parseAgentSettingsForm(form({ temperature: "", maxRetries: "1.5", notes: "" })).success).toBe(false);
    expect(parseAgentSettingsForm(form({ temperature: "abc", maxRetries: "1", notes: "" })).success).toBe(false);
    expect(parseAgentSettingsForm(form({ temperature: "", maxRetries: "", notes: "" })).success).toBe(false);
  });
});
