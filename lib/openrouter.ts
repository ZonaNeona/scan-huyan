import {
  estimateCostUsd,
  getModelById,
  type ModelId,
} from "@/lib/models";
import {
  EMPTY_PASSPORT_FIELDS,
  type PassportFields,
} from "@/lib/passport-schema";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const TRANSLATOR_MODEL = "deepseek/deepseek-v4-flash";
const TRANSLATOR_PRICE_PER_1M = 0.15;

function openRouterHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "HTTP-Referer": process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000",
    "X-Title": "Passport OCR RU",
  };
}

function isMostlyRussian(text: string): boolean {
  const cyrillic = (text.match(/[а-яА-ЯёЁ]/g) ?? []).length;
  const latin = (text.match(/[a-zA-Z]/g) ?? []).length;
  if (cyrillic === 0 && latin === 0) return true;
  return cyrillic >= latin;
}

async function runTextCompletion(
  apiKey: string,
  model: string,
  messages: { role: string; content: string }[],
  pricePer1M: number
): Promise<{ content: string; promptTokens: number; completionTokens: number; costUsd: number }> {
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: openRouterHeaders(apiKey),
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.1,
      max_tokens: 4096,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenRouter ${res.status}: ${errText.slice(0, 500)}`);
  }

  const data = (await res.json()) as Record<string, unknown>;
  const choice = (data.choices as Array<{ message?: { content?: string } }>)?.[0];
  const content = choice?.message?.content?.trim() ?? "";
  const usageRaw = data.usage as
    | { prompt_tokens?: number; completion_tokens?: number }
    | undefined;
  const promptTokens = usageRaw?.prompt_tokens ?? 0;
  const completionTokens = usageRaw?.completion_tokens ?? 0;
  const costUsd = estimateCostUsd(promptTokens, completionTokens, pricePer1M);

  return { content, promptTokens, completionTokens, costUsd };
}

async function localizeReasoning(
  apiKey: string,
  reasoning: string
): Promise<{ text: string; promptTokens: number; completionTokens: number; costUsd: number }> {
  if (isMostlyRussian(reasoning)) {
    return { text: reasoning, promptTokens: 0, completionTokens: 0, costUsd: 0 };
  }

  const result = await runTextCompletion(
    apiKey,
    TRANSLATOR_MODEL,
    [
      {
        role: "system",
        content:
          "Переведи текст рассуждений модели на русский язык. Сохрани структуру, абзацы и смысл. Верни только перевод, без пояснений.",
      },
      { role: "user", content: reasoning },
    ],
    TRANSLATOR_PRICE_PER_1M
  );

  return {
    text: result.content || reasoning,
    promptTokens: result.promptTokens,
    completionTokens: result.completionTokens,
    costUsd: result.costUsd,
  };
}

const SYSTEM_PROMPT = `Ты эксперт по документам РФ. По фото страницы или разворота паспорта гражданина РФ извлеки ВСЕ читаемые данные.

Правила:
- Работай с любой страницей: обложка, личные данные, регистрация, дети, ранее выданные паспорта и т.д.
- Не выдумывай: если поле не видно или нечитаемо — null.
- Даты в формате ДД.ММ.ГГГГ.
- Серия паспорта: 4 цифры, номер: 6 цифр (можно с пробелом в seriesNumber).
- rawVisibleText: дословно весь читаемый текст с изображения, построчно.
- pageDescription: кратко какая это страница.
- confidence: high | medium | low.
- Если выводишь рассуждения (thinking/reasoning), пиши их только на русском языке.

Ответь ТОЛЬКО валидным JSON без markdown, строго по схеме:
{
  "documentType": string | null,
  "pageDescription": string | null,
  "lastName": string | null,
  "firstName": string | null,
  "patronymic": string | null,
  "fullName": string | null,
  "series": string | null,
  "number": string | null,
  "seriesNumber": string | null,
  "birthDate": string | null,
  "birthPlace": string | null,
  "gender": string | null,
  "issueDate": string | null,
  "subdivisionCode": string | null,
  "issuedBy": string | null,
  "registrationAddress": string | null,
  "mrzLine1": string | null,
  "mrzLine2": string | null,
  "rawVisibleText": string | null,
  "confidence": "high" | "medium" | "low" | null,
  "notes": string | null
}`;

export interface PassUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costUsd: number;
}

export interface ModelPassResult {
  model: string;
  modelLabel: string;
  fields: PassportFields;
  reasoning: string | null;
  rawContent: string;
  usage: PassUsage;
  durationMs: number;
}

function parseJsonFromContent(content: string): PassportFields {
  let text = content.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) text = text.slice(start, end + 1);

  try {
    const parsed = JSON.parse(text) as Partial<PassportFields>;
    return { ...EMPTY_PASSPORT_FIELDS, ...parsed };
  } catch {
    return {
      ...EMPTY_PASSPORT_FIELDS,
      rawVisibleText: content,
      notes: "Не удалось распарсить JSON от модели",
      confidence: "low",
    };
  }
}

function extractReasoning(data: Record<string, unknown>): string | null {
  const choice = (data.choices as Array<Record<string, unknown>>)?.[0];
  if (!choice) return null;
  const message = choice.message as Record<string, unknown> | undefined;
  if (!message) return null;
  const reasoning =
    (message.reasoning as string) ||
    (message.reasoning_content as string) ||
    (choice.reasoning as string);
  return reasoning?.trim() || null;
}

export async function runVisionPass(
  modelId: ModelId,
  images: { mimeType: string; base64: string }[],
  passLabel: string
): Promise<ModelPassResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY не задан");

  const modelMeta = getModelById(modelId);
  const modelLabel = modelMeta?.label ?? modelId;

  const imageParts = images.map((img) => ({
    type: "image_url" as const,
    image_url: {
      url: `data:${img.mimeType};base64,${img.base64}`,
    },
  }));

  const userText =
    images.length > 1
      ? `На ${images.length} изображениях — страницы одного паспорта РФ. Извлеки данные с каждой; объедини в один JSON (для разных страниц заполни соответствующие поля).`
      : "Извлеки все данные с этой страницы паспорта РФ.";

  const started = Date.now();

  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: openRouterHeaders(apiKey),
    body: JSON.stringify({
      model: modelId,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: [{ type: "text", text: `${passLabel}: ${userText}` }, ...imageParts],
        },
      ],
      temperature: 0.1,
      max_tokens: 4096,
    }),
  });

  const durationMs = Date.now() - started;

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenRouter ${res.status}: ${errText.slice(0, 500)}`);
  }

  const data = (await res.json()) as Record<string, unknown>;
  const choice = (data.choices as Array<{ message?: { content?: string } }>)?.[0];
  const rawContent = choice?.message?.content ?? "";
  let reasoning = extractReasoning(data);

  const usageRaw = data.usage as
    | { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
    | undefined;
  let promptTokens = usageRaw?.prompt_tokens ?? 0;
  let completionTokens = usageRaw?.completion_tokens ?? 0;
  let extraCostUsd = 0;

  if (reasoning) {
    const localized = await localizeReasoning(apiKey, reasoning);
    reasoning = localized.text;
    promptTokens += localized.promptTokens;
    completionTokens += localized.completionTokens;
    extraCostUsd = localized.costUsd;
  }

  const totalTokens = promptTokens + completionTokens;
  const pricePer1M = modelMeta?.pricePer1M ?? 2;
  const costUsd =
    estimateCostUsd(
      usageRaw?.prompt_tokens ?? 0,
      usageRaw?.completion_tokens ?? 0,
      pricePer1M
    ) + extraCostUsd;

  return {
    model: modelId,
    modelLabel,
    fields: parseJsonFromContent(rawContent),
    reasoning,
    rawContent,
    usage: {
      promptTokens,
      completionTokens,
      totalTokens,
      costUsd,
    },
    durationMs,
  };
}
