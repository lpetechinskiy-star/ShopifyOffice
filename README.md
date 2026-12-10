# Shopify AI Command Center

Локальный центр управления Shopify-бизнесом. Шесть AI-агентов и координатор работают через очередь задач в SQLite. Есть виртуальный офис, поиск товаров, анализ рынка и поставщиков, юнит-экономика, рекламные концепции, материалы для магазина, раздел «Ждут решения» и статистика. Интерфейс на русском.

Всё работает на вашем MacBook бесплатно: локальная модель через Ollama, без облачных API и платных сервисов.

> **Статус: Этап 2 + Premium 2.5D Redesign.** Агенты выполняют реальные задачи через worker и локальную модель. Что работает, а что нет — в [docs/PROGRESS.md](docs/PROGRESS.md).

## Скриншоты

| Главная | Офис |
|---|---|
| ![Главная](docs/screenshots/overview.webp) | ![Офис](docs/screenshots/office.webp) |
| **Офис в демо-режиме** | **Панель сотрудника** |
| ![Демо-режим](docs/screenshots/office-demo.webp) | ![Панель сотрудника](docs/screenshots/office-panel.webp) |
| **Сотрудник крупным планом** | **Табло команды** |
| ![Крупный план](docs/screenshots/office-closeup.webp) | ![Табло команды](docs/screenshots/office-tv.webp) |

## Требования

| Что | Зачем | Как установить |
| --- | --- | --- |
| macOS (Apple Silicon или Intel) | основная платформа | — |
| Node.js 22 LTS (минимум 20.19) | приложение и worker | [nodejs.org](https://nodejs.org) или `brew install node@22` |
| Git, Xcode Command Line Tools | установка зависимостей | `xcode-select --install` |
| Ollama | локальная языковая модель для агентов | [ollama.com/download](https://ollama.com/download) |
| Chromium для Playwright *(необязательно)* | чтение страниц, которые не отдаются обычным HTTP | `npx playwright install chromium` |
| SearXNG *(необязательно)* | поиск в открытом вебе | свой локальный экземпляр, см. ниже |

Платных сервисов и API-ключей не требуется.

## Установка и запуск

```bash
git clone <адрес-репозитория> shopify-ai-command-center
```

```bash
cd shopify-ai-command-center
```

```bash
npm install
```

```bash
npm run setup
```

```bash
npm run dev
```

* `npm install` ставит зависимости и генерирует Prisma Client.
* `npm run setup` создаёт `data/command-center.db` и применяет миграции.
* `npm run dev` запускает веб-интерфейс (http://localhost:3000) **и** фоновый worker одной командой. Ctrl+C останавливает оба: незавершённые задачи возвращаются в очередь.

Режим «для работы» — быстрее и экономнее по памяти:

```bash
npm run build && npm start
```

Задачи выполняются, только пока запущен `npm run dev` или `npm start` и MacBook не спит. После перезапуска worker продолжит прерванные задачи.

## Запуск в браузере без установки (GitHub Codespaces)

Откройте https://codespaces.new/lpetechinskiy-star/ShopifyOffice?ref=claude/adoring-clarke-q8axtd и нажмите **Create codespace**. Зависимости, база и сборка ставятся сами (первый раз 5–8 минут), затем сайт открывается в новой вкладке. Ссылка на сайт приватная: открыть её может только владелец codespace после входа в GitHub.

* Новые коммиты в ветке подтягиваются автоматически: сайт пересобирается сам, достаточно обновить страницу через 3–4 минуты.
* Если сайт не открывается, значит codespace уснул после простоя: откройте его на https://github.com/codespaces, сайт запустится снова.
* Ollama в codespace нет: интерфейс работает полностью, но агенты не выполняют задачи.

## Локальная модель (Ollama)

Модели **не скачиваются автоматически**. Установите Ollama и выберите модель под объём памяти:

```bash
ollama pull qwen2.5:7b
```

```bash
ollama pull qwen2.5:3b
```

* `qwen2.5:7b` — для MacBook с 16 ГБ RAM и больше (лучшее качество).
* `qwen2.5:3b` — для 8 ГБ RAM.

Затем в **Settings → AI · Ollama** выберите установленную модель и нажмите **«Проверить модель»**. Все агенты используют одну общую модель. Одновременно выполняется не больше двух задач; лимит настраивается в Settings → Worker.

Без модели приложение работает дальше: ручные расчёты unit economics, CSV-импорт, просмотр данных и экспорт. Задачи агентов завершатся понятной ошибкой с подсказкой, что сделать.

## Источники данных

* **Ваши ссылки.** Страницы товаров, конкурентов и поставщиков в поле «Ссылки» при запуске задачи.
* **CSV-импорт.** Товары и поставщики (разделы «Поиск товаров» и «Поставщики»). Данные помечаются как «CSV, не проверено».
* **SearXNG.** Необязательный. Укажите адрес своего экземпляра (например, `http://127.0.0.1:8080`, с включённым JSON-форматом) в Settings → Поиск. Без него агенты работают только по ссылкам и CSV.
* **Playwright** (headless Chromium) открывает только публичные страницы.

Приложение **не обходит** CAPTCHA, авторизацию, paywall, rate limits и запреты `robots.txt`. Такие источники помечаются как недоступные. Цены берутся только из машиночитаемой разметки страницы (schema.org, Open Graph) и никогда не угадываются. У каждого источника сохраняются URL, дата, способ получения и надёжность. Выводы разделены на факты, оценки и гипотезы.

## Что приложение никогда не делает само

* Не отправляет письма и сообщения: письма поставщикам — только черновики в разделе «Ждут решения».
* Не совершает покупок и платежей, не передаёт личные и платёжные данные.
* Не изменяет Shopify-магазин и не запускает рекламу: интеграции не подключены. После одобрения вы применяете изменения вручную.

## Команды

| Команда | Что делает |
| --- | --- |
| `npm run dev` | веб-интерфейс (hot reload) + worker |
| `npm run build` / `npm start` | production-сборка; запуск веб-интерфейса + worker |
| `npm run dev:web` / `npm run worker` | только веб-интерфейс / только worker |
| `npm run setup` / `npm run db:migrate` | применить миграции к локальной SQLite |
| `npm run db:studio` | просмотр базы в Prisma Studio |
| `npm run check` | typecheck + lint + unit/integration-тесты |
| `npm run test:e2e` | сборка + Playwright UI-тесты (headless) |

## Где хранятся данные

* База: `data/command-center.db` (SQLite, в git не попадает). Резервная копия — копия этого файла при остановленном приложении.
* Экспорт CSV/JSON: Settings → Экспорт данных, а также кнопки на страницах Tasks, Products, Suppliers, Profit и Statistics.
* Тесты используют отдельные файлы `data/test/*.db` и не трогают ваши данные.

## Демо-режим

Переключатель **Демо-режим** в офисе показывает анимации на примерных данных. Они помечены баннером и меткой `ДЕМО`, не записываются в базу и не участвуют в статистике.

## Структура

```
prisma/              схема и миграции SQLite
scripts/dev.mjs      запуск веб-интерфейса и worker вместе
src/app/             страницы (App Router), server actions, API (/api/system/status, /api/office, /api/export/[type])
src/components/      ui (shadcn/ui), layout, office3d (3D-офис на React Three Fiber), motion, overview, agents, products, profit, reports, statistics, settings
src/lib/             реестр агентов и промпты, загрузчики данных, домен (Zod), расчёты unit economics, CSV
src/server/          очередь, агенты, Orchestrator, Ollama, исследования (robots, extract, browser, search), approvals, экспорт
src/worker/          фоновый процесс: heartbeat, слоты, отмена, восстановление
tests/               unit, integration (реальная SQLite + fake Ollama), e2e (Playwright)
docs/                архитектура и прогресс
```

Подробнее — [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Если что-то не работает

* **Worker: «Остановлен» / «Нет ответа».** Запустите `npm run dev` (или отдельно `npm run worker`).
* **Ollama: «Не запущена».** Откройте приложение Ollama или выполните `ollama serve`.
* **«Модель не выбрана» / «не установлена».** `ollama pull qwen2.5:7b`, затем выберите модель в Settings.
* **Playwright: «Не установлен».** `npx playwright install chromium` (или выключите браузер в Settings — тогда страницы читаются только обычным HTTP).
* **Ошибка SQLite / «Схема не применена».** `npm run db:migrate`.
* **`better-sqlite3` не собирается.** `xcode-select --install`, затем снова `npm install`.
