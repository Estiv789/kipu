begin;

create table public.kipu_spaces (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check (char_length(id) between 1 and 128),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  template_id text not null check (template_id in ('commerce','service','group')),
  initial_cents bigint not null check (initial_cents between 0 and 9007199254740991),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision bigint not null default 1,
  deleted_at timestamptz,
  primary key (owner_id, id)
);

create table public.kipu_movements (
  owner_id uuid not null default auth.uid(),
  id text not null check (char_length(id) between 1 and 128),
  space_id text not null,
  description text not null check (char_length(btrim(description)) between 1 and 1000),
  category text not null check (char_length(btrim(category)) between 1 and 200),
  amount_cents bigint not null check (amount_cents between 1 and 9007199254740991),
  type text not null check (type in ('income','expense')),
  status text not null check (status in ('paid','pending')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision bigint not null default 1,
  deleted_at timestamptz,
  primary key (owner_id, id),
  foreign key (owner_id, space_id) references public.kipu_spaces(owner_id,id) on delete cascade
);

create table public.kipu_share_links (
  token uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  space_id text not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  expires_at timestamptz,
  foreign key (owner_id, space_id) references public.kipu_spaces(owner_id,id) on delete cascade
);

create index kipu_spaces_sync_idx on public.kipu_spaces(owner_id, updated_at, id);
create index kipu_movements_sync_idx on public.kipu_movements(owner_id, updated_at, id);
create index kipu_movements_space_idx on public.kipu_movements(owner_id, space_id);
create index kipu_share_links_space_idx on public.kipu_share_links(owner_id, space_id);

create function public.kipu_stamp_record() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  if tg_op = 'INSERT' then
    new.revision := 1;
  else
    if new.owner_id is distinct from old.owner_id or new.id is distinct from old.id then
      raise exception 'No se puede modificar la identidad del registro';
    end if;
    new.revision := old.revision + 1;
  end if;
  return new;
end;
$$;

create trigger kipu_spaces_stamp before insert or update on public.kipu_spaces
for each row execute function public.kipu_stamp_record();
create trigger kipu_movements_stamp before insert or update on public.kipu_movements
for each row execute function public.kipu_stamp_record();

alter table public.kipu_spaces enable row level security;
alter table public.kipu_movements enable row level security;
alter table public.kipu_share_links enable row level security;

create policy kipu_spaces_owner on public.kipu_spaces
for all to authenticated using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);
create policy kipu_movements_owner on public.kipu_movements
for all to authenticated using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);
create policy kipu_share_links_owner on public.kipu_share_links
for all to authenticated using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

revoke all on public.kipu_spaces, public.kipu_movements, public.kipu_share_links from public, anon, authenticated;
grant select, insert, update on public.kipu_spaces, public.kipu_movements, public.kipu_share_links to authenticated;

create function public.kipu_get_shared_balance(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', s.name,
    'templateId', s.template_id,
    'initialCents', s.initial_cents,
    'movements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'description', m.description,
        'category', m.category,
        'amountCents', m.amount_cents,
        'type', m.type,
        'status', m.status,
        'createdAt', m.created_at
      ) order by m.created_at desc, m.id)
      from public.kipu_movements m
      where m.owner_id = s.owner_id and m.space_id = s.id and m.deleted_at is null
    ), '[]'::jsonb)
  )
  from public.kipu_share_links l
  join public.kipu_spaces s on s.owner_id = l.owner_id and s.id = l.space_id
  where l.token = p_token and l.revoked_at is null
    and (l.expires_at is null or l.expires_at > now()) and s.deleted_at is null;
$$;

revoke all on function public.kipu_get_shared_balance(uuid) from public, anon, authenticated;
grant execute on function public.kipu_get_shared_balance(uuid) to anon, authenticated;

commit;
