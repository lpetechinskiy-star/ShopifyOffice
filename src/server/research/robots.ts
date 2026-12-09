/**
 * Minimal robots.txt support (RFC 9309): groups by user-agent, Allow/Disallow
 * with "*" and "$", longest-match wins, Allow wins ties.
 */
export const BOT_NAME = "ShopifyAICommandCenter";

interface Rule {
  allow: boolean;
  pattern: string;
}

export interface RobotsRules {
  /** "allow_all" when robots.txt is missing; "deny_all" when it cannot be read safely */
  mode: "rules" | "allow_all" | "deny_all";
  rules: Rule[];
  crawlDelaySec: number | null;
  reason?: string;
}

export function parseRobots(text: string, botName = BOT_NAME): RobotsRules {
  const groups: { agents: string[]; rules: Rule[]; delay: number | null }[] = [];
  let current: { agents: string[]; rules: Rule[]; delay: number | null } | null = null;
  let lastWasAgent = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [], delay: null };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === "allow" || key === "disallow") {
      if (key === "disallow" && value === "") continue; // empty Disallow = allow everything
      current.rules.push({ allow: key === "allow", pattern: value });
    } else if (key === "crawl-delay") {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) current.delay = n;
    }
  }
  const name = botName.toLowerCase();
  const specific = groups.filter((g) => g.agents.some((a) => a !== "*" && name.includes(a)));
  const chosen = specific.length > 0 ? specific : groups.filter((g) => g.agents.includes("*"));
  return {
    mode: "rules",
    rules: chosen.flatMap((g) => g.rules),
    crawlDelaySec: chosen.map((g) => g.delay).find((d) => d !== null) ?? null,
  };
}

function patternToRegex(pattern: string): RegExp {
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

export function isAllowed(rules: RobotsRules, pathWithQuery: string): boolean {
  if (rules.mode === "allow_all") return true;
  if (rules.mode === "deny_all") return false;
  let best: Rule | null = null;
  for (const rule of rules.rules) {
    if (!patternToRegex(rule.pattern).test(pathWithQuery)) continue;
    if (!best || rule.pattern.length > best.pattern.length || (rule.pattern.length === best.pattern.length && rule.allow)) {
      best = rule;
    }
  }
  return best ? best.allow : true;
}

const cache = new Map<string, { at: number; rules: RobotsRules }>();
const CACHE_MS = 60 * 60 * 1000;

/** Fetch and cache robots.txt for an origin. Unreadable robots.txt is treated conservatively. */
export async function getRobots(origin: string, userAgent: string): Promise<RobotsRules> {
  const hit = cache.get(origin);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.rules;
  let rules: RobotsRules;
  try {
    const res = await fetch(`${origin}/robots.txt`, {
      headers: { "User-Agent": userAgent },
      signal: AbortSignal.timeout(8000),
      redirect: "follow",
    });
    if (res.status === 404 || res.status === 410) rules = { mode: "allow_all", rules: [], crawlDelaySec: null };
    else if (res.status === 401 || res.status === 403)
      rules = { mode: "deny_all", rules: [], crawlDelaySec: null, reason: `robots.txt вернул HTTP ${res.status}` };
    else if (!res.ok)
      rules = { mode: "deny_all", rules: [], crawlDelaySec: null, reason: `robots.txt недоступен (HTTP ${res.status})` };
    else rules = parseRobots(await res.text());
  } catch (err) {
    rules = {
      mode: "deny_all",
      rules: [],
      crawlDelaySec: null,
      reason: `robots.txt не удалось загрузить: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
  cache.set(origin, { at: Date.now(), rules });
  return rules;
}
