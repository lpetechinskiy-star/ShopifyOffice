import type { Metadata } from "next";
import { DownloadLink } from "@/components/common/download-link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Download } from "lucide-react";
import { getAllSettings } from "@/server/settings";
import { listModels } from "@/server/ai/ollama";
import { integrationStatuses } from "@/server/approvals/executors";
import { APP_VERSION } from "@/lib/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/common/section";
import { SystemPanel } from "@/components/settings/system-panel";
import { SettingsForm } from "@/components/settings/settings-form";
import { ModelTest } from "@/components/settings/model-test";
import { GeminiKeyForm } from "@/components/settings/gemini-key";
import { getGeminiKey, maskKey } from "@/server/ai/secrets";
import {
  aiFields,
  browserFields,
  financeFields,
  searchFields,
  workerFields,
} from "@/components/settings/field-sets";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Настройки" };

const EXPORTS = [
  { type: "tasks", label: "Задачи" },
  { type: "products", label: "Товары" },
  { type: "suppliers", label: "Поставщики" },
  { type: "reports", label: "Отчёты" },
  { type: "sources", label: "Источники" },
  { type: "approvals", label: "Подтверждения" },
];

async function SettingsContent() {
  await connection();
  const [settings, installed, key] = await Promise.all([
    getAllSettings(),
    listModels().catch(() => null),
    getGeminiKey(),
  ]);
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-4">
        <Section
          title="Модель ИИ"
          description="Gemini (облако Google) — основной вариант, Ollama (локально) — запасной. Все агенты используют выбранного провайдера."
        >
          <SettingsForm group="ai" fields={aiFields(settings.ai, installed)} />
          <div className="mt-4 space-y-3 border-t pt-3">
            {/* only the mask of the key reaches the page */}
            <GeminiKeyForm
              mask={key ? maskKey(key.key) : null}
              fromEnv={key?.source === "env"}
            />
            <ModelTest />
          </div>
        </Section>
        <Section
          title="Worker и очередь"
          description="Фоновый процесс, который выполняет задачи агентов."
        >
          <SettingsForm
            group="worker"
            fields={workerFields(settings.worker)}
            columns={1}
          />
        </Section>
        <Section
          title="Браузер"
          description="Playwright открывает только публичные страницы. CAPTCHA, авторизация, платный доступ и запреты robots.txt не обходятся — такие источники помечаются как недоступные."
        >
          <SettingsForm
            group="browser"
            fields={browserFields(settings.browser)}
          />
        </Section>
        <Section
          title="Поиск"
          description="Без поискового сервиса агенты работают по вашим ссылкам и CSV. Платные поисковые API не используются."
        >
          <SettingsForm group="search" fields={searchFields(settings.search)} />
        </Section>
        <Section
          title="Финансовые допущения"
          description="Используются агентом Felix и калькулятором. Пустое поле = «неизвестно», а не ноль."
        >
          <SettingsForm
            group="finance"
            fields={financeFields(settings.finance)}
            columns={3}
          />
        </Section>
      </div>
      <div className="space-y-4">
        <Section
          title="Система"
          description="Модель, SQLite, Ollama, worker и Playwright"
        >
          <SystemPanel />
        </Section>
        <Section
          title="Внешние интеграции"
          description="Ничего не подключено и не имитируется"
        >
          <ul className="space-y-2.5" data-testid="integrations">
            {integrationStatuses().map((i) => (
              <li key={i.id} className="text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{i.label}</span>
                  <Badge variant={i.configured ? "brand" : "outline"}>
                    {i.configured ? "Подключено" : "Не подключено"}
                  </Badge>
                </div>
                <p className="mt-0.5 text-muted-foreground">{i.note}</p>
              </li>
            ))}
          </ul>
        </Section>
        <Section
          title="Экспорт данных"
          description="Выгрузка напрямую из SQLite"
        >
          <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 gap-y-1.5 text-[12.5px]">
            {EXPORTS.map((e) => (
              <div key={e.type} className="contents">
                <span>{e.label}</span>
                <DownloadLink
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                  href={`/api/export/${e.type}?format=csv`}
                >
                  <Download className="size-3" />
                  CSV
                </DownloadLink>
                <DownloadLink
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                  href={`/api/export/${e.type}?format=json`}
                >
                  <Download className="size-3" />
                  JSON
                </DownloadLink>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11.5px] text-muted-foreground">
            Резервная копия базы — это файл data/command-center.db: скопируйте
            его, когда приложение остановлено.
          </p>
        </Section>
        <Section title="О приложении">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12.5px]">
            <dt className="text-muted-foreground">Версия</dt>
            <dd className="font-mono">{APP_VERSION}</dd>
            <dt className="text-muted-foreground">Режим</dt>
            <dd>
              Локальный; модель — Gemini (облако, бесплатный тариф) или Ollama
            </dd>
            <dt className="text-muted-foreground">Секреты</dt>
            <dd>
              Ключ Gemini хранится только локально (SQLite или .env.local), в
              браузер попадают лишь последние 4 символа
            </dd>
          </dl>
        </Section>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Настройки"
        title="Настройки"
        description="Параметры модели, очереди, браузера и расчётов. Всё хранится в локальной SQLite."
      />
      <Suspense fallback={<Skeleton className="h-[600px] rounded-xl" />}>
        <SettingsContent />
      </Suspense>
    </>
  );
}
