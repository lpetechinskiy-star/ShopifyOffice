import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { z } from "zod";

/**
 * Every structured schema the agents use goes through the Gemini path:
 * JSON mode without a responseSchema, the format described in the prompt,
 * local Zod validation and one repair with the validation errors.
 * The Gemini call itself is mocked; no network.
 */
const calls: {
  system: string;
  messages: { role: string; content: string }[];
  json?: boolean;
  jsonSchema?: unknown;
}[] = [];
let replies: string[] = [];

vi.mock("@/server/ai/gemini", () => ({
  geminiGenerate: vi.fn(async (req: (typeof calls)[number]) => {
    calls.push(req);
    return {
      text: replies.shift() ?? "{}",
      model: "gemini-test",
      durationMs: 1,
    };
  }),
}));

type Json = Record<string, unknown>;

/** A minimal value that satisfies a JSON Schema (required fields only). */
function sample(node: Json, root: Json): unknown {
  if (typeof node.$ref === "string") {
    const name = node.$ref.split("/").pop()!;
    return sample(
      ((root.definitions ?? root.$defs) as Json)[name] as Json,
      root,
    );
  }
  if ("const" in node) return node.const;
  if (Array.isArray(node.enum)) return node.enum[0];
  const union = (node.anyOf ?? node.oneOf) as Json[] | undefined;
  if (union)
    return sample(union.find((u) => u.type !== "null") ?? union[0], root);
  const type = Array.isArray(node.type)
    ? node.type.find((t) => t !== "null")
    : node.type;
  switch (type) {
    case "string": {
      if (node.format === "uri" || node.format === "url")
        return "https://example.com/";
      const min = Number(node.minLength ?? 1);
      return "т".repeat(Math.max(min, 1));
    }
    case "integer":
    case "number":
      return Number(
        node.minimum ??
          (node.exclusiveMinimum !== undefined
            ? Number(node.exclusiveMinimum) + 1
            : 1),
      );
    case "boolean":
      return false;
    case "null":
      return null;
    case "array":
      return Array.from({ length: Number(node.minItems ?? 1) }, () =>
        sample(node.items as Json, root),
      );
    default: {
      const props = (node.properties ?? {}) as Json;
      const required = (node.required ?? []) as string[];
      return Object.fromEntries(
        required.map((k) => [k, sample(props[k] as Json, root)]),
      );
    }
  }
}

let m: {
  provider: typeof import("@/server/ai/provider");
  saveSettings: typeof import("@/server/settings").saveSettings;
  schemas: [string, z.ZodType][];
};

beforeAll(async () => {
  m = {
    provider: await import("@/server/ai/provider"),
    saveSettings: (await import("@/server/settings")).saveSettings,
    schemas: [
      [
        "Поиск товаров (Mira)",
        (await import("@/server/agents/product-hunter")).Output,
      ],
      [
        "Анализ рынка",
        (await import("@/server/agents/market-analyst")).MarketReportSchema,
      ],
      ["Поставщики", (await import("@/server/agents/supplier-manager")).Output],
      ["Реклама", (await import("@/server/agents/ad-strategist")).Output],
      [
        "Магазин",
        (await import("@/server/agents/store-manager")).StorePlanSchema,
      ],
      [
        "Классификация миссии",
        (await import("@/server/orchestrator/planner")).ClassificationSchema,
      ],
    ],
  };
  await m.saveSettings("ai", { provider: "gemini" });
});

beforeEach(() => {
  calls.length = 0;
  replies = [];
});

describe("agent schemas through the Gemini path", () => {
  it("covers every agent that asks the model for JSON", () => {
    expect(m.schemas).toHaveLength(6);
  });

  it.each([0, 1, 2, 3, 4, 5])(
    "schema %i: JSON mode, format in the prompt, no responseSchema",
    async (i) => {
      const [, schema] = m.schemas[i];
      const json = m.provider.toJsonSchema(schema);
      const valid = sample(json, json);
      expect(schema.safeParse(valid).success).toBe(true);
      replies = [JSON.stringify(valid)];

      const gemini = new m.provider.GeminiProvider();
      const res = await gemini.generateStructured({
        system: "Ты агент.",
        prompt: "Задача",
        schema,
      });
      expect(res.data).toEqual(schema.parse(valid));
      expect(res.repairs).toBe(0);
      expect(calls).toHaveLength(1);
      expect(calls[0].json).toBe(true);
      expect(calls[0].jsonSchema).toBeUndefined();
      expect(calls[0].system).toContain("Формат ответа");
      // every top-level field is named in the prompt
      for (const key of Object.keys((json.properties ?? {}) as Json))
        expect(calls[0].system).toContain(`"${key}"`);
    },
  );

  it.each([0, 1, 2, 3, 4, 5])(
    "schema %i: an invalid reply gets one repair with the validation errors",
    async (i) => {
      const [, schema] = m.schemas[i];
      const json = m.provider.toJsonSchema(schema);
      replies = ["[]", JSON.stringify(sample(json, json))];
      const res = await new m.provider.GeminiProvider().generateStructured({
        system: "s",
        prompt: "p",
        schema,
      });
      expect(res.repairs).toBe(1);
      expect(calls).toHaveLength(2);
      expect(calls[1].messages.at(-1)?.content).toMatch(
        /JSON не прошёл проверку: .+Исправь/,
      );
    },
  );

  it("fails honestly after the single repair", async () => {
    const [, schema] = m.schemas[0];
    replies = ["[]", "[]"];
    await expect(
      new m.provider.GeminiProvider().generateStructured({
        system: "s",
        prompt: "p",
        schema,
      }),
    ).rejects.toThrow(/некорректный результат/);
    expect(calls).toHaveLength(2);
  });
});
