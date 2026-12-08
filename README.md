# Shopify AI Command Center

Локальный центр управления Shopify-бизнесом: шесть специализированных AI-агентов, координатор (Orchestrator), виртуальный AI Office, очередь задач и подтверждение внешних действий. Работает на вашем MacBook, бесплатно, без облачных API.

> **Текущий статус: Этап 1 из 7 (Foundation) завершён.** Агенты пока не выполняют задачи: очередь и worker появятся на Этапе 2, локальная модель — на Этапе 3. Подробности — в [docs/PROGRESS.md](docs/PROGRESS.md).

## Требования

| Что | Зачем | Как установить |
| --- | --- | --- |
| macOS (Apple Silicon или Intel) | основная платформа | — |
| Node.js 22 LTS (минимум 20.19) | запуск приложения | [nodejs.org](https://nodejs.org) или `brew install node@22` |
| Git | контроль версий | `xcode-select --install` |
| Ollama *(нужна с Этапа 3)* | локальная языковая модель | [ollama.com/download](https://ollama.com/download) |

Платных сервисов и API-ключей не требуется.

## Установка и запуск

```bash
git clone <адрес-репозитория> shopify-ai-command-center
cd shopify-ai-command-center
npm install          # зависимости + генерация Prisma Client
npm run setup        # создаёт data/command-center.db и применяет миграции
npm run dev          # http://localhost:3000
```

Для «рабочего» режима (быстрее, меньше памяти):

```bash
npm run build && npm start
```

Приложение работает, пока запущен процесс `npm run dev` / `npm start` и включён MacBook. Если компьютер выключен — ничего не выполняется.

## Локальная модель (Ollama)

Модель не устанавливается автоматически. После установки Ollama:

```bash
ollama pull qwen2.5:7b     # MacBook с 16 ГБ RAM и больше
# или
ollama pull qwen2.5:3b     # MacBook с 8 ГБ RAM
```

Индикатор **Ollama** внизу боковой панели станет зелёным, а в **Settings → System** появится список моделей. Все шесть агентов будут использовать одну общую модель — шесть тяжёлых моделей одновременно не запускаются.

## Команды

| Команда | Что делает |
| --- | --- |
| `npm run dev` | dev-сервер с hot reload |
| `npm run build` / `npm start` | production-сборка и запуск |
| `npm run setup` / `npm run db:migrate` | применить миграции к локальной SQLite |
| `npm run db:studio` | просмотр базы в Prisma Studio (локально в браузере) |
| `npm run check` | typecheck + lint + unit/integration-тесты |
| `npm run test:e2e` | сборка + Playwright UI-тесты (headless) |

Перед первым `npm run test:e2e` установите браузер для тестов: `npx playwright install chromium`.

## Где хранятся данные

* База: `data/command-center.db` (SQLite, в git не попадает).
* Тесты используют отдельные файлы `data/test/*.db` и не трогают ваши данные.
* Никакие данные не отправляются на сторонние серверы.

## Демо-режим

В AI Office есть переключатель **Демо-режим**: он показывает анимации на демонстрационных данных. Такие данные помечены баннером и меткой `DEMO`, не записываются в базу и не участвуют в аналитике.

## Структура

```
prisma/            схема и миграции SQLite
src/app/           страницы (App Router) и API (/api/system/status, /api/office)
src/components/    ui (shadcn/ui), layout, office, agents, settings, common
src/lib/agents/    реестр шести агентов, схема их настроек
src/lib/data/      серверные загрузчики данных (только реальные данные из SQLite)
src/lib/domain/    статусы задач/агентов/здоровья системы (Zod)
src/lib/system/    проверки SQLite, Ollama, worker, браузера
tests/             unit, integration (реальная SQLite), e2e (Playwright)
docs/              архитектура и прогресс
```

Подробнее — [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Если что-то не работает

* **«Схема не применена» / ошибка SQLite** — выполните `npm run db:migrate`.
* **Ollama: «Не запущена»** — откройте приложение Ollama или выполните `ollama serve`.
* **Ollama: «нет моделей»** — `ollama pull qwen2.5:7b`.
* **`better-sqlite3` не собирается при `npm install`** — установите Xcode Command Line Tools: `xcode-select --install`, затем повторите `npm install`.
