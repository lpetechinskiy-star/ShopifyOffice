import { describe, expect, it } from "vitest";
import { count, plural } from "@/lib/format";

describe("plural", () => {
  const f = (n: number) => plural(n, "агент", "агента", "агентов");
  it("picks the Russian form by the number", () => {
    expect([0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111].map(f)).toEqual([
      "агентов", "агент", "агента", "агента", "агентов", "агентов", "агентов",
      "агентов", "агент", "агента", "агентов", "агент", "агентов",
    ]);
  });
  it("count puts the number in front", () => {
    expect(count(3, "запрос", "запроса", "запросов")).toBe("3 запроса");
  });
});
