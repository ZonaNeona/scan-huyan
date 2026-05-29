"use client";

import { useState } from "react";
import { LogOut, Scan, Loader2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DropZone, type UploadedImage } from "@/components/DropZone";
import { ModelSelector } from "@/components/ModelSelector";
import { ResultCard } from "@/components/ResultCard";
import { CostBadge } from "@/components/CostBadge";
import { ReasoningBlock } from "@/components/ReasoningBlock";
import { MODELS, type ModelId } from "@/lib/models";
import type { PassportFields } from "@/lib/passport-schema";
import type { ModelPassResult } from "@/lib/openrouter";

interface OcrResponse {
  fields: PassportFields;
  passes: ModelPassResult[];
  summary: {
    totalTokens: number;
    totalCostUsd: number;
    passCount: number;
    missingCriticalAfter: number;
  };
}

export default function HomePage() {
  const router = useRouter();
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [model, setModel] = useState<ModelId>(MODELS[0].id);
  const [enableFallback, setEnableFallback] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<OcrResponse | null>(null);

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  async function handleRecognize() {
    if (!images.length) {
      toast.error("Загрузите хотя бы одно фото");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          enableFallback,
          images: images.map((img) => ({
            mimeType: img.mimeType,
            base64: img.base64,
            name: img.file.name,
          })),
        }),
      });
      const data = (await res.json()) as OcrResponse & { error?: string };
      if (!res.ok) {
        toast.error(data.error || "Ошибка распознавания");
        return;
      }
      setResult(data);
      if (data.summary.missingCriticalAfter > 0) {
        toast.warning(
          `Не все ключевые поля заполнены (${data.summary.missingCriticalAfter}). Проверьте качество фото.`
        );
      } else {
        toast.success("Готово");
      }
    } catch {
      toast.error("Ошибка сети");
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    images.forEach((img) => URL.revokeObjectURL(img.preview));
    setImages([]);
    setResult(null);
  }

  return (
    <div className="mx-auto min-h-dvh max-w-4xl px-4 py-6 pb-16">
      <header className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
            <Scan className="h-8 w-8 text-blue-400" />
            Паспорт OCR
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Распознавание любых страниц паспорта РФ · OpenRouter · без БД
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-2 text-sm text-[var(--muted)] transition hover:bg-[var(--surface)] hover:text-[var(--text)]"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Выйти</span>
        </button>
      </header>

      {!result ? (
        <section className="space-y-6">
          <div>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
              1. Фото страниц
            </h2>
            <DropZone images={images} onChange={setImages} disabled={loading} />
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
              2. Модель
            </h2>
            <ModelSelector value={model} onChange={setModel} disabled={loading} />
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-[var(--muted)]">
              <input
                type="checkbox"
                checked={enableFallback}
                onChange={(e) => setEnableFallback(e.target.checked)}
                disabled={loading}
                className="rounded"
              />
              Второй проход GPT-4.1, если не хватает ключевых полей
            </label>
          </div>

          <button
            type="button"
            onClick={() => void handleRecognize()}
            disabled={loading || !images.length}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-4 text-lg font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Распознаём… (до 60 с)
              </>
            ) : (
              <>
                <Scan className="h-5 w-5" />
                Распознать
              </>
            )}
          </button>
        </section>
      ) : (
        <section className="space-y-6">
          <ResultCard fields={result.fields} />
          <CostBadge
            passes={result.passes}
            totalCostUsd={result.summary.totalCostUsd}
            totalTokens={result.summary.totalTokens}
          />
          <ReasoningBlock passes={result.passes} />
          <button
            type="button"
            onClick={handleReset}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] py-3 font-medium transition hover:bg-[var(--surface-2)]"
          >
            <RefreshCw className="h-4 w-4" />
            Распознать ещё
          </button>
        </section>
      )}
    </div>
  );
}
