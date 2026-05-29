export type ModelId =
  | "google/gemini-2.5-pro"
  | "openai/gpt-4.1"
  | "anthropic/claude-sonnet-4.5"
  | "qwen/qwen2.5-vl-72b-instruct";

export interface ModelOption {
  id: ModelId;
  label: string;
  badge: string;
  pricePer1M: number;
  description: string;
}

/** Цены за 1M токенов (среднее input+output, USD) — для оценки в UI */
export const MODELS: ModelOption[] = [
  {
    id: "google/gemini-2.5-pro",
    label: "Gemini 2.5 Pro",
    badge: "🥇",
    pricePer1M: 1.25,
    description: "Лучшее качество, оптимальная цена",
  },
  {
    id: "openai/gpt-4.1",
    label: "GPT-4.1",
    badge: "🥈",
    pricePer1M: 2.0,
    description: "Надёжная замена GPT-4o",
  },
  {
    id: "anthropic/claude-sonnet-4.5",
    label: "Claude Sonnet 4.5",
    badge: "🥉",
    pricePer1M: 3.0,
    description: "Сильное рассуждение и точность",
  },
  {
    id: "qwen/qwen2.5-vl-72b-instruct",
    label: "Qwen2.5-VL-72B",
    badge: "💰",
    pricePer1M: 0.4,
    description: "Дешёвый vision, хорош для черновика",
  },
];

export function getModelById(id: string): ModelOption | undefined {
  return MODELS.find((m) => m.id === id);
}

export function estimateCostUsd(
  promptTokens: number,
  completionTokens: number,
  pricePer1M: number
): number {
  const total = promptTokens + completionTokens;
  return (total / 1_000_000) * pricePer1M;
}

export function displayCostUsd(amount: number): number {
  return amount * 1.3;
}
