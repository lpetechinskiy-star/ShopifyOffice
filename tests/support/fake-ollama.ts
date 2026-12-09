/**
 * Minimal fake Ollama HTTP server for tests (the real Ollama is not
 * available in CI). It answers /api/version, /api/tags and /api/chat; for
 * structured requests it builds the smallest JSON instance that satisfies
 * the `format` JSON schema, so every agent's Zod validation can pass.
 */
import http from "node:http";
import type { AddressInfo } from "node:net";

type Schema = {
  type?: string | string[];
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: unknown[];
  const?: unknown;
  anyOf?: Schema[];
  oneOf?: Schema[];
  minItems?: number;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  minLength?: number;
  format?: string;
  default?: unknown;
};

export function sampleFromSchema(s: Schema, key = "value"): unknown {
  if (s.const !== undefined) return s.const;
  if (s.enum?.length) return s.enum[0];
  const variants = s.anyOf ?? s.oneOf;
  if (variants?.length) {
    const nonNull = variants.find((v) => v.type !== "null") ?? variants[0];
    return sampleFromSchema(nonNull, key);
  }
  const type = Array.isArray(s.type) ? (s.type.find((t) => t !== "null") ?? "null") : s.type;
  switch (type) {
    case "object": {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(s.properties ?? {})) out[k] = sampleFromSchema(v, k);
      return out;
    }
    case "array":
      return Array.from({ length: Math.max(1, s.minItems ?? 0) }, () => sampleFromSchema(s.items ?? { type: "string" }, key));
    case "integer":
    case "number": {
      if (s.minimum !== undefined) return Math.max(s.minimum, Math.min(s.maximum ?? 3, 3));
      if (s.exclusiveMinimum !== undefined) return s.exclusiveMinimum + 1;
      return s.maximum !== undefined ? Math.min(3, s.maximum) : 3;
    }
    case "boolean":
      return false;
    case "null":
      return null;
    case "string":
    default: {
      if (s.format === "uri" || s.format === "url") return "https://example.com/";
      const base = `Test ${key}`;
      return base.length >= (s.minLength ?? 0) ? base : base.padEnd(s.minLength ?? 0, "x");
    }
  }
}

export interface FakeOllama {
  url: string;
  calls: { model: string; hasFormat: boolean }[];
  close(): Promise<void>;
}

export async function startFakeOllama(opts: { models?: string[]; delayMs?: number } = {}): Promise<FakeOllama> {
  const models = opts.models ?? ["qwen2.5:3b"];
  const calls: FakeOllama["calls"] = [];
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const send = (status: number, data: unknown) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(data));
      };
      if (req.url === "/api/version") return send(200, { version: "0.0.0-fake" });
      if (req.url === "/api/tags") {
        return send(200, { models: models.map((name) => ({ name, model: name, size: 1_900_000_000, details: { parameter_size: "3B", family: "qwen2" } })) });
      }
      if (req.url === "/api/chat") {
        const parsed = JSON.parse(body || "{}") as { model: string; format?: Schema };
        if (!models.includes(parsed.model)) return send(404, { error: `model "${parsed.model}" not found` });
        calls.push({ model: parsed.model, hasFormat: Boolean(parsed.format) });
        const content = parsed.format ? JSON.stringify(sampleFromSchema(parsed.format)) : "Краткое резюме (тестовый ответ).";
        const reply = () =>
          send(200, { model: parsed.model, message: { role: "assistant", content }, done: true, total_duration: 1_000_000, eval_count: 10, prompt_eval_count: 10 });
        if (opts.delayMs) setTimeout(reply, opts.delayMs);
        else reply();
        return;
      }
      send(404, { error: "not found" });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    calls,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
