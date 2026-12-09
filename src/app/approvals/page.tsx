import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PlugZap, ShieldCheck } from "lucide-react";
import { getApprovals } from "@/lib/data/approvals";
import { integrationStatuses } from "@/server/approvals/executors";
import { ACTION_LABEL, type ActionType } from "@/lib/domain/approval";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/common/section";
import { EmptyState } from "@/components/common/empty-state";
import { ApprovalCard } from "@/components/approvals/approval-card";
import { ApprovalStatusBadge } from "@/components/approvals/approval-status";
import { LiveRefresh } from "@/components/common/live-refresh";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Approval Center" };

async function ApprovalsContent() {
  const { pending, history } = await getApprovals();
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <LiveRefresh active intervalMs={8000} />
      <div className="min-w-0 space-y-4">
        <h2 className="text-[14px] font-semibold">
          Ожидают решения <span className="font-mono text-muted-foreground">{pending.length}</span>
        </h2>
        {pending.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="Нет действий, ожидающих подтверждения" description="Когда агент подготовит письмо поставщику или изменение магазина, оно появится здесь. Без вашего решения ничего не отправляется." />
        ) : (
          pending.map((a) => <ApprovalCard key={a.id} a={a} />)
        )}
        <Section title="История решений" description="Последние 50">
          {history.length === 0 ? (
            <EmptyState compact title="Решений пока не было" />
          ) : (
            <ul className="divide-y" data-testid="approval-history">
              {history.map((a) => (
                <li key={a.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-[13px] font-medium">{a.title}</span>
                    <ApprovalStatusBadge status={a.status} />
                  </div>
                  <div className="mt-0.5 text-[12px] text-muted-foreground">
                    {ACTION_LABEL[a.actionType as ActionType] ?? a.actionType} · {a.agentName} · {a.decidedAt ? formatDateTime(a.decidedAt) : formatDateTime(a.createdAt)}
                    {a.taskId && (
                      <>
                        {" · "}
                        <Link href={`/tasks/${a.taskId}`} className="underline underline-offset-2">задача</Link>
                      </>
                    )}
                  </div>
                  {a.outcome && <p className="mt-1 text-[12.5px]">{a.outcome}</p>}
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
      <Section title="Интеграции" description="Что приложение может выполнить само после одобрения.">
        <ul className="space-y-3">
          {integrationStatuses().map((i) => (
            <li key={i.id} className="flex gap-2.5 text-[13px]">
              <PlugZap className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
              <div>
                <div className="font-medium">
                  {i.label} · <span className="text-status-approval">{i.configured ? "настроено" : "не настроено"}</span>
                </div>
                <p className="text-[12.5px] text-muted-foreground">{i.note}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

export default function ApprovalsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Approval Center"
        title="Подтверждение действий"
        description="Любое внешнее действие — письмо, изменение магазина, реклама, оплата — выполняется только после вашего решения. Решение привязано к хешу содержимого."
      />
      <Suspense fallback={<Skeleton className="h-80 rounded-xl" />}>
        <ApprovalsContent />
      </Suspense>
    </>
  );
}
