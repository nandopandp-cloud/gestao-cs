"use client";

import { Camera, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Avatar } from "@/components/ui";

const SIZE = 256;

/** Recorta no centro, reduz para 256×256 e devolve um data URL leve (WebP, ou JPEG onde WebP não existe). */
async function resizeImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();
  let url = canvas.toDataURL("image/webp", 0.85);
  if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/jpeg", 0.85);
  return url;
}

export function AvatarPicker({
  name,
  value,
  onChange,
}: {
  name: string;
  /** URL atual (servidor) ou data URL recém-escolhido. */
  value: string | null;
  onChange: (dataUrl: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="group relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
        title="Escolher foto"
      >
        <Avatar name={name || "?"} src={value} size="xl" />
        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-brand-950/50 text-white opacity-0 transition group-hover:opacity-100">
          <Camera className="size-5" />
        </span>
      </button>
      <div className="min-w-0 text-sm">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => input.current?.click()} disabled={busy}>
            <Camera className="size-3.5" /> {busy ? "Processando…" : value ? "Trocar foto" : "Adicionar foto"}
          </button>
          {value && (
            <button type="button" className="btn btn-ghost btn-sm hover:text-rose-600" onClick={() => onChange(null)}>
              <Trash2 className="size-3.5" /> Remover
            </button>
          )}
        </div>
        <p className="mt-1.5 text-xs text-muted">JPG, PNG ou WebP. A imagem é recortada em formato quadrado.</p>
        {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setError(null);
          if (file.size > 15 * 1024 * 1024) return setError("Arquivo muito grande (máx. 15 MB).");
          setBusy(true);
          try {
            onChange(await resizeImage(file));
          } catch {
            setError("Não foi possível ler esta imagem. Use JPG ou PNG.");
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
