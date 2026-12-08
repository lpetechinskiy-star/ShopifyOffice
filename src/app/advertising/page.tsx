import type { Metadata } from "next";
import { ModulePlanned } from "@/components/common/module-planned";

export const metadata: Metadata = { title: "Advertising" };

export default function Page() {
  return (
    <ModulePlanned
      eyebrow="Advertising"
      title="Рекламные концепции"
      description="Hooks, сценарии коротких видео, UGC-концепции и тексты для TikTok и Meta Ads. Реклама никогда не запускается автоматически."
      stage={5}
      agent="Ad Strategist"
      features={["Концепции с аудиторией и проблемой покупателя", "Hooks и первые секунды ролика", "Сценарии и тексты объявлений", "Сравнение рекламных подходов", "Риски каждого креатива", "Анализ рекламы конкурентов"]}
    />
  );
}
