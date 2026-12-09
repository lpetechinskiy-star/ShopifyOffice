import { ExternalLink } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { RELIABILITY_LABEL, SOURCE_STATUS_LABEL } from "@/lib/domain/product";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/empty-state";

export interface SourceRow {
  id: string;
  url: string;
  title: string | null;
  method: string;
  status: string;
  httpStatus: number | null;
  dataType: string;
  reliability: string;
  retrievedAt: Date;
  excerpt?: string | null;
}

/** Every attempted source, including blocked ones — the user sees what was and was not accessible. */
export function SourcesList({ sources, empty = "Источников нет" }: { sources: SourceRow[]; empty?: string }) {
  if (!sources.length) return <EmptyState compact title={empty} description="Агент работал без внешних страниц — все выводы помечены как оценки или гипотезы." />;
  return (
    <ul className="divide-y" data-testid="sources-list">
      {sources.map((s) => (
        <li key={s.id} className="flex items-start gap-3 py-2">
          <div className="min-w-0 flex-1">
            <a href={s.url} target="_blank" rel="noreferrer noopener" className="flex items-center gap-1 text-[13px] hover:underline">
              <span className="truncate">{s.title || s.url}</span>
              <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
            </a>
            <div className="truncate text-[11.5px] text-muted-foreground">
              {s.dataType} · {s.method} · {formatDateTime(s.retrievedAt.toISOString())}
              {s.httpStatus ? ` · HTTP ${s.httpStatus}` : ""}
            </div>
          </div>
          <div className="flex shrink-0 gap-1">
            <Badge variant={s.status === "ok" ? "outline" : s.status === "error" ? "danger" : "warning"}>{SOURCE_STATUS_LABEL[s.status] ?? s.status}</Badge>
            {s.status === "ok" && <Badge variant={s.reliability === "verified" ? "brand" : "outline"}>{RELIABILITY_LABEL[s.reliability] ?? s.reliability}</Badge>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export interface FactRow {
  id: string;
  statement: string;
  kind: string;
  confidence: string;
  topic: string | null;
  source: { url: string } | null;
}

const KIND_STYLE: Record<string, { label: string; variant: "brand" | "info" | "warning" }> = {
  fact: { label: "Факт", variant: "brand" },
  estimate: { label: "Оценка", variant: "info" },
  hypothesis: { label: "Гипотеза", variant: "warning" },
};

/** Facts, estimates and hypotheses are always shown separately labelled. */
export function FactsList({ facts }: { facts: FactRow[] }) {
  if (!facts.length) return <EmptyState compact title="Утверждений пока нет" />;
  return (
    <ul className="space-y-2" data-testid="facts-list">
      {facts.map((f) => {
        const k = KIND_STYLE[f.kind] ?? KIND_STYLE.hypothesis;
        return (
          <li key={f.id} className="flex items-start gap-2.5 text-[13px]">
            <Badge variant={k.variant} className="mt-0.5 w-[70px] justify-center">
              {k.label}
            </Badge>
            <div className="min-w-0 flex-1">
              <p className="leading-snug">{f.statement}</p>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                уверенность: {f.confidence}
                {f.topic ? ` · ${f.topic}` : ""}
                {f.source && (
                  <>
                    {" · "}
                    <a href={f.source.url} target="_blank" rel="noreferrer noopener" className="underline underline-offset-2">
                      источник
                    </a>
                  </>
                )}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
