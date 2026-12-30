-- «Validada por…»: quién dio fe, a la vista.
--
-- La insignia verde decía que alguien había verificado, pero no quién. En
-- una región donde ambient.ar no es conocida, lo que da confianza es el
-- nombre de quien validó —una institución o una persona— y un enlace para
-- constatar que existe. Cada validador tiene una firma pública (nunca su
-- correo), y cada organización guarda la firma de quien la aprobó.

-- ═══ 1 · La firma pública de cada validador ═══════════════════════════
create table validator_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  public_name text not null check (char_length(trim(public_name)) between 2 and 80),
  url text check (url is null or url ~* '^https?://'),
  updated_at timestamptz not null default now()
);
-- Sin políticas: sólo se lee y escribe a través de las funciones de abajo.
alter table validator_profiles enable row level security;
grant all on validator_profiles to service_role;

-- ═══ 2 · La firma queda en la organización ════════════════════════════
-- Es una copia, no una referencia: si mañana se le quita el rol a quien
-- validó, lo que aprobó sigue diciendo quién lo aprobó.
alter table organizations
  add column validated_by_name text,
  add column validated_by_url text check (validated_by_url is null or validated_by_url ~* '^https?://'),
  add column validated_at timestamptz;

create or replace function firmar_validacion() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  firma validator_profiles%rowtype;
begin
  -- El seed y los procesos internos escriben lo que traen.
  if coalesce(auth.role(), '') not in ('authenticated', 'anon') then
    return new;
  end if;

  -- Nadie se firma a sí mismo: en un alta la firma arranca vacía.
  if tg_op = 'INSERT' then
    new.validated_by_name := null;
    new.validated_by_url := null;
    new.validated_at := null;
    return new;
  end if;

  if new.verification_level = 2 and old.verification_level < 2 then
    select * into firma from validator_profiles where user_id = auth.uid();
    if found then
      new.validated_by_name := firma.public_name;
      new.validated_by_url := firma.url;
    elsif exists (select 1 from super_admins where user_id = auth.uid()) then
      new.validated_by_name := 'ambient.ar';
      new.validated_by_url := 'https://ambient.ar';
    else
      new.validated_by_name := null;
      new.validated_by_url := null;
    end if;
    new.validated_at := now();
  elsif new.verification_level < 2 then
    new.validated_by_name := null;
    new.validated_by_url := null;
    new.validated_at := null;
  else
    -- Sin cambio de nivel, la firma no se toca: ni el dueño ni el equipo
    -- pueden reescribir quién validó.
    new.validated_by_name := old.validated_by_name;
    new.validated_by_url := old.validated_by_url;
    new.validated_at := old.validated_at;
  end if;
  return new;
end;
$$;
revoke execute on function firmar_validacion() from public, anon, authenticated;

-- El nombre importa: corre después de `organizations_confianza`, que es
-- el que decide si el cambio de nivel está permitido.
create trigger organizations_firma before insert or update on organizations
  for each row execute function firmar_validacion();

-- Lo verificado hasta hoy lo verificó el equipo de ambient.ar.
alter table organizations disable trigger user;
update organizations
   set validated_by_name = 'ambient.ar', validated_by_url = 'https://ambient.ar'
 where verification_level = 2 and validated_by_name is null;
alter table organizations enable trigger user;

-- ═══ 3 · Dar acceso pide la firma ═════════════════════════════════════
drop function designar_validador(text, text[]);
create or replace function designar_validador(
  correo text, provincias text[], nombre_publico text, enlace text default null
) returns text
language plpgsql security definer set search_path = public as $$
declare
  quien uuid;
  nombre text := trim(coalesce(nombre_publico, ''));
  url_limpia text := nullif(trim(coalesce(enlace, '')), '');
begin
  if not es_super_admin() then
    raise exception 'sólo quien administra la plataforma designa validadores'
      using errcode = '42501';
  end if;
  if coalesce(array_length(provincias, 1), 0) = 0 then
    raise exception 'falta al menos una provincia';
  end if;
  if char_length(nombre) < 2 then
    raise exception 'falta el nombre público de quien valida';
  end if;

  select id into quien from auth.users
   where lower(email) = lower(trim(correo)) limit 1;
  if quien is null then
    return 'sin_cuenta';
  end if;

  insert into validator_profiles (user_id, public_name, url)
  values (quien, nombre, url_limpia)
  on conflict (user_id) do update
    set public_name = excluded.public_name, url = excluded.url, updated_at = now();

  insert into moderator_regions (user_id, province)
  select quien, p from unnest(provincias) p
  on conflict do nothing;

  insert into audit_log (actor, entity, entity_id, action, diff)
  values (auth.uid(), 'moderator_regions', quien, 'designar_validador',
          jsonb_build_object('provincias', provincias, 'nombre_publico', nombre,
                             'enlace', url_limpia));
  return 'ok';
end;
$$;

create or replace function quitar_validador(quien uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_super_admin() then
    raise exception 'sólo quien administra la plataforma quita validadores'
      using errcode = '42501';
  end if;
  delete from moderator_regions where user_id = quien;
  delete from validator_profiles where user_id = quien;
  insert into audit_log (actor, entity, entity_id, action, diff)
  values (auth.uid(), 'moderator_regions', quien, 'quitar_validador', '{}'::jsonb);
end;
$$;

drop function listar_validadores();
create or replace function listar_validadores()
returns table (user_id uuid, correo text, provincias text[], nombre_publico text, enlace text)
language sql security definer stable set search_path = public as $$
  select m.user_id, u.email::text, array_agg(m.province order by m.province),
         p.public_name, p.url
  from moderator_regions m
  join auth.users u on u.id = m.user_id
  left join validator_profiles p on p.user_id = m.user_id
  where es_super_admin()
  group by m.user_id, u.email, p.public_name, p.url;
$$;

revoke execute on function designar_validador(text, text[], text, text) from public, anon;
revoke execute on function quitar_validador(uuid) from public, anon;
revoke execute on function listar_validadores() from public, anon;
grant execute on function designar_validador(text, text[], text, text) to authenticated;
grant execute on function quitar_validador(uuid) to authenticated;
grant execute on function listar_validadores() to authenticated;
