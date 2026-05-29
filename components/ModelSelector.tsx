"use client";

import { MODELS, type ModelId } from "@/lib/models";

interface ModelSelectorProps {
  value: ModelId;
  onChange: (id: ModelId) => void;
  disabled?: boolean;
}

export function ModelSelector({ value, onChange, disabled }: ModelSelectorProps) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {MODELS.map((m) => (
        <label
          key={m.id}
          className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition ${
            value === m.id
              ? "border-blue-500 bg-blue-500/10 ring-1 ring-blue-500/40"
              : "border-[var(--border)] bg-[var(--surface-2)] hover:border-blue-500/30"
          } ${disabled ? "pointer-events-none opacity-50" : ""}`}
        >
          <input
            type="radio"
            name="model"
            value={m.id}
            checked={value === m.id}
            onChange={() => onChange(m.id)}
            className="mt-1"
            disabled={disabled}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span>{m.badge}</span>
              <span className="font-medium">{m.label}</span>
              <span className="ml-auto text-xs text-[var(--muted)]">
                ~${m.pricePer1M}/1M tok
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">{m.description}</p>
          </div>
        </label>
      ))}
    </div>
  );
}
