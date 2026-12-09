import type { z } from "zod";
import type { AgentId } from "@/lib/agents/registry";
import type { LlmProvider } from "@/server/ai/provider";
import type { LogLevel } from "@/server/logging";

export interface DependencyResult {
  taskId: string;
  kind: string;
  agentId: string | null;
  result: unknown;
}

export interface AgentContext {
  taskId: string;
  title: string;
  parentId: string | null;
  agentId: AgentId | null;
  signal: AbortSignal;
  llm: LlmProvider;
  /** Base prompt + user notes */
  systemPrompt: string;
  /** Agent temperature override (null = global) */
  temperature: number | null;
  deps: DependencyResult[];
  log(message: string, data?: unknown, level?: LogLevel): Promise<void>;
  progress(percent: number, step: string): Promise<void>;
  /** Throws CancelledError when the user cancelled the task */
  checkpoint(): void;
}

export interface TaskRunner<I = unknown, O = unknown> {
  kind: string;
  agentId: AgentId | null;
  /** Human label for the UI */
  label: string;
  /** Does this task need the local LLM? (checked before running) */
  needsLlm: boolean;
  inputSchema: z.ZodType<I>;
  run(ctx: AgentContext, input: I): Promise<O>;
}
