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

const SYSTEM_PROMPT = `Ты эксперт по документам РФ. По фото страницы или разворота паспорта гражданина РФ извлеки ВСЕ читаемые данные.

Правила:
- Работай с любой страницей: обложка, личные данные, регистрация, дети, ранее выданные паспорта и т.д.
- Не выдумывай: если поле не видно или нечитаемо — null.
- Даты в формате ДД.ММ.ГГГГ.
- Серия паспорта: 4 цифры, номер: 6 цифр (можно с пробелом в seriesNumber).
- rawVisibleText: дословно весь читаемый текст с изображения, построчно.
- pageDescription: кратко какая это страница.
- confidence: high | medium | low.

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
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000",
      "X-Title": "Passport OCR RU",
    },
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
  const reasoning = extractReasoning(data);

  const usageRaw = data.usage as
    | { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
    | undefined;
  const promptTokens = usageRaw?.prompt_tokens ?? 0;
  const completionTokens = usageRaw?.completion_tokens ?? 0;
  const totalTokens = usageRaw?.total_tokens ?? promptTokens + completionTokens;
  const pricePer1M = modelMeta?.pricePer1M ?? 2;
  const costUsd = estimateCostUsd(promptTokens, completionTokens, pricePer1M);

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
