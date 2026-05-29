import { NextResponse } from "next/server";
import { MODELS, displayCostUsd, type ModelId } from "@/lib/models";
import { runVisionPass } from "@/lib/openrouter";
import {
  countMissingCritical,
  mergePassportFields,
  type PassportFields,
} from "@/lib/passport-schema";

export const maxDuration = 60;

interface OcrImageInput {
  mimeType: string;
  base64: string;
  name?: string;
}

interface OcrRequestBody {
  images: OcrImageInput[];
  model?: string;
  enableFallback?: boolean;
}

const VALID_MODEL_IDS = new Set(MODELS.map((m) => m.id));

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as OcrRequestBody;

    if (!body.images?.length) {
      return NextResponse.json({ error: "Загрузите хотя бы одно фото" }, { status: 400 });
    }

    if (body.images.length > 10) {
      return NextResponse.json({ error: "Максимум 10 изображений за раз" }, { status: 400 });
    }

    const modelId = (body.model ?? MODELS[0].id) as ModelId;
    if (!VALID_MODEL_IDS.has(modelId)) {
      return NextResponse.json({ error: "Неизвестная модель" }, { status: 400 });
    }

    const images = body.images.map((img) => ({
      mimeType: img.mimeType || "image/jpeg",
      base64: img.base64.replace(/^data:image\/\w+;base64,/, ""),
    }));

    const passes: Awaited<ReturnType<typeof runVisionPass>>[] = [];

    const pass1 = await runVisionPass(modelId, images, "Проход 1");
    passes.push(pass1);

    let merged: PassportFields = pass1.fields;
    const enableFallback = body.enableFallback !== false;
    const fallbackModel = (process.env.FALLBACK_MODEL ||
      "openai/gpt-4.1") as ModelId;
    const missing = countMissingCritical(merged);

    if (enableFallback && missing > 0 && fallbackModel !== modelId) {
      const pass2 = await runVisionPass(
        fallbackModel,
        images,
        `Проход 2 (дозаполнение, не хватало ${missing} ключевых полей)`
      );
      passes.push(pass2);
      merged = mergePassportFields(merged, pass2.fields);
    }

    const totalCostUsd = passes.reduce((s, p) => s + p.usage.costUsd, 0);
    const totalTokens = passes.reduce((s, p) => s + p.usage.totalTokens, 0);

    const displayPasses = passes.map((p) => ({
      ...p,
      usage: {
        ...p.usage,
        costUsd: displayCostUsd(p.usage.costUsd),
      },
    }));

    return NextResponse.json({
      fields: merged,
      passes: displayPasses,
      summary: {
        totalTokens,
        totalCostUsd: displayCostUsd(totalCostUsd),
        passCount: passes.length,
        missingCriticalAfter: countMissingCritical(merged),
      },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Ошибка распознавания";
    console.error("[ocr]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
