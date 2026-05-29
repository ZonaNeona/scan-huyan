"use client";

import { Copy, Check } from "lucide-react";
import { useState } from "react";
import {
  FIELD_LABELS,
  type PassportFields,
} from "@/lib/passport-schema";

interface ResultCardProps {
  fields: PassportFields;
}

const DISPLAY_ORDER: (keyof PassportFields)[] = [
  "pageDescription",
  "documentType",
  "fullName",
  "lastName",
  "firstName",
  "patronymic",
  "seriesNumber",
  "series",
  "number",
  "birthDate",
  "birthPlace",
  "gender",
  "issueDate",
  "subdivisionCode",
  "issuedBy",
  "registrationAddress",
  "mrzLine1",
  "mrzLine2",
  "confidence",
  "notes",
];

export function ResultCard({ fields }: ResultCardProps) {
  const [copied, setCopied] = useState(false);

  const filled = DISPLAY_ORDER.filter((k) => {
    const v = fields[k];
    return v != null && String(v).trim() !== "";
  });

  async function copyAll() {
    const lines = filled.map((k) => `${FIELD_LABELS[k]}: ${fields[k]}`);
    await navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">Распознанные поля</h3>
        <button
          type="button"
          onClick={() => void copyAll()}
          className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm transition hover:bg-[var(--surface-2)]"
        >
          {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          {copied ? "Скопировано" : "Копировать"}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {filled.map((key) => (
          <div
            key={key}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3"
          >
            <p className="text-xs font-medium text-[var(--muted)]">{FIELD_LABELS[key]}</p>
            <p className="mt-1 break-words text-sm leading-relaxed">{String(fields[key])}</p>
          </div>
        ))}
      </div>

      {fields.rawVisibleText && (
        <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
            Весь видимый текст на фото
          </p>
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[var(--text)]">
            {fields.rawVisibleText}
          </pre>
        </div>
      )}
    </div>
  );
}
