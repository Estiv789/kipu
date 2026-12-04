-- Ejecutar exclusivamente como administrador en SQL Editor; cambiar el correo.
-- Activa un piloto de 30 días, sin pago ni suscripción automática.
insert into public.kipu_subscriptions (owner_id, plan, status, source, expires_at, updated_at)
select id, 'pro', 'active', 'pilot', now() + interval '30 days', now()
from auth.users
where lower(email) = lower('REEMPLAZAR_CORREO@ejemplo.com')
on conflict (owner_id) do update set plan = 'pro', status = 'active', source = 'pilot',
expires_at = greatest(public.kipu_subscriptions.expires_at, excluded.expires_at), updated_at = now()
returning owner_id, plan, status, source, expires_at;
