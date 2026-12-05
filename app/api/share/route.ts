// app/api/share/route.ts — Pokémon AR + Instagram (@itsbaruhere)
// POST /api/share — SÓ prepara o rascunho. NUNCA publica no Instagram.
// Publicação só acontece depois, fora do app, pelo Muse via conector
// do Instagram, com texto + mídia + conta aprovados pelo Tofu.
//
// Entrada: { pokemon_id?: number, card_id?: string,
//            source?: "scan" | "daily", account?: "itsbaruhere" }
//   - card_id: id da carta no TCGdex (card.id do set sv3pt5), ex. o
//     `cardId` que /api/pokemon-151 devolve para cada alvo.
//   - pokemon_id: número da Pokédex (ex. 25 = Pikachu). Resolve via
//     /api/pokemon-151 (mesma rota que ARExperience.tsx já usa) e depois
//     /api/card?id=<cardId> para HP/raridade/tipos.
//   - account: neste MVP só "itsbaruhere" é aceito.
//
// Saída 200: { draft_id, status: "draft", caption, hashtags,
//              media: { format: "1080x1350", url }, account,
//              share_url: "/ar?card=<cardId>", persisted: boolean }
//   - persisted=false quando o Supabase não está configurado no servidor:
//     o rascunho é devolvido, mas NÃO é salvo. Não fingimos que salvou.
//   - share_url é só um link de volta para /ar. A página /ar hoje ignora
//     o parâmetro ?card= (ARExperience sempre carrega o catálogo 151) —
//     ver PATCHES.md, item "deep-link ?card=" (futuro, não bloqueia o MVP).
//
// Erros: 400 (sem pokemon_id nem card_id / conta não permitida),
//        404 (carta não encontrada), 502 (TCGdex indisponível), 503
//        (só quando a gravação foi exigida e o banco não está configurado —
//        neste MVP a gravação é best-effort, ver abaixo).

import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import {
  buildCaption,
  buildHashtags,
  type ShareCard,
} from "@/lib/share";
import { getServiceClient, isSupabaseConfigured } from "@/lib/supabase-server";

const ALLOWED_ACCOUNTS = ["itsbaruhere"] as const;

type Pokemon151Target = {
  targetIndex: number;
  dexNumber: number;
  name: string;
  cardId: string;
  imageUrl: string;
  modelUrl: string;
};

async function fetchJson(url: string) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const err: Error & { status?: number } = new Error(
      `Falha ao buscar ${url}: HTTP ${res.status}`
    );
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export async function POST(request: NextRequest) {
  let body: {
    pokemon_id?: unknown;
    card_id?: unknown;
    source?: unknown;
    account?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 });
  }

  const account = String(body.account ?? "itsbaruhere");
  if (!(ALLOWED_ACCOUNTS as readonly string[]).includes(account)) {
    return NextResponse.json(
      { error: `Conta não permitida neste MVP. Use: ${ALLOWED_ACCOUNTS.join(", ")}.` },
      { status: 400 }
    );
  }

  const source = body.source === "daily" ? "daily" : "scan";
  const pokemonId =
    typeof body.pokemon_id === "number" && Number.isInteger(body.pokemon_id)
      ? body.pokemon_id
      : null;
  const cardId =
    typeof body.card_id === "string" && body.card_id.trim() !== ""
      ? body.card_id.trim()
      : null;

  if (!pokemonId && !cardId) {
    return NextResponse.json(
      { error: "Informe pokemon_id (número da Pokédex) ou card_id (TCGdex)." },
      { status: 400 }
    );
  }

  const origin = request.nextUrl.origin;

  try {
    // 1. Resolve o alvo no catálogo 151 (mesma fonte do ARExperience).
    let target: Pokemon151Target | null = null;
    if (cardId) {
      const catalog = await fetchJson(`${origin}/api/pokemon-151`);
      target = (catalog.targets as Pokemon151Target[]).find(
        (t) => t.cardId === cardId
      ) ?? null;
    } else if (pokemonId) {
      const catalog = await fetchJson(`${origin}/api/pokemon-151`);
      target = (catalog.targets as Pokemon151Target[]).find(
        (t) => t.dexNumber === pokemonId
      ) ?? null;
    }
    if (!target) {
      return NextResponse.json(
        { error: "Carta não encontrada no catálogo Pokémon 151 (set sv3pt5)." },
        { status: 404 }
      );
    }

    // 2. Detalhes da carta (HP/raridade/tipos) — só dados do TCGdex.
    // /api/card já existe no repo e faz proxy de api.tcgdex.net/v2/en/cards/{id}.
    const details = await fetchJson(
      `${origin}/api/card?id=${encodeURIComponent(target.cardId)}`
    );

    const card: ShareCard = {
      name: String(details?.name ?? target.name),
      dexNumber: target.dexNumber,
      cardId: target.cardId,
      imageUrl: target.imageUrl,
      modelUrl: target.modelUrl,
      hp: details?.hp,
      rarity: details?.rarity,
      types: Array.isArray(details?.types) ? details.types : undefined,
    };

    const caption = buildCaption(card, source);
    const hashtags = buildHashtags();
    const draftId = randomUUID();

    // 3. Grava o rascunho em share_drafts (migration 002_share_drafts.sql).
    // Best-effort: sem Supabase configurado, devolve o rascunho com
    // persisted=false em vez de falhar o fluxo de preview no cliente.
    let persisted = false;
    if (isSupabaseConfigured()) {
      try {
        const supabase = getServiceClient();
        const { error } = await supabase.from("share_drafts").insert({
          id: draftId,
          card_id: card.cardId,
          pokemon_id: card.dexNumber,
          caption,
          account,
          status: "draft",
        });
        if (error) throw error;
        persisted = true;
      } catch (err) {
        // Não esconde o erro: o cliente vê persisted=false + warning.
        console.error("share_drafts insert", err);
      }
    }

    return NextResponse.json({
      draft_id: draftId,
      status: "draft",
      caption,
      hashtags,
      media: { format: "1080x1350", url: card.imageUrl },
      account,
      share_url: `/ar?card=${encodeURIComponent(target.cardId)}`,
      persisted,
      warning: persisted
        ? undefined
        : "Rascunho não salvo no banco: Supabase não configurado no servidor (ver .env.example).",
    });
  } catch (err) {
    const status =
      err instanceof Error && "status" in err
        ? Number((err as { status?: number }).status ?? 502)
        : 502;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao preparar o rascunho." },
      { status: status === 404 ? 404 : 502 }
    );
  }
}
