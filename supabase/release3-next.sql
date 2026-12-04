begin;

alter table public.kipu_spaces add column if not exists planned_cents bigint not null default 0 check (planned_cents between 0 and 9007199254740991);
alter table public.kipu_movements add column if not exists settled_at timestamptz;
alter table public.kipu_share_links add column if not exists expenses_only boolean not null default false;

alter table public.kipu_share_links add column if not exists hide_amounts boolean not null default false;
alter table public.kipu_share_links add column if not exists visible_categories text[];

create or replace function public.kipu_guard_shared_privacy() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.hide_amounts is not distinct from old.hide_amounts and
       new.visible_categories is not distinct from old.visible_categories and new.expenses_only is not distinct from old.expenses_only then
      return new;
    end if;
  end if;
  if (new.hide_amounts or new.visible_categories is not null or new.expenses_only) and not exists (
    select 1 from public.kipu_subscriptions s where s.owner_id = new.owner_id
      and s.plan = 'pro' and s.status = 'active' and s.expires_at > now()
  ) then
    raise exception 'Se necesita un Plan Pro vigente para personalizar enlaces';
  end if;
  return new;
end;
$$;
revoke all on function public.kipu_guard_shared_privacy() from public, anon, authenticated;
drop trigger if exists kipu_shared_privacy_guard on public.kipu_share_links;
create trigger kipu_shared_privacy_guard before insert or update on public.kipu_share_links
for each row execute function public.kipu_guard_shared_privacy();

create table if not exists public.kipu_shared_receipts (
  token uuid not null references public.kipu_share_links(token) on delete cascade,
  movement_id text not null,
  image_data text not null check (length(image_data) <= 450000 and image_data ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
  primary key (token, movement_id)
);
alter table public.kipu_shared_receipts enable row level security;
revoke all on public.kipu_shared_receipts from public, anon, authenticated;

create or replace function public.kipu_create_receipt_link(p_space_id text, p_categories text[], p_receipts jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  new_token uuid;
  receipt jsonb;
  mid text;
  img text;
begin
  if uid is null or not exists (select 1 from public.kipu_subscriptions s where s.owner_id=uid and s.plan='pro' and s.status='active' and s.expires_at>now()) then
    raise exception 'Se necesita un Plan Pro vigente';
  end if;
  if not exists (select 1 from public.kipu_spaces s where s.owner_id=uid and s.id=p_space_id and s.deleted_at is null) then
    raise exception 'Espacio no disponible';
  end if;
  if p_receipts is null or jsonb_typeof(p_receipts) <> 'array' then raise exception 'Comprobantes inválidos'; end if;
  if jsonb_array_length(p_receipts) not between 1 and 5 then raise exception 'Selecciona de 1 a 5 comprobantes'; end if;
  insert into public.kipu_share_links(owner_id,space_id,expenses_only,hide_amounts,visible_categories)
    values(uid,p_space_id,true,false,p_categories) returning token into new_token;
  for receipt in select value from jsonb_array_elements(p_receipts) loop
    mid := receipt->>'id'; img := receipt->>'image';
    if not exists (select 1 from public.kipu_movements m where m.owner_id=uid and m.space_id=p_space_id and m.id=mid and m.deleted_at is null and m.type='expense' and (p_categories is null or m.category=any(p_categories))) then
      raise exception 'Solo se permiten comprobantes de gastos del espacio compartido';
    end if;
    insert into public.kipu_shared_receipts(token,movement_id,image_data) values(new_token,mid,img);
  end loop;
  return new_token;
end;
$$;
revoke all on function public.kipu_create_receipt_link(text,text[],jsonb) from public, anon, authenticated;
grant execute on function public.kipu_create_receipt_link(text,text[],jsonb) to authenticated;

create or replace function public.kipu_cleanup_revoked_receipts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.revoked_at is not null then delete from public.kipu_shared_receipts where token=new.token; end if;
  return new;
end;
$$;
revoke all on function public.kipu_cleanup_revoked_receipts() from public, anon, authenticated;
drop trigger if exists kipu_cleanup_shared_receipts on public.kipu_share_links;
create trigger kipu_cleanup_shared_receipts after update on public.kipu_share_links for each row execute function public.kipu_cleanup_revoked_receipts();

create or replace function public.kipu_get_shared_balance(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', s.name,
    'templateId', s.template_id,
    'hideAmounts', l.hide_amounts,
    'filtered', l.visible_categories is not null or l.expenses_only,
    'expensesOnly', l.expenses_only,
    'initialCents', case when l.hide_amounts or l.visible_categories is not null or l.expenses_only then null else s.initial_cents end,
    'movements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'receiptId', case when l.expenses_only and not l.hide_amounts then m.id else null end,
        'description', case when l.hide_amounts then null else m.description end,
        'category', m.category,
        'amountCents', case when l.hide_amounts then null else m.amount_cents end,
        'type', m.type,
        'status', m.status,
        'createdAt', coalesce(m.settled_at,m.created_at),
        'hasReceipt', l.expenses_only and not l.hide_amounts and m.type='expense' and exists(select 1 from public.kipu_shared_receipts r where r.token=l.token and r.movement_id=m.id)
      ) order by m.created_at desc, m.id)
      from public.kipu_movements m
      where m.owner_id = s.owner_id and m.space_id = s.id and m.deleted_at is null
        and (not l.expenses_only or m.type = 'expense')
        and (l.visible_categories is null or m.category = any(l.visible_categories))
    ), '[]'::jsonb)
  )
  from public.kipu_share_links l
  join public.kipu_spaces s on s.owner_id = l.owner_id and s.id = l.space_id
  where l.token = p_token and l.revoked_at is null
    and (l.expires_at is null or l.expires_at > now()) and s.deleted_at is null;
$$;

revoke all on function public.kipu_get_shared_balance(uuid) from public, anon, authenticated;
grant execute on function public.kipu_get_shared_balance(uuid) to anon, authenticated;
create or replace function public.kipu_get_shared_receipt(p_token uuid,p_movement_id text) returns text
language sql stable security definer set search_path = '' as $$
  select r.image_data
  from public.kipu_shared_receipts r
  join public.kipu_share_links l on l.token=r.token
  join public.kipu_spaces s on s.owner_id=l.owner_id and s.id=l.space_id
  join public.kipu_movements m on m.owner_id=s.owner_id and m.space_id=s.id and m.id=r.movement_id
  where l.token=p_token and r.movement_id=p_movement_id and l.revoked_at is null
    and (l.expires_at is null or l.expires_at>now()) and s.deleted_at is null and m.deleted_at is null
    and l.expenses_only and not l.hide_amounts and m.type='expense'
    and (l.visible_categories is null or m.category=any(l.visible_categories));
$$;
revoke all on function public.kipu_get_shared_receipt(uuid,text) from public, anon, authenticated;
grant execute on function public.kipu_get_shared_receipt(uuid,text) to anon, authenticated;

commit;

select exists(select 1 from information_schema.columns where table_schema='public' and table_name='kipu_share_links' and column_name='hide_amounts') as privacidad_activa,
exists(select 1 from information_schema.columns where table_schema='public' and table_name='kipu_share_links' and column_name='visible_categories') as filtro_activo,
exists(select 1 from information_schema.columns where table_schema='public' and table_name='kipu_share_links' and column_name='expenses_only') as solo_gastos,
exists(select 1 from information_schema.columns where table_schema='public' and table_name='kipu_spaces' and column_name='planned_cents') as presupuesto_previsto,
exists(select 1 from information_schema.columns where table_schema='public' and table_name='kipu_movements' and column_name='settled_at') as fecha_cobro,
to_regprocedure('public.kipu_create_receipt_link(text,text[],jsonb)') is not null as compartir_boletas;
