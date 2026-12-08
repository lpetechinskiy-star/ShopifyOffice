import { Construction } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

/**
 * Honest placeholder for a module scheduled for a later stage. It lists what
 * will be built and contains no buttons that pretend to work.
 */
export function ModulePlanned({
  eyebrow,
  title,
  description,
  stage,
  features,
  agent,
}: {
  eyebrow: string;
  title: string;
  description: string;
  stage: number;
  features: string[];
  agent?: string;
}) {
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} description={description} />
      <Card className="max-w-3xl">
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Construction className="size-4 text-muted-foreground" />
            </span>
            <div>
              <CardTitle className="flex items-center gap-2">
                Not configured yet
                <Badge variant="outline">Этап {stage}</Badge>
              </CardTitle>
              <CardDescription className="mt-0.5">
                Раздел ещё не реализован. Данные здесь появятся только после реальной работы{agent ? ` агента ${agent}` : " системы"} —
                без демонстрационных цифр.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-[11.5px] font-medium tracking-wide text-muted-foreground uppercase">Что здесь будет</div>
          <ul className="mt-2 grid gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2">
            {features.map((f) => (
              <li key={f} className="flex gap-2">
                <span className="mt-[7px] size-1 shrink-0 rounded-full bg-muted-foreground/50" />
                {f}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </>
  );
}
