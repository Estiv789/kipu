begin;

create table if not exists public.kipu_subscriptions (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  status text not null default 'active' check (status in ('active', 'revoked')),
  source text not null default 'manual' check (source in ('manual', 'pilot')),
  expires_at timestamptz,
  updated_at timestamptz not null default now(),
  check (plan <> 'pro' or expires_at is not null)
);

alter table public.kipu_subscriptions enable row level security;
revoke all on public.kipu_subscriptions from public, anon, authenticated;
grant select on public.kipu_subscriptions to authenticated;

drop policy if exists kipu_subscriptions_owner_read on public.kipu_subscriptions;
create policy kipu_subscriptions_owner_read on public.kipu_subscriptions
  for select to authenticated using ((select auth.uid()) = owner_id);

create or replace function public.kipu_get_my_plan()
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with identity as (
    select auth.uid() as uid,
      (date_trunc('month', now() at time zone 'America/Lima') at time zone 'America/Lima') as month_start,
      ((date_trunc('month', now() at time zone 'America/Lima') + interval '1 month') at time zone 'America/Lima') as month_end
  ), entitlement as (
    select i.*, s.expires_at,
      case when s.plan = 'pro' and s.status = 'active' and s.expires_at > now()
        then 'pro' else 'free' end as effective_plan
    from identity i
    left join public.kipu_subscriptions s on s.owner_id = i.uid
    where i.uid is not null
  )
  select jsonb_build_object(
    'plan', e.effective_plan,
    'expiresAt', case when e.effective_plan = 'pro' then e.expires_at else null end,
    'spaceLimit', case when e.effective_plan = 'free' then 1 else null end,
    'monthlyMovementLimit', case when e.effective_plan = 'free' then 30 else null end,
    'activeSpaces', (select count(*) from public.kipu_spaces s where s.owner_id = e.uid and s.deleted_at is null),
    'monthlyMovements', (select count(*) from public.kipu_movements m where m.owner_id = e.uid and m.created_at >= e.month_start and m.created_at < e.month_end),
    'periodStart', e.month_start,
    'periodEnd', e.month_end,
    'currency', 'PEN',
    'proMonthlyPriceCents', 2900
  )
  from entitlement e;
$$;

revoke all on function public.kipu_get_my_plan() from public, anon, authenticated;
grant execute on function public.kipu_get_my_plan() to authenticated;

commit;

select
  to_regclass('public.kipu_subscriptions') is not null as tabla_creada,
  to_regprocedure('public.kipu_get_my_plan()') is not null as funcion_creada,
  coalesce((select relrowsecurity from pg_class where oid = 'public.kipu_subscriptions'::regclass), false) as rls_activo,
  has_table_privilege('authenticated', 'public.kipu_subscriptions', 'SELECT') as usuario_puede_leer,
  not (has_table_privilege('authenticated', 'public.kipu_subscriptions', 'INSERT') or has_table_privilege('authenticated', 'public.kipu_subscriptions', 'UPDATE') or has_table_privilege('authenticated', 'public.kipu_subscriptions', 'DELETE')) as usuario_no_puede_cambiar_plan,
  not has_function_privilege('anon', 'public.kipu_get_my_plan()', 'EXECUTE') as consulta_anonima_bloqueada;
