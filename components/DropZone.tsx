"use client";

import { useCallback, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";

export interface UploadedImage {
  id: string;
  file: File;
  preview: string;
  base64: string;
  mimeType: string;
}

interface DropZoneProps {
  images: UploadedImage[];
  onChange: (images: UploadedImage[]) => void;
  disabled?: boolean;
}

async function fileToBase64(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function DropZone({ images, onChange, disabled }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
      if (!list.length) return;

      const next = [...images];
      for (const file of list) {
        if (next.length >= 10) break;
        const base64 = await fileToBase64(file);
        next.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          file,
          preview: URL.createObjectURL(file),
          base64,
          mimeType: file.type || "image/jpeg",
        });
      }
      onChange(next);
    },
    [images, onChange]
  );

  function remove(id: string) {
    const img = images.find((i) => i.id === id);
    if (img) URL.revokeObjectURL(img.preview);
    onChange(images.filter((i) => i.id !== id));
  }

  return (
    <div className="space-y-4">
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
        onClick={() => !disabled && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (!disabled) void addFiles(e.dataTransfer.files);
        }}
        className={`flex min-h-[200px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-8 transition ${
          dragOver
            ? "border-blue-400 bg-blue-500/10"
            : "border-[var(--border)] bg-[var(--surface-2)]/50 hover:border-blue-500/50"
        } ${disabled ? "pointer-events-none opacity-50" : ""}`}
      >
        <ImagePlus className="h-10 w-10 text-[var(--muted)]" />
        <div className="text-center">
          <p className="font-medium">Перетащите фото сюда</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            или нажмите — JPG, PNG, WEBP. До 10 страниц за раз
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          disabled={disabled}
          onChange={(e) => {
            if (e.target.files) void addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {images.map((img) => (
            <div
              key={img.id}
              className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.preview}
                alt={img.file.name}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  remove(img.id);
                }}
                className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100"
                aria-label="Удалить"
              >
                <X className="h-4 w-4" />
              </button>
              <span className="absolute bottom-0 left-0 right-0 truncate bg-black/50 px-2 py-1 text-xs">
                {img.file.name}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
