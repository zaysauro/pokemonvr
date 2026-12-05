// lib/share.ts — Pokémon AR + Instagram (@itsbaruhere)
// Só usa dados vindos do TCGdex (via /api/card e /api/pokemon-151).
// Nunca inventa HP, raridade ou tipo: se o campo não vier, ele é omitido.
// Este módulo não publica nada. Ele só monta texto e escolhe o Pokémon do dia.

export type ShareCard = {
  /** Nome do Pokémon, ex.: "Pikachu" — vem de TCGdex card.name */
  name: string;
  /** Número da Pokédex, ex.: 25 — vem de TCGdex card.localId / /api/pokemon-151 dexNumber */
  dexNumber: number;
  /** ID da carta no TCGdex, ex.: o card.id do set sv3pt5 — vem de /api/pokemon-151 cardId */
  cardId?: string;
  /** URL da imagem da carta, ex.: `${card.image}/high.webp` — vem de /api/pokemon-151 imageUrl */
  imageUrl?: string;
  /** URL do modelo GLB — vem de /api/pokemon-151 modelUrl */
  modelUrl?: string;
  /** HP da carta — vem de TCGdex card.hp (string no TCGdex) */
  hp?: string | number;
  /** Raridade — vem de TCGdex card.rarity */
  rarity?: string;
  /** Tipos — vem de TCGdex card.types (string[]) */
  types?: string[];
};

export type ShareSource = "scan" | "daily";

export const INSTAGRAM_ACCOUNT = "itsbaruhere" as const;

export const SHARE_HASHTAGS = ["#PokemonAR", "#PokemonTCG", "#WebAR"] as const;

export function buildHashtags(): string[] {
  return [...SHARE_HASHTAGS];
}

function formatTypes(types?: string[]): string | null {
  if (!types || types.length === 0) return null;
  return types.join(" / ");
}

/**
 * Monta a legenda do rascunho.
 * Template (conta @itsbaruhere):
 * "Ele saiu da carta! ✨ {nome} #{dex} apareceu em AR — HP {hp} · {raridade} · {tipos}.
 *  Experimento pessoal, não-comercial. Pokémon © Nintendo / Creatures Inc. / GAME FREAK inc.
 *  Não afiliado. Qual carta eu testo na próxima? #PokemonAR #PokemonTCG #WebAR"
 *
 * Campos ausentes são omitidos (nunca vira "undefined"): se não houver HP,
 * raridade ou tipos, a parte "— ..." some e a legenda continua válida.
 */
export function buildCaption(
  card: ShareCard,
  _source: ShareSource = "scan"
): string {
  const details: string[] = [];
  if (card.hp !== undefined && card.hp !== null && String(card.hp) !== "") {
    details.push(`HP ${card.hp}`);
  }
  if (card.rarity) details.push(String(card.rarity));
  const types = formatTypes(card.types);
  if (types) details.push(types);

  const detailSuffix = details.length > 0 ? ` — ${details.join(" · ")}` : "";

  return (
    `Ele saiu da carta! ✨ ${card.name} #${card.dexNumber} apareceu em AR${detailSuffix}. ` +
    `Experimento pessoal, não-comercial. ` +
    `Pokémon © Nintendo / Creatures Inc. / GAME FREAK inc. Não afiliado. ` +
    `Qual carta eu testo na próxima? ${buildHashtags().join(" ")}`
  );
}

export type DailyTarget = {
  dexNumber: number;
  name: string;
  cardId?: string;
  imageUrl?: string;
  modelUrl?: string;
};

/** Dia do ano (1–366) em UTC. Usado para o sorteio determinístico do Pokémon do dia. */
export function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const day = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  );
  return Math.floor((day - start) / 86_400_000);
}

/**
 * Escolhe o Pokémon do dia de forma determinística:
 * índice = diaDoAno % total. Mesma data => mesmo Pokémon.
 * Lança erro se a lista estiver vazia (nunca devolve um Pokémon inventado).
 */
export function pickDailyPokemon<T extends DailyTarget>(
  targets: T[],
  date: Date
): T {
  if (!targets || targets.length === 0) {
    throw new Error("pickDailyPokemon: lista de alvos vazia.");
  }
  const index = dayOfYear(date) % targets.length;
  return targets[index];
}
