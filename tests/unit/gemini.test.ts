import { describe, expect, it } from "vitest";
import { classifyGeminiError } from "@/server/ai/gemini";
import { maskKey, redact } from "@/server/ai/secrets";
import { deriveOverall, type ComponentHealth } from "@/lib/domain/health";
import { joinError, splitError } from "@/lib/error-text";

describe("Gemini errors in plain words", () => {
  it("tells a wrong key, a region without the free tier and the rate limit apart", () => {
    expect(
      classifyGeminiError(
        400,
        '{"error":{"message":"API key not valid. Please pass a valid API key.","status":"INVALID_ARGUMENT"}}',
      ),
    ).toBe("invalid_key");
    expect(
      classifyGeminiError(
        400,
        '{"error":{"message":"User location is not supported for the API use.","status":"FAILED_PRECONDITION"}}',
      ),
    ).toBe("region");
    expect(
      classifyGeminiError(
        429,
        '{"error":{"status":"RESOURCE_EXHAUSTED","details":[{"quotaId":"GenerateRequestsPerMinutePerProjectPerModel-FreeTier"}]}}',
      ),
    ).toBe("rate_limit");
    expect(
      classifyGeminiError(
        429,
        '{"error":{"status":"RESOURCE_EXHAUSTED","details":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}]}}',
      ),
    ).toBe("daily_limit");
    expect(
      classifyGeminiError(
        404,
        "models/gemini-x is not found for API version v1beta",
      ),
    ).toBe("model");
    expect(classifyGeminiError(503, "The model is overloaded")).toBe("server");
    expect(classifyGeminiError(null, "fetch failed")).toBe("network");
    expect(
      classifyGeminiError(
        400,
        "The specified schema produces a constraint that has too many states for serving.",
      ),
    ).toBe("schema");
    expect(classifyGeminiError(400, "Invalid value at contents[0]")).toBe(
      "bad_request",
    );
  });
});

describe("the key never leaks", () => {
  const key = "AIzaSyD-test-key-0123456789abcd";
  it("shows only its last 4 characters", () => {
    expect(maskKey(key)).toBe("••••abcd");
  });
  it("is cut out of any error text", () => {
    const text = redact(`request to https://x?key=${key} failed (${key})`, key);
    expect(text).not.toContain(key);
    expect(text).toContain("••••abcd");
  });
});

describe("a spare Ollama", () => {
  const c = (
    id: ComponentHealth["id"],
    state: ComponentHealth["state"],
    optional?: boolean,
  ): ComponentHealth => ({ id, label: id, state, summary: "", optional });
  it("does not degrade the system while Gemini answers", () => {
    expect(
      deriveOverall([
        c("llm", "ok"),
        c("database", "ok"),
        c("ollama", "not_configured", true),
      ]).overall,
    ).toBe("operational");
  });
});

describe("long provider errors", () => {
  it("keep a short summary and the full text for «Подробнее»", () => {
    const full = "x".repeat(3000);
    const stored = joinError("Gemini отклонил запрос (ошибка 400)", full);
    expect(splitError(stored)).toEqual({
      summary: "Gemini отклонил запрос (ошибка 400)",
      detail: full,
    });
    expect(splitError("просто текст")).toEqual({
      summary: "просто текст",
      detail: null,
    });
  });
});
