"use client";

import { Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Task controls. The task queue and worker arrive in Stage 2, so the buttons
 * are visibly disabled with an explanation instead of pretending to work.
 */
export function AgentActions({ hasActiveTask }: { hasActiveTask: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} className="rounded-lg focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none">
            <Button variant="outline" size="sm" disabled aria-describedby="stop-hint">
              <Square className="size-3.5" />
              Остановить
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent id="stop-hint">
          {hasActiveTask ? "Остановка задач появится вместе с очередью на Этапе 2" : "Нет активной задачи"}
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} className="rounded-lg focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none">
            <Button size="sm" disabled aria-describedby="start-hint">
              <Play className="size-3.5" />
              Новая задача
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent id="start-hint">Запуск задач появится на Этапе 2 (очередь и worker), выполнение — на Этапе 3</TooltipContent>
      </Tooltip>
    </div>
  );
}
