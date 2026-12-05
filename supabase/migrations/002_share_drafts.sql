-- supabase/migrations/002_share_drafts.sql
-- Pokémon Card AR + Instagram (@itsbaruhere)
-- Rascunhos de post preparados por POST /api/share. NUNCA publicados
-- automaticamente: status começa sempre em 'draft' e só muda por
-- aprovação humana (fora do app, via conector do Instagram).
--
-- RLS: habilitado e SEM policy pública. Só o service-role
-- (SUPABASE_SECRET_KEY, usado em lib/supabase-server.ts) escreve/lê.
-- O cliente público não tem acesso a esta tabela.
--
-- Nota sobre ar_scans (migration 001_initial.sql): ela já ativa RLS
-- sem policy de escrita pública, por design. Nenhuma policy nova é
-- criada aqui para ar_scans — o insert continua sendo feito só via
-- service-role em app/api/scans/route.ts. Não criar policy pública
-- de escrita em ar_scans.

create table if not exists public.share_drafts (
  id uuid primary key default gen_random_uuid(),
  card_id text,
  pokemon_id integer,
  caption text not null,
  account text not null default 'itsbaruhere',
  status text not null default 'draft'
    check (status in ('draft', 'approved', 'published')),
  created_at timestamptz not null default now()
);

alter table public.share_drafts enable row level security;

create index if not exists share_drafts_status_created_idx
  on public.share_drafts (status, created_at desc);

create index if not exists share_drafts_pokemon_idx
  on public.share_drafts (pokemon_id, created_at desc);
