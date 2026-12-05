"use client";

// components/ShareSheet.tsx — Pokémon AR + Instagram (@itsbaruhere)
// Preview 1080x1350, baixar imagem, navigator.share com fallback,
// e "Preparar post (rascunho)" — que chama POST /api/share.
// NÃO publica no Instagram. Publicação só acontece depois, fora do app,
// pelo Muse via conector do Instagram, com texto + mídia + conta aprovados.
//
// Uso (ver PATCHES.md): renderizar dentro de components/ARExperience.tsx
// quando houver uma carta ativa (activeEntry != null).
//
// Props: `entry` usa o mesmo TargetEntry que já existe em ARExperience.tsx:
//   { targetIndex, dexNumber, name, cardId, imageUrl, modelUrl }
// `cardDetails` é o JSON que já vem de GET /api/card?id=... em ARExperience.tsx
//   (campos usados: hp, rarity, types). Tudo pode ser undefined — nada é inventado.

import { useEffect, useRef, useState } from "react";

export type ShareEntry = {
  targetIndex: number;
  dexNumber: number;
  name: string;
  cardId: string;
  imageUrl: string;
  modelUrl: string;
};

export type ShareCardDetails = {
  hp?: string | number;
  rarity?: string;
  types?: string[];
};

type ShareSheetProps = {
  entry: ShareEntry;
  cardDetails?: ShareCardDetails | null;
  /** Legenda pré-preenchida vinda de POST /api/share (ou montada no cliente). */
  caption: string;
  onClose?: () => void;
};

const W = 1080;
const H = 1350;

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export default function ShareSheet({
  entry,
  cardDetails,
  caption,
  onClose,
}: ShareSheetProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("");
  const [draftId, setDraftId] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

  // Desenha o card 1080x1350 em canvas 2D.
  // Honesto por design: é a imagem da carta (TCGdex) + dados da carta,
  // não uma foto da cena WebGL — o renderer do A-Frame não usa
  // preserveDrawingBuffer, e capturar a cena 3D é um spike v1.1 (ver TESTES.md).
  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      if (cancelled) return;
      // Fundo
      ctx.fillStyle = "#111827";
      ctx.fillRect(0, 0, W, H);

      // Imagem da carta, centralizada, mantendo proporção
      const maxW = 880;
      const maxH = 880;
      const scale = Math.min(maxW / img.width, maxH / img.height, 1);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (W - dw) / 2, 70, dw, dh);

      // Faixa inferior com os dados
      ctx.fillStyle = "#F4ECE1";
      ctx.fillRect(0, 1010, W, 340);
      ctx.fillStyle = "#111827";
      ctx.font = "bold 64px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`${entry.name} #${entry.dexNumber}`, 60, 1100);

      const details: string[] = [];
      if (cardDetails?.hp) details.push(`HP ${cardDetails.hp}`);
      if (cardDetails?.rarity) details.push(String(cardDetails.rarity));
      if (cardDetails?.types?.length)
        details.push(cardDetails.types.join(" / "));
      ctx.font = "36px system-ui, sans-serif";
      ctx.fillStyle = "#374151";
      const detailText =
        details.join(" · ") || "Visto em AR — Pokémon Card AR";
      ctx.fillText(detailText, 60, 1160);

      ctx.font = "30px system-ui, sans-serif";
      ctx.fillStyle = "#6B7280";
      const lines = wrapText(
        ctx,
        "Experimento pessoal, não-comercial. Pokémon © Nintendo / Creatures Inc. / GAME FREAK inc.",
        W - 120
      );
      lines.forEach((line, i) => ctx.fillText(line, 60, 1230 + i * 40));

      canvas.toBlob((blob) => {
        if (cancelled || !blob) return;
        setImageUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
      }, "image/png");
    };

    img.onerror = () => {
      if (!cancelled) setStatus("Não consegui carregar a imagem da carta.");
    };

    img.src = entry.imageUrl;
    return () => {
      cancelled = true;
    };
  }, [entry, cardDetails]);

  async function downloadImage() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    if (!blob) {
      setStatus("Não consegui gerar a imagem.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pokemon-ar-${entry.dexNumber}-${entry.name.toLowerCase()}.png`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus("Imagem baixada.");
  }

  async function shareNative() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    if (!blob) {
      setStatus("Não consegui gerar a imagem.");
      return;
    }
    const file = new File(
      [blob],
      `pokemon-ar-${entry.dexNumber}.png`,
      { type: "image/png" }
    );
    // navigator.share com arquivo: só em mobile/HTTPS. Sem suporte, cai no download.
    if (
      typeof navigator.share === "function" &&
      (!("canShare" in navigator) ||
        navigator.canShare({ files: [file] }))
    ) {
      try {
        await navigator.share({
          files: [file],
          title: `${entry.name} #${entry.dexNumber} em AR`,
          text: caption,
        });
        setStatus("Folha de compartilhamento aberta.");
        return;
      } catch (err) {
        // Usuário cancelou: não é erro. Outros erros caem no download.
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      }
    }
    setStatus("Compartilhamento nativo indisponível — baixando a imagem.");
    await downloadImage();
  }

  async function prepareDraft() {
    setPreparing(true);
    setStatus("");
    setDraftId(null);
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pokemon_id: entry.dexNumber,
          card_id: entry.cardId,
          source: "scan",
          account: "itsbaruhere",
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error ?? "Falha ao preparar o rascunho.");
      }
      setDraftId(String(body.draft_id));
      setStatus(
        body.persisted === false
          ? "Rascunho preparado (não salvo no banco — Supabase não configurado)."
          : "Rascunho preparado. Nada foi publicado."
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Falha ao preparar o rascunho.");
    } finally {
      setPreparing(false);
    }
  }

  return (
    <div className="share-sheet" role="dialog" aria-label="Compartilhar no Instagram">
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        style={{ width: "100%", maxWidth: 360, height: "auto", borderRadius: 12 }}
      />
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt={`${entry.name} em AR`} style={{ display: "none" }} />
      ) : null}

      <p className="share-caption">{caption}</p>

      <div className="share-actions">
        <button className="ar-button" onClick={downloadImage}>
          Baixar imagem
        </button>
        <button className="secondary" onClick={shareNative}>
          Compartilhar…
        </button>
        <button
          className="secondary"
          onClick={prepareDraft}
          disabled={preparing}
        >
          {preparing ? "Preparando…" : "Preparar post (rascunho)"}
        </button>
        {onClose ? (
          <button className="secondary" onClick={onClose}>
            Fechar
          </button>
        ) : null}
      </div>

      {draftId ? <p>Rascunho: {draftId} — status: draft. Nada foi publicado.</p> : null}
      {status ? <p>{status}</p> : null}
    </div>
  );
}
