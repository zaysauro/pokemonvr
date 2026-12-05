// lib/supabase-server.ts — Pokémon AR + Instagram
// Cliente Supabase SOMENTE para o servidor (Route Handlers / Server Components).
// Usa SUPABASE_SECRET_KEY — nunca importe este arquivo em componente "use client".
// Se as variáveis não estiverem configuradas, getServiceClient() lança erro
// e as rotas respondem 503 em vez de fingir que gravaram alguma coisa.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SECRET_KEY
  );
}

export function getServiceClient(): SupabaseClient {
  if (cached) return cached;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "Supabase não configurado no servidor: faltam NEXT_PUBLIC_SUPABASE_URL e/ou SUPABASE_SECRET_KEY."
    );
  }

  cached = createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return cached;
}
