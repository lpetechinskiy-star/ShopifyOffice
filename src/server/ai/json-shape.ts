/**
 * A compact, TypeScript-like description of a JSON Schema for the prompt.
 * Gemini gets JSON mode plus this text instead of a responseSchema (large
 * schemas are refused with «too many states»); the reply is then checked
 * locally with the same Zod schema.
 */
type Json = Record<string, unknown>;

const MAX_DESC = 90;

export function describeJsonShape(root: Json): string {
  const defs = {
    ...((root.definitions as Json | undefined) ?? {}),
    ...((root.$defs as Json | undefined) ?? {}),
  };

  function resolve(node: Json, depth: number): Json {
    const ref = node.$ref;
    if (typeof ref !== "string" || depth > 8) return node;
    if (ref === "#") return root;
    const name = ref.split("/").pop() ?? "";
    return (defs[name] as Json | undefined) ?? {};
  }

  function render(input: unknown, indent: string, depth: number): string {
    if (!input || typeof input !== "object") return "any";
    const node = resolve(input as Json, depth);
    if (depth > 12) return "any";
    if ("const" in node) return JSON.stringify(node.const);
    if (Array.isArray(node.enum))
      return node.enum.map((v) => JSON.stringify(v)).join(" | ");
    const union = (node.anyOf ?? node.oneOf) as unknown[] | undefined;
    if (Array.isArray(union))
      return [...new Set(union.map((u) => render(u, indent, depth + 1)))].join(
        " | ",
      );
    const type = node.type;
    if (Array.isArray(type))
      return type
        .map((t) => render({ ...node, type: t }, indent, depth + 1))
        .join(" | ");
    switch (type) {
      case "string": {
        const fmt = node.format ? ` (${String(node.format)})` : "";
        return `string${fmt}`;
      }
      case "integer":
      case "number": {
        const lo = node.minimum ?? node.exclusiveMinimum;
        const hi = node.maximum ?? node.exclusiveMaximum;
        const range =
          lo !== undefined && hi !== undefined
            ? ` /* ${String(lo)}–${String(hi)} */`
            : lo !== undefined
              ? ` /* от ${String(lo)} */`
              : hi !== undefined
                ? ` /* до ${String(hi)} */`
                : "";
        return `${type}${range}`;
      }
      case "boolean":
        return "boolean";
      case "null":
        return "null";
      case "array": {
        const item = render(node.items, indent, depth + 1);
        const limits = [
          node.minItems ? `минимум ${String(node.minItems)}` : null,
          node.maxItems !== undefined
            ? `максимум ${String(node.maxItems)}`
            : null,
        ].filter(Boolean);
        const array =
          !item.startsWith("{") && item.includes(" | ")
            ? `(${item})[]`
            : `${item}[]`;
        return limits.length ? `${array} /* ${limits.join(", ")} */` : array;
      }
      case "object":
      default: {
        const props = node.properties as Json | undefined;
        if (!props) return type === "object" ? "object" : "any";
        const required = new Set((node.required as string[] | undefined) ?? []);
        const inner = `${indent}  `;
        const lines = Object.entries(props).map(([key, value]) => {
          const desc = (value as Json | undefined)?.description;
          const note =
            typeof desc === "string" && desc.trim()
              ? ` // ${desc.trim().replace(/\s+/g, " ").slice(0, MAX_DESC)}`
              : "";
          const opt = required.has(key) ? "" : "?";
          return `${inner}"${key}"${opt}: ${render(value, inner, depth + 1)};${note}`;
        });
        return `{\n${lines.join("\n")}\n${indent}}`;
      }
    }
  }

  return render(root, "", 0);
}
