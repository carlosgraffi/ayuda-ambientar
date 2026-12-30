-- Endurecimiento, después de la auditoría de diciembre de 2026.
--
-- Cuatro cosas, todas del mismo tipo: puertas que estaban abiertas porque
-- nadie las había mirado, no porque hiciera falta que lo estuvieran.

-- ═══ 1 · Funciones internas que se podían llamar desde afuera ═════════
-- Postgres le da EXECUTE a todo el mundo sobre cada función nueva, y
-- PostgREST publica como /rpc/ todo lo que se puede ejecutar. Las de
-- trigger no hacen nada llamadas a mano, pero `recalcular_nivel` sí:
-- cualquiera podía forzar el recálculo de una entidad ajena.
--
-- Los triggers siguen funcionando: el permiso se comprueba al crearlos,
-- no cada vez que disparan. Las `es_*` y `puede_*` NO se tocan, porque las
-- políticas de fila las evalúan con el rol de quien consulta.
revoke execute on function recalcular_nivel(uuid) from public, anon, authenticated;
revoke execute on function proteger_columnas_confianza() from public, anon, authenticated;
revoke execute on function endorsements_recalcular() from public, anon, authenticated;
revoke execute on function degradar_avales_emitidos() from public, anon, authenticated;
revoke execute on function limitar_solicitudes() from public, anon, authenticated;
revoke execute on function auto_activar() from public, anon, authenticated;

-- Sin `search_path` fijo, una función resuelve nombres según quién la
-- llama. Ninguna de estas tres es explotable hoy; se fija igual.
alter function touch_updated_at() set search_path = public;
alter function touch_updated_at_usuario() set search_path = public;
alter function marcar_cubierto() set search_path = public;

-- ═══ 2 · Altas anónimas: ahora pasan por el borde ═════════════════════
-- Reportes y solicitudes de instancia se insertaban directo con la clave
-- anónima, que es pública: un bucle llenaba la bandeja de quien modera.
-- El alta pasa por /api/report y /api/request-instance, que exigen un
-- desafío de Turnstile y escriben con la clave de servicio.
drop policy if exists reportes_alta on reports;
drop policy if exists solicitudes_alta on instance_requests;
revoke insert on reports from anon, authenticated;
revoke insert on instance_requests from anon, authenticated;

-- ═══ 3 · Enlaces: sólo http(s) y correo ═══════════════════════════════
-- Un enlace se publica como `href`. Sin esto, quien edita una entidad
-- podía guardar `javascript:…` y el sitio lo servía como botón.
alter table org_links
  add constraint org_links_url_segura check (url ~* '^(https?://|mailto:)');
alter table campaign_links
  add constraint campaign_links_url_segura check (url ~* '^https?://');
alter table verification_checks
  add constraint checks_evidencia_segura
  check (evidence_url is null or evidence_url ~* '^https?://');

-- ═══ 4 · Segundo factor para el equipo ════════════════════════════════
-- Quien administra, modera o edita una campaña puede cambiar un alias de
-- transferencia. Con sólo una contraseña entre un atacante y eso, la
-- contraseña es todo el sistema.
--
-- Es un interruptor y arranca apagado, por dos razones: prenderlo antes
-- de que el equipo tenga su app de códigos configurada los deja afuera, y
-- el despliegue de demostración (cuentas de un click) no puede tenerlo.
-- Se prende desde el panel, y sólo desde una sesión que ya pasó el
-- segundo factor: nadie se encierra a sí mismo.
create table seguridad (
  id int primary key default 1 check (id = 1),
  exigir_segundo_factor boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into seguridad (id) values (1);

alter table seguridad enable row level security;
grant select on seguridad to anon, authenticated;
grant update (exigir_segundo_factor, updated_at) on seguridad to authenticated;
grant all on seguridad to service_role;

-- `aal2` en el token quiere decir que esta sesión pasó el segundo factor.
create or replace function sesion_fuerte() returns boolean
language sql security definer stable set search_path = public as $$
  select not coalesce((select exigir_segundo_factor from seguridad where id = 1), false)
      or coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

-- Los roles de equipo, redefinidos: el rol vale sólo con sesión fuerte.
-- Es un único lugar porque todas las políticas pasan por estas funciones.
-- El dueño de una entidad (`es_owner_de`) queda afuera a propósito: no
-- puede subir de nivel ni tocar lo ajeno, y pedirle una app de códigos a
-- una brigada en plena emergencia es perderla.
create or replace function es_super_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select sesion_fuerte()
     and exists (select 1 from super_admins where user_id = auth.uid());
$$;

create or replace function es_moderador_de(p text) returns boolean
language sql security definer stable set search_path = public as $$
  select sesion_fuerte() and (
    exists (
      select 1 from moderator_regions
      where user_id = auth.uid() and province = p
    ) or exists (select 1 from super_admins where user_id = auth.uid())
  );
$$;

create or replace function es_moderador_de_org(org uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select sesion_fuerte() and (
    exists (
      select 1 from organizations o
      join moderator_regions m on m.province = o.province
      where o.id = org and m.user_id = auth.uid()
    ) or exists (select 1 from super_admins where user_id = auth.uid())
  );
$$;

create or replace function puede_editar(t uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select sesion_fuerte() and exists (
    select 1 from memberships
    where tenant_id = t and user_id = auth.uid()
      and role in ('editor', 'admin')
  );
$$;

create policy seguridad_lectura on seguridad for select using (true);
-- Prender o apagar: superadmin, y con una sesión que ya es fuerte aunque
-- el interruptor esté apagado.
create policy seguridad_cambio on seguridad for update
  using (es_super_admin() and coalesce(auth.jwt() ->> 'aal', '') = 'aal2')
  with check (es_super_admin() and coalesce(auth.jwt() ->> 'aal', '') = 'aal2');
