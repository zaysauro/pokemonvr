// app/api/pokemon-do-dia/route.ts — Pokémon AR + Instagram
// GET /api/pokemon-do-dia?date=YYYY-MM-DD
// Devolve o Pokémon do dia, determinístico: mesma data => mesmo Pokémon.
// Fonte 1 (se Supabase configurado e ar_cards populada):
//   SELECT * FROM ar_cards WHERE enabled=true ORDER BY pokemon_id
//   e pickDailyPokemon() sobre essa lista.
// Fonte 2 (fallback — estado atual do repo, a migration 001 só cria a
//   tabela, não popula): GET /api/pokemon-151 (TCGdex set sv3pt5,
//   151 cartas) + pickDailyPokemon(). É o mesmo catálogo que
//   ARExperience.tsx já usa.
//
// Saída: { date, pokemon_id, card_id, name, imageUrl, modelUrl,
//          caption, hashtags, source: "ar_cards" | "pokemon-151" }
//   - caption é montada com buildCaption() e, quando possível, com
//     HP/raridade/tipos de /api/card. Se /api/card falhar, a legenda
//     sai só com nome/#dex (nunca com dado inventado).
//   - date inválida => 400. Sem ?date, usa hoje em UTC.

import { NextRequest, NextResponse } from "next/server";
import {
  buildCaption,
  buildHashtags,
  pickDailyPokemon,
  type DailyTarget,
  type ShareCard,
} from "@/lib/share";
import { getServiceClient, isSupabaseConfigured } from "@/lib/supabase-server";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseDate(value: string | null): Date | null {
  if (!value) return new Date();
  if (!DATE_RE.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function GET(request: NextRequest) {
  const date = parseDate(request.nextUrl.searchParams.get("date"));
  if (!date) {
    return NextResponse.json(
      { error: "Parâmetro date inválido. Use YYYY-MM-DD." },
      { status: 400 }
    );
  }
  const isoDate = toIsoDate(date);
  const origin = request.nextUrl.origin;

  try {
    let targets: DailyTarget[] = [];
    let source: "ar_cards" | "pokemon-151" = "pokemon-151";

    // Fonte 1: ar_cards, se houver Supabase e linhas habilitadas.
    if (isSupabaseConfigured()) {
      try {
        const supabase = getServiceClient();
        const { data, error } = await supabase
          .from("ar_cards")
          .select("card_key, pokemon_id, pokemon_name, model_url")
          .eq("enabled", true)
          .order("pokemon_id", { ascending: true });
        if (!error && data && data.length > 0) {
          targets = data
            .filter((row: any) => typeof row.pokemon_id === "number")
            .map((row: any) => ({
              dexNumber: row.pokemon_id as number,
              name: String(row.pokemon_name ?? ""),
              cardId: String(row.card_key ?? ""),
              modelUrl: row.model_url ?? undefined,
            }));
          source = "ar_cards";
        }
      } catch (err) {
        // Fallback silencioso para pokemon-151; o erro vai no log, não na resposta.
        console.error("pokemon-do-dia ar_cards", err);
      }
    }

    // Fonte 2: catálogo 151 do TCGdex (fallback e estado atual).
    if (targets.length === 0) {
      const catalogRes = await fetch(`${origin}/api/pokemon-151`, {
        cache: "no-store",
      });
      if (!catalogRes.ok) {
        return NextResponse.json(
          { error: "Não consegui carregar o catálogo Pokémon 151." },
          { status: 502 }
        );
      }
      const catalog = await catalogRes.json();
      targets = (catalog.targets ?? []) as DailyTarget[];
      source = "pokemon-151";
    }

    const picked = pickDailyPokemon(targets, date);

    // Detalhes para a legenda (best-effort, nunca inventado).
    const card: ShareCard = {
      name: picked.name,
      dexNumber: picked.dexNumber,
      cardId: picked.cardId,
      imageUrl: picked.imageUrl,
      modelUrl: picked.modelUrl,
    };
    if (picked.cardId) {
      try {
        const detailsRes = await fetch(
          `${origin}/api/card?id=${encodeURIComponent(picked.cardId)}`,
          { cache: "no-store" }
        );
        if (detailsRes.ok) {
          const details = await detailsRes.json();
          card.hp = details?.hp;
          card.rarity = details?.rarity;
          card.types = Array.isArray(details?.types) ? details.types : undefined;
        }
      } catch {
        // Legenda sai sem HP/raridade/tipos. Não bloqueia o Pokémon do dia.
      }
    }

    return NextResponse.json({
      date: isoDate,
      pokemon_id: picked.dexNumber,
      card_id: picked.cardId ?? null,
      name: picked.name,
      imageUrl: picked.imageUrl ?? null,
      modelUrl: picked.modelUrl ?? null,
      caption: buildCaption(card, "daily"),
      hashtags: buildHashtags(),
      source,
    });
  } catch (err) {
    console.error("pokemon-do-dia", err);
    return NextResponse.json(
      { error: "Falha ao calcular o Pokémon do dia." },
      { status: 500 }
    );
  }
}
