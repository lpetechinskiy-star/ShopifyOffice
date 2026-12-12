import type { Metadata } from "next";
import { DownloadLink } from "@/components/common/download-link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Download } from "lucide-react";
import { getSettings } from "@/server/settings";
import { listModels } from "@/server/ai/ollama";
import { integrationStatuses } from "@/server/approvals/executors";
import { APP_VERSION } from "@/lib/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/common/section";
import { SystemPanel } from "@/components/settings/system-panel";
import { SettingsForm } from "@/components/settings/settings-form";
import { ModelTest } from "@/components/settings/model-test";
import { ApiKeyForm } from "@/components/settings/gemini-key";
import { getSecret, maskKey, type SecretName } from "@/server/ai/secrets";
import { monthUsage, type ExternalService } from "@/server/external/cache";
import {
  aiFields,
  browserFields,
  financeFields,
  searchFields,
  workerFields,
} from "@/components/settings/field-sets";
import { Badge } from "@/components/ui/badge";
import { BlockBoundary } from "@/components/common/block-boundary";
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

/** One independently loaded block: its own skeleton and its own error. */
function Block({
  title,
  height = 160,
  children,
}: {
  title: string;
  height?: number;
  children: React.ReactNode;
}) {
  return (
    <BlockBoundary title={title}>
      <Suspense
        fallback={<Skeleton className="rounded-lg" style={{ height }} />}
      >
        {children}
      </Suspense>
    </BlockBoundary>
  );
}

async function AiForm() {
  await connection();
  const [ai, installed] = await Promise.all([
    getSettings("ai"),
    listModels().catch(() => null),
  ]);
  return <SettingsForm group="ai" fields={aiFields(ai, installed)} />;
}

async function KeyBlock({ service }: { service: SecretName }) {
  await connection();
  const key = await getSecret(service);
  // only the mask of the key reaches the page
  return (
    <ApiKeyForm
      service={service}
      mask={key ? maskKey(key.key) : null}
      fromEnv={key?.source === "env"}
    />
  );
}

/** What Tavily and CJ cost this month, counted by the app itself. */
async function UsageBlock({ service }: { service: ExternalService }) {
  await connection();
  const u = await monthUsage(service);
  const month = new Date(`${u.month}-01T00:00:00Z`).toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
  return (
    <dl className="grid grid-cols-3 gap-2 rounded-lg border bg-background/40 px-3 py-2 text-[12px]" data-testid={`${service}-usage`}>
      {service === "tavily" && (
        <div>
          <dt className="text-muted-foreground">Кредитов за {month}</dt>
          <dd className="font-mono text-[14px] tabular-nums">{Math.round(u.credits * 10) / 10}</dd>
        </div>
      )}
      <div>
        <dt className="text-muted-foreground">Запросов</dt>
        <dd className="font-mono text-[14px] tabular-nums">{u.requests}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Из кеша (бесплатно)</dt>
        <dd className="font-mono text-[14px] tabular-nums">{u.cached}</dd>
      </div>
    </dl>
  );
}

async function WorkerForm() {
  await connection();
  const s = await getSettings("worker");
  return <SettingsForm group="worker" fields={workerFields(s)} columns={1} />;
}

async function BrowserForm() {
  await connection();
  const s = await getSettings("browser");
  return <SettingsForm group="browser" fields={browserFields(s)} />;
}

async function SearchForm() {
  await connection();
  const s = await getSettings("search");
  return <SettingsForm group="search" fields={searchFields(s)} />;
}

async function FinanceForm() {
  await connection();
  const s = await getSettings("finance");
  return <SettingsForm group="finance" fields={financeFields(s)} columns={3} />;
}

function SettingsContent() {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-4">
        <Section
          title="Модель ИИ"
          description="Gemini (облако Google) — основной вариант, Ollama (локально) — запасной. Все агенты используют выбранного провайдера."
        >
          <Block title="Модель ИИ" height={260}>
            <AiForm />
          </Block>
          <div className="mt-4 space-y-3 border-t pt-3">
            <Block title="Ключ Gemini" height={72}>
              <KeyBlock service="gemini" />
            </Block>
            <ModelTest />
          </div>
        </Section>
        <Section
          title="Worker и очередь"
          description="Фоновый процесс, который выполняет задачи агентов."
        >
          <Block title="Worker и очередь" height={72}>
            <WorkerForm />
          </Block>
        </Section>
        <Section
          title="Браузер"
          description="Playwright открывает только публичные страницы. CAPTCHA, авторизация, платный доступ и запреты robots.txt не обходятся — такие источники помечаются как недоступные."
        >
          <Block title="Браузер">
            <BrowserForm />
          </Block>
        </Section>
        <Section
          title="Поиск в сети"
          description="Tavily ищет цены конкурентов (Amazon, Walmart, TikTok Shop, Etsy), отзывы, тренды и фото товаров. Ответы хранятся 24 часа — один и тот же запрос не тратит кредиты дважды. SearXNG — запасной вариант."
        >
          <div className="space-y-3">
            <Block title="Ключ Tavily" height={72}>
              <KeyBlock service="tavily" />
            </Block>
            <ModelTest kind="tavily" />
            <Block title="Расход Tavily" height={56}>
              <UsageBlock service="tavily" />
            </Block>
            <div className="border-t pt-3">
              <Block title="Поиск" height={120}>
                <SearchForm />
              </Block>
            </div>
          </div>
        </Section>
        <Section
          title="Поставщики"
          description="CJ Dropshipping: реальная цена, варианты и доставка в США из их калькулятора. Если товара в CJ нет — поставщик ищется через Tavily (AliExpress, Alibaba) с пометкой «цена со страницы, без доставки»."
        >
          <div className="space-y-3">
            <Block title="Ключ CJ" height={72}>
              <KeyBlock service="cj" />
            </Block>
            <ModelTest kind="cj" />
            <Block title="Запросы к CJ" height={56}>
              <UsageBlock service="cj" />
            </Block>
          </div>
        </Section>
        <Section
          title="Финансовые допущения"
          description="Используются агентом Felix и калькулятором. Пустое поле = «неизвестно», а не ноль."
        >
          <Block title="Финансовые допущения">
            <FinanceForm />
          </Block>
        </Section>
      </div>
      <div className="space-y-4">
        <Section
          title="Система"
          description="Модель, SQLite, Ollama, worker и Playwright"
        >
          <BlockBoundary title="Система">
            <SystemPanel />
          </BlockBoundary>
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
              Ключи Gemini, Tavily и CJ хранятся только локально (SQLite или
              .env.local), в браузер попадают лишь последние 4 символа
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
      <SettingsContent />
    </>
  );
}
