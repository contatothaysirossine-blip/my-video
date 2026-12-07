-- Mapa de Presença Digital — estrutura do banco (cole no SQL Editor do Supabase e clique em Run)
-- Cada cliente só enxerga e edita os próprios dados (Row Level Security).

create table if not exists public.items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  collection  text not null,          -- profile | pillars | posts | reminders | scripts | copies | ideas
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists items_user_collection_idx on public.items (user_id, collection);

alter table public.items enable row level security;

drop policy if exists "cada cliente vê só o que é dela" on public.items;
create policy "cada cliente vê só o que é dela"
  on public.items for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
