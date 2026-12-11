/**
 * Static definitions of the six AI employees.
 *
 * Roles, capabilities and tool permissions live in code (versioned in git).
 * User-editable settings (enabled, temperature, retries, notes) live in the
 * Agent table. System prompts live in src/lib/agents/prompts.ts and task
 * runners (with Zod output schemas) in src/server/agents.
 */

export const AGENT_IDS = [
  "product-hunter",
  "market-analyst",
  "supplier-manager",
  "ad-strategist",
  "profit-analyst",
  "store-manager",
] as const;

export type AgentId = (typeof AGENT_IDS)[number];

export function isAgentId(value: string): value is AgentId {
  return (AGENT_IDS as readonly string[]).includes(value);
}

/** Tools an agent may be granted (enforced by its task runner). */
export const TOOLS = {
  "db.read": { label: "Чтение общей базы" },
  "db.write_findings": { label: "Сохранение результатов и источников" },
  "llm.generate": { label: "Локальная модель (Ollama)" },
  "browser.fetch_page": { label: "Фоновая загрузка страниц (без окна, с учётом robots.txt)" },
  "search.searxng": { label: "Поиск через ваш SearXNG (если настроен)" },
  "import.manual_url": { label: "Ручной ввод URL" },
  "import.csv": { label: "Импорт CSV" },
  "calc.unit_economics": { label: "Финансовые расчёты (TypeScript)" },
  "approval.request": { label: "Запрос подтверждения пользователя" },
} as const;

export type ToolId = keyof typeof TOOLS;

export type HairStyle = "bob" | "short" | "bun" | "curly" | "long" | "buzz";
export type Outfit = "blazer" | "shirt" | "hoodie" | "turtleneck" | "vest" | "cardigan";
export type Accessory = "none" | "glasses" | "headset" | "beard" | "earrings";
/** Role prop on the desk: tells at a glance what the agent does. */
export type DeskProp = "magnifier" | "chart" | "parcels" | "phone-rig" | "calculator" | "shop-bag";

export interface AgentAppearance {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  outfit: Outfit;
  /** Main clothing colour */
  shirt: string;
  /** Secondary clothing colour (collar, inner layer) */
  trim: string;
  accessory: Accessory;
  /** Accent used for the screen glow and UI highlights */
  accent: string;
  prop: DeskProp;
}

export interface AgentDefinition {
  id: AgentId;
  /** Persona name shown in the office */
  name: string;
  role: string;
  tagline: string;
  description: string;
  capabilities: string[];
  /** What a finished report must contain (enforced by the JSON schemas in src/server/agents) */
  outputs: string[];
  /** Hard rules the agent must follow */
  guardrails: string[];
  allowedTools: ToolId[];
  appearance: AgentAppearance;
}

export const AGENTS: readonly AgentDefinition[] = [
  {
    id: "product-hunter",
    name: "Mira",
    role: "Ищет товары",
    tagline: "Поиск перспективных товаров для рынка США",
    description:
      "Ищет товары, решающие конкретные проблемы, исследует ниши с круглогодичным спросом, оценивает признаки спроса и сезонности, анализирует отзывы и передаёт сильных кандидатов Market Analyst.",
    capabilities: [
      "Поиск перспективных товаров и ниш с круглогодичным спросом",
      "Товары с выраженным демонстрационным эффектом",
      "Оценка признаков спроса и сезонности",
      "Анализ отзывов и недостатков существующих продуктов",
      "Формирование списка кандидатов",
    ],
    outputs: [
      "Название, описание, категория",
      "Решаемая проблема и целевая аудитория",
      "Почему товар может быть интересен, преимущества, риски",
      "Источники, дата исследования, уровень уверенности",
    ],
    guardrails: [
      "Не придумывать спрос, продажи и объёмы рынка",
      "Явно указывать нехватку данных",
    ],
    allowedTools: ["db.read", "db.write_findings", "llm.generate", "search.searxng", "browser.fetch_page", "import.manual_url", "import.csv"],
    appearance: { skin: "#E6B48F", hair: "#231C1A", hairStyle: "bob", outfit: "blazer", shirt: "#2F5D50", trim: "#E9E4D8", accessory: "earrings", accent: "#9ECD58", prop: "magnifier" },
  },
  {
    id: "market-analyst",
    name: "Theo",
    role: "Аналитик рынка",
    tagline: "Глубокий анализ рынка США",
    description:
      "Изучает спрос, конкурентов, их предложения и рекламные углы, частые жалобы покупателей, насыщенность ниши, сезонность и сложность выхода на рынок.",
    capabilities: [
      "Анализ спроса и рыночных тенденций",
      "Изучение конкурентов и их предложений",
      "Частые жалобы и неудовлетворённые потребности",
      "Рекламные углы конкурентов",
      "Насыщенность ниши и сложность входа",
    ],
    outputs: [
      "Спрос, конкуренция, основные конкуренты, цены",
      "Сильные и слабые стороны конкурентов",
      "Возможности для нового магазина и риски",
      "Источники и дата получения данных",
    ],
    guardrails: ["Не выдавать предположения за подтверждённые факты"],
    allowedTools: ["db.read", "db.write_findings", "llm.generate", "search.searxng", "browser.fetch_page", "import.manual_url"],
    appearance: { skin: "#C48863", hair: "#1B1715", hairStyle: "short", outfit: "shirt", shirt: "#3D5F8F", trim: "#DCE4EE", accessory: "glasses", accent: "#6AA8F0", prop: "chart" },
  },
  {
    id: "supplier-manager",
    name: "Kai",
    role: "Работа с поставщиками",
    tagline: "Поиск и предварительная проверка поставщиков",
    description:
      "Находит и сравнивает поставщиков: цену, доставку в США, сроки, минимальный заказ, отзывы и подозрительные признаки. Готовит вопросы и письма поставщикам — отправка только после вашего подтверждения.",
    capabilities: [
      "Поиск и сравнение поставщиков",
      "Стоимость товара и доставки в США, сроки",
      "Отзывы и доступная информация о продавце",
      "Выявление подозрительных признаков",
      "Подготовка вопросов и писем поставщикам",
    ],
    outputs: [
      "Название, ссылка, цена, доставка, сроки, MOQ",
      "Проверенные и непроверенные сведения",
      "Риски и общая оценка надёжности",
    ],
    guardrails: [
      "Не называть поставщика проверенным без фактической проверки",
      "Не отправлять сообщения без подтверждения",
    ],
    allowedTools: ["db.read", "db.write_findings", "llm.generate", "search.searxng", "browser.fetch_page", "import.manual_url", "import.csv", "approval.request"],
    appearance: { skin: "#F0C7A2", hair: "#7C4F33", hairStyle: "curly", outfit: "hoodie", shirt: "#8A6B45", trim: "#C9B28C", accessory: "none", accent: "#E9B44C", prop: "parcels" },
  },
  {
    id: "ad-strategist",
    name: "Luna",
    role: "Реклама",
    tagline: "Рекламная стратегия и креативы",
    description:
      "Анализирует рекламу конкурентов, разрабатывает концепции, хуки, сценарии коротких видео, UGC-идеи и тексты для TikTok и Meta Ads. Рекламу не запускает.",
    capabilities: [
      "Анализ рекламных подходов конкурентов",
      "Хуки и первые секунды ролика",
      "Сценарии коротких видео и UGC-концепции",
      "Тексты и заголовки объявлений",
      "Сравнение рекламных подходов",
    ],
    outputs: [
      "Идея, аудитория, проблема покупателя",
      "Хук, сценарий, текст, призыв к действию",
      "Почему может сработать и риски",
    ],
    guardrails: [
      "Не заявлять об эффективности без реальных данных",
      "Не запускать рекламу автоматически",
    ],
    allowedTools: ["db.read", "db.write_findings", "llm.generate"],
    appearance: { skin: "#D9A07A", hair: "#3E2421", hairStyle: "long", outfit: "turtleneck", shirt: "#9A4E5C", trim: "#9A4E5C", accessory: "headset", accent: "#E58FB0", prop: "phone-rig" },
  },
  {
    id: "profit-analyst",
    name: "Felix",
    role: "Считает прибыль",
    tagline: "Юнит-экономика и финансовые сценарии",
    description:
      "Считает себестоимость, комиссии, CPA, валовую и чистую прибыль, маржинальность, CPA и ROAS безубыточности. Все расчёты выполняются проверяемым TypeScript-кодом с тестами, а не языковой моделью.",
    capabilities: [
      "Себестоимость, доставка, комиссии",
      "Валовая и чистая прибыль, маржинальность",
      "CPA и ROAS безубыточности",
      "Сценарный анализ и сравнение цен",
      "Сравнение нескольких поставщиков",
    ],
    outputs: [
      "Выручка, себестоимость, валовая прибыль",
      "Рекламные и прочие расходы, чистая прибыль",
      "Маржинальность, CPA и ROAS безубыточности",
      "Список неизвестных параметров",
    ],
    guardrails: [
      "Не выдумывать комиссии и налоги",
      "Помечать неизвестные параметры",
    ],
    allowedTools: ["db.read", "db.write_findings", "calc.unit_economics"],
    appearance: { skin: "#A86D47", hair: "#121010", hairStyle: "buzz", outfit: "vest", shirt: "#3A4B57", trim: "#EDEDE6", accessory: "beard", accent: "#4FC1A6", prop: "calculator" },
  },
  {
    id: "store-manager",
    name: "Nora",
    role: "Управляющий магазином",
    tagline: "Операционное управление Shopify-магазином",
    description:
      "Помогает со структурой магазина, проверяет страницы и карточки товаров, предлагает улучшения конверсии, формирует чек-листы запуска и отчёты. Любые изменения магазина — только после подтверждения.",
    capabilities: [
      "Структура магазина и чек-листы запуска",
      "Проверка страниц, текстов и карточек товаров",
      "Предложения по улучшению конверсии",
      "Ежедневные и еженедельные отчёты",
    ],
    outputs: ["Найденные проблемы и рекомендации", "Чек-лист запуска", "Отчёты по показателям"],
    guardrails: [
      "Не имитировать подключение к Shopify без реальной авторизации",
      "Изменения магазина только после подтверждения",
    ],
    allowedTools: ["db.read", "db.write_findings", "llm.generate", "browser.fetch_page", "import.manual_url", "approval.request"],
    appearance: { skin: "#EBBC96", hair: "#C49A62", hairStyle: "bun", outfit: "cardigan", shirt: "#5D6B4C", trim: "#EFE8DA", accessory: "none", accent: "#A99AF0", prop: "shop-bag" },
  },
];

export function getAgentDefinition(id: string): AgentDefinition | undefined {
  return AGENTS.find((a) => a.id === id);
}
