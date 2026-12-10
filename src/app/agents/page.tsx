import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { AGENTS } from "@/lib/agents/registry";
import { getAgentsOverview } from "@/lib/data/agents";
import type { AgentOverview } from "@/lib/data/types";
import { PageHeader } from "@/components/layout/page-header";
import { AgentPortrait } from "@/components/office3d/agent-portrait";
import { ActivityBadge } from "@/components/common/status-badge";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Сотрудники" };

function AgentCard({ def, overview }: { def: (typeof AGENTS)[number]; overview: AgentOverview | undefined }) {
  return (
    <Link
      href={`/agents/${def.id}`}
      className="group flex flex-col rounded-xl border bg-card p-4 shadow-soft transition-shadow hover:shadow-lift focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
    >
      <div className="flex items-start gap-3">
        <AgentPortrait id={def.id} className="size-11" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">{def.name}</span>
            <ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
          <div className="text-[12px] text-muted-foreground">{def.role}</div>
        </div>
        {overview ? <ActivityBadge activity={overview.activity} /> : <Skeleton className="h-5 w-16 rounded-full" />}
      </div>
      <p className="mt-3 line-clamp-3 text-[12.5px] leading-relaxed text-foreground/75">{def.description}</p>
      <div className="mt-auto flex items-center gap-3 pt-4 text-[11.5px] text-muted-foreground">
        <span>Инструментов: {def.allowedTools.length}</span>
        {overview && overview.queuedCount > 0 && <span>· в очереди: {overview.queuedCount}</span>}
        {overview?.activeTask && <span className="truncate">· {overview.activeTask.title}</span>}
      </div>
    </Link>
  );
}

async function AgentGrid() {
  const overview = await getAgentsOverview();
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {AGENTS.map((def) => (
        <AgentCard key={def.id} def={def} overview={overview.find((o) => o.id === def.id)} />
      ))}
    </div>
  );
}

function AgentGridFallback() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {AGENTS.map((def) => (
        <AgentCard key={def.id} def={def} overview={undefined} />
      ))}
    </div>
  );
}

export default function AgentsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Сотрудники"
        title="AI-сотрудники"
        description="Шесть агентов с собственными ролями, инструментами и настройками. Все работают с общей базой и обмениваются результатами через координатора."
      />
      <Suspense fallback={<AgentGridFallback />}>
        <AgentGrid />
      </Suspense>
    </>
  );
}
