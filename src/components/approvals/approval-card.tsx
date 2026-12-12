"use client";

import { callAction } from "@/lib/guard-action";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Check, Copy, LoaderCircle, ShieldAlert, X } from "lucide-react";
import { decideApprovalAction, type ActionResult } from "@/app/actions/tasks";
import { ACTION_LABEL, type ActionType } from "@/lib/domain/approval";
import { formatRelative } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface ApprovalCardData {
  id: string;
  agentName: string;
  actionType: string;
  title: string;
  reason: string;
  payload: unknown;
  payloadHash: string;
  consequences: string;
  createdAt: string;
  taskId: string | null;
  workflowId: string | null;
}

function EmailPayload({ p }: { p: Record<string, unknown> }) {
  const to = Array.isArray(p.to) ? p.to : [];
  const [copied, setCopied] = useState(false);
  const body = typeof p.body === "string" ? p.body : "";
  return (
    <div className="space-y-2 text-[13px]">
      <div>
        <span className="text-muted-foreground">Кому: </span>
        {to.length
          ? to.map((t, i) => {
              const r = t as { supplier?: string; page?: string };
              return (
                <span key={i}>
                  {i > 0 && ", "}
                  {r.page ? (
                    <a href={r.page} target="_blank" rel="noreferrer noopener" className="underline underline-offset-2">
                      {r.supplier ?? r.page}
                    </a>
                  ) : (
                    r.supplier
                  )}
                </span>
              );
            })
          : "—"}
      </div>
      <div>
        <span className="text-muted-foreground">Тема: </span>
        {String(p.subject ?? "")}
      </div>
      <div className="relative">
        <pre className="max-h-64 overflow-auto rounded-lg bg-background/70 p-3 font-sans text-[13px] leading-relaxed whitespace-pre-wrap">{body}</pre>
        <button
          type="button"
          onClick={() => void navigator.clipboard.writeText(`${String(p.subject ?? "")}\n\n${body}`).then(() => setCopied(true))}
          className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md border bg-card px-2 py-1 text-[11.5px] text-muted-foreground hover:text-foreground"
        >
          <Copy className="size-3" /> {copied ? "Скопировано" : "Копировать"}
        </button>
      </div>
      {Array.isArray(p.questions) && p.questions.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-5 text-[12.5px] text-muted-foreground">
          {p.questions.map((q, i) => (
            <li key={i}>{String(q)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ApprovalCard({ a }: { a: ApprovalCardData }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const isEmail = a.actionType === "send_email" && a.payload && typeof a.payload === "object";
  const decide = (d: "approve" | "reject") => start(async () => setResult(await callAction(() => decideApprovalAction(a.id, d, a.payloadHash))));

  return (
    <article className="rounded-xl border border-status-approval/30 bg-card shadow-soft" data-testid="approval-card">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
            <ShieldAlert className="size-3.5 text-status-approval" />
            {ACTION_LABEL[a.actionType as ActionType] ?? a.actionType} · {a.agentName} · {formatRelative(a.createdAt)}
          </div>
          <h3 className="mt-1 text-[15px] font-semibold">{a.title}</h3>
        </div>
        <Badge variant="warning">Ожидает решения</Badge>
      </header>
      <div className="grid gap-4 px-4 py-3 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-3">
          <div>
            <div className="mb-1 text-[12px] font-medium text-muted-foreground">Что будет сделано</div>
            {isEmail ? (
              <EmailPayload p={a.payload as Record<string, unknown>} />
            ) : (
              <pre className="max-h-64 overflow-auto rounded-lg bg-background/70 p-3 font-mono text-[12px] whitespace-pre-wrap">{JSON.stringify(a.payload, null, 2)}</pre>
            )}
          </div>
        </div>
        <div className="space-y-3 text-[13px]">
          <div>
            <div className="mb-0.5 text-[12px] font-medium text-muted-foreground">Зачем</div>
            <p className="leading-snug">{a.reason}</p>
          </div>
          <div>
            <div className="mb-0.5 text-[12px] font-medium text-muted-foreground">Последствия</div>
            <p className="leading-snug">{a.consequences || "—"}</p>
          </div>
          <div className="font-mono text-[11px] text-muted-foreground" title="SHA-256 содержимого. Если данные изменятся, подтверждение станет недействительным.">
            sha256 {a.payloadHash.slice(0, 16)}…
          </div>
          {a.taskId && (
            <Link href={`/tasks/${a.workflowId ?? a.taskId}`} className="block text-[12.5px] text-muted-foreground underline underline-offset-2 hover:text-foreground">
              Задача-источник
            </Link>
          )}
        </div>
      </div>
      <footer className="flex flex-wrap items-center gap-2 border-t px-4 py-3">
        <Button size="sm" disabled={pending || Boolean(result?.ok)} onClick={() => decide("approve")} data-testid="approve">
          {pending ? <LoaderCircle className="animate-spin" /> : <Check />} Одобрить
        </Button>
        <Button size="sm" variant="outline" disabled={pending || Boolean(result?.ok)} onClick={() => decide("reject")} data-testid="reject">
          <X /> Отклонить
        </Button>
        {result && <span role="status" className={cn("text-[12.5px]", result.ok ? "text-brand" : "text-status-error")}>{result.message}</span>}
      </footer>
    </article>
  );
}
