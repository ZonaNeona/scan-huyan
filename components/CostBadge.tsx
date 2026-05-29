"use client";

import { Coins, Cpu, Timer } from "lucide-react";

export interface PassStats {
  model: string;
  modelLabel: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    costUsd: number;
  };
  durationMs: number;
}

interface CostBadgeProps {
  passes: PassStats[];
  totalCostUsd: number;
  totalTokens: number;
}

function formatUsd(n: number) {
  if (n < 0.0001) return "< $0.0001";
  if (n < 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(3)}`;
}

export function CostBadge({ passes, totalCostUsd, totalTokens }: CostBadgeProps) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
        <Coins className="h-4 w-4" />
        Статистика цикла
      </h3>

      <div className="mb-4 flex flex-wrap gap-4">
        <div className="rounded-xl bg-[var(--surface-2)] px-4 py-3">
          <p className="text-xs text-[var(--muted)]">Итого токенов</p>
          <p className="text-xl font-semibold tabular-nums">{totalTokens.toLocaleString("ru")}</p>
        </div>
        <div className="rounded-xl bg-[var(--surface-2)] px-4 py-3">
          <p className="text-xs text-[var(--muted)]">Итого ~$</p>
          <p className="text-xl font-semibold tabular-nums text-emerald-400">
            {formatUsd(totalCostUsd)}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {passes.map((p, i) => (
          <div
            key={`${p.model}-${i}`}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-sm"
          >
            <span className="font-medium">
              Проход {i + 1}: {p.modelLabel}
            </span>
            <span className="flex items-center gap-1 text-[var(--muted)]">
              <Cpu className="h-3.5 w-3.5" />
              {p.usage.promptTokens}+{p.usage.completionTokens} tok
            </span>
            <span className="text-emerald-400/90">{formatUsd(p.usage.costUsd)}</span>
            <span className="flex items-center gap-1 text-[var(--muted)]">
              <Timer className="h-3.5 w-3.5" />
              {(p.durationMs / 1000).toFixed(1)} с
            </span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-[var(--muted)]">
        Стоимость оценочная по таблице $/1M tok. Точная — в кабинете OpenRouter.
      </p>
    </div>
  );
}
