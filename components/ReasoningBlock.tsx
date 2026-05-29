"use client";

import { useState } from "react";
import { ChevronDown, Brain } from "lucide-react";

interface ReasoningBlockProps {
  passes: {
    modelLabel: string;
    reasoning: string | null;
    rawContent: string;
  }[];
}

export function ReasoningBlock({ passes }: ReasoningBlockProps) {
  const [open, setOpen] = useState(false);
  const hasReasoning = passes.some((p) => p.reasoning?.trim());
  const hasRaw = passes.some((p) => p.rawContent?.trim());

  if (!hasReasoning && !hasRaw) return null;

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-2 p-5 text-left"
      >
        <span className="flex items-center gap-2 font-semibold">
          <Brain className="h-5 w-5 text-violet-400" />
          Рассуждения и сырой ответ модели
        </span>
        <ChevronDown
          className={`h-5 w-5 text-[var(--muted)] transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="space-y-4 border-t border-[var(--border)] px-5 pb-5">
          {passes.map((p, i) => (
            <div key={i} className="space-y-2">
              <p className="text-sm font-medium text-[var(--muted)]">{p.modelLabel}</p>
              {p.reasoning && (
                <div className="rounded-xl bg-violet-500/10 p-4">
                  <p className="mb-1 text-xs uppercase text-violet-300/80">Рассуждение</p>
                  <pre className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {p.reasoning}
                  </pre>
                </div>
              )}
              <details className="rounded-xl bg-[var(--surface-2)] p-3">
                <summary className="cursor-pointer text-xs text-[var(--muted)]">
                  Сырой JSON / ответ
                </summary>
                <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-xs">
                  {p.rawContent}
                </pre>
              </details>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
