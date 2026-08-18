create extension if not exists pgcrypto;

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null default 'fact',
  title text not null,
  content text not null,
  entities jsonb not null default '[]'::jsonb,
  location text,
  context text,
  purpose text,
  value numeric,
  event_date timestamptz,
  source text not null default 'text',
  source_media text,
  confidence text not null default 'high',
  status text not null default 'active',
  supersedes uuid references public.memories(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.memory_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  memory_id uuid not null references public.memories(id) on delete cascade,
  action text not null,
  previous_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.memory_entities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  memory_id uuid not null references public.memories(id) on delete cascade,
  entity_type text,
  entity_value text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.memory_relations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_memory_id uuid not null references public.memories(id) on delete cascade,
  target_memory_id uuid not null references public.memories(id) on delete cascade,
  relation_type text not null,
  weight numeric default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.memory_locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  memory_id uuid not null references public.memories(id) on delete cascade,
  path jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.memory_media (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  memory_id uuid not null references public.memories(id) on delete cascade,
  storage_path text not null,
  media_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  memory_id uuid references public.memories(id) on delete set null,
  title text not null,
  due_at timestamptz not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create index if not exists memories_user_updated_idx on public.memories(user_id, updated_at desc);
create index if not exists memories_entities_gin_idx on public.memories using gin(entities);

alter table public.memories enable row level security;
alter table public.memory_history enable row level security;
alter table public.memory_entities enable row level security;
alter table public.memory_relations enable row level security;
alter table public.memory_locations enable row level security;
alter table public.memory_media enable row level security;
alter table public.reminders enable row level security;

create policy "memories own rows" on public.memories for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "history own rows" on public.memory_history for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "entities own rows" on public.memory_entities for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "relations own rows" on public.memory_relations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "locations own rows" on public.memory_locations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "media own rows" on public.memory_media for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "reminders own rows" on public.reminders for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
