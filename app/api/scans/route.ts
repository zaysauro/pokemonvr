// app/api/scans/route.ts — Pokémon AR + Instagram
// POST /api/scans — registra um scan em ar_scans VIA SERVICE-ROLE.
// Por que no servidor: a migration 001_initial.sql ativa RLS em ar_scans
// e NÃO cria nenhuma policy de escrita pública — o cliente público é
// bloqueado por design. Só o service-role (SUPABASE_SECRET_KEY) escreve.
//
// Entrada: { card_id?: string, pokemon_id?: number,
//            device_class?: string, browser?: string }
//   - card_id: id da carta no TCGdex (card.id do set sv3pt5). É o que
//     ARExperience.tsx já tem em `entry.cardId` no targetFound.
//   - pokemon_id: número da Pokédex (ex. 25). Pelo menos um dos dois é obrigatório.
//   - device_class / browser: strings livres, opcionais, no máximo 120 caracteres.
//
// Mapeamento card_id -> ar_cards.id: ar_scans.card_id é UUID com FK para
// ar_cards(id), então o id do TCGdex NÃO pode ir direto. A rota procura
// ar_cards.card_key = <card_id do TCGdex>; se existir, usa o uuid dela;
// se não existir, grava card_id = null e guarda pokemon_id. Sem isso,
// o insert falharia por violação de FK.
//
// Erros: 400 (sem identificador / campo inválido), 503 (Supabase não
//        configurado no servidor), 500 (falha no insert).

import { NextRequest, NextResponse } from "next/server";
import { getServiceClient, isSupabaseConfigured } from "@/lib/supabase-server";

function cleanString(value: unknown, max = 120): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

export async function POST(request: NextRequest) {
  let body: {
    card_id?: unknown;
    pokemon_id?: unknown;
    device_class?: unknown;
    browser?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 });
  }

  const tcgCardId = cleanString(body.card_id, 64);
  const pokemonId =
    typeof body.pokemon_id === "number" && Number.isInteger(body.pokemon_id)
      ? body.pokemon_id
      : null;

  if (!tcgCardId && !pokemonId) {
    return NextResponse.json(
      { error: "Informe card_id (TCGdex) ou pokemon_id (número da Pokédex)." },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Supabase não configurado no servidor: faltam NEXT_PUBLIC_SUPABASE_URL e/ou SUPABASE_SECRET_KEY. Scan não gravado.",
      },
      { status: 503 }
    );
  }

  try {
    const supabase = getServiceClient();

    // Resolve o uuid de ar_cards, se a carta já estiver catalogada.
    let arCardId: string | null = null;
    if (tcgCardId) {
      const { data, error } = await supabase
        .from("ar_cards")
        .select("id")
        .eq("card_key", tcgCardId)
        .maybeSingle();
      if (error) throw error;
      arCardId = data?.id ?? null;
    }

    const { data, error } = await supabase
      .from("ar_scans")
      .insert({
        card_id: arCardId,
        pokemon_id: pokemonId,
        device_class: cleanString(body.device_class),
        browser: cleanString(body.browser),
      })
      .select("id, found_at")
      .single();
    if (error) throw error;

    return NextResponse.json({
      ok: true,
      scan_id: data.id,
      found_at: data.found_at,
      ar_card_id: arCardId,
    });
  } catch (err) {
    console.error("ar_scans insert", err);
    return NextResponse.json(
      { error: "Falha ao registrar o scan." },
      { status: 500 }
    );
  }
}
