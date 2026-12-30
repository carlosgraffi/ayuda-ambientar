-- Validadores por correo, para una emergencia en curso.
--
-- El camino normal (avales entre organizaciones) necesita una red que en
-- una región nueva todavía no existe. En el Litoral, quien puede dar fe es
-- gente concreta: defensa civil, un municipio, Cáritas diocesana. Esto le
-- da a esa persona el rol que ya existía —moderar una provincia— a partir
-- de su correo, y le permite cargar organizaciones además de aprobarlas.
--
-- No se inventa un rol nuevo ni se saltea el registro: cada alta y cada
-- aprobación sigue quedando en `audit_log` con quién la hizo.

-- ═══ 1 · Quien modera una provincia puede cargar entidades de ahí ═════
-- Entran en nivel 0 y sin dueño, como cualquier otra. Aprobarlas es un
-- segundo paso, que también queda registrado.
create policy orgs_alta_moderacion on organizations for insert
  with check (
    owner_user_id is null
    and tenant_id is null
    and verification_level = 0
    and status in ('borrador', 'en_revision')
    and province is not null
    and es_moderador_de(province)
  );

-- Leerla también, y por la provincia de la propia fila. `orgs_lectura` lo
-- resuelve buscando la entidad por id, y eso no encuentra una fila que se
-- está insertando en ese mismo momento: el alta con RETURNING (que es lo
-- que hace el panel para saber el id) fallaba aunque el INSERT era válido.
create policy orgs_lectura_moderacion on organizations for select
  using (province is not null and es_moderador_de(province));

-- ═══ 2 · Dar y quitar el rol por correo ═══════════════════════════════
-- El panel no puede buscar cuentas por correo (ni debe: `auth.users` no
-- se expone). Estas funciones hacen esa búsqueda del lado de la base y
-- sólo para quien administra la plataforma.
create or replace function designar_validador(correo text, provincias text[])
returns text
language plpgsql security definer set search_path = public as $$
declare
  quien uuid;
begin
  if not es_super_admin() then
    raise exception 'sólo quien administra la plataforma designa validadores'
      using errcode = '42501';
  end if;
  if coalesce(array_length(provincias, 1), 0) = 0 then
    raise exception 'falta al menos una provincia';
  end if;

  select id into quien from auth.users
   where lower(email) = lower(trim(correo)) limit 1;
  -- Sin cuenta no hay a quién darle el rol. No se crea acá: la persona
  -- entra una vez con su correo y recién entonces existe.
  if quien is null then
    return 'sin_cuenta';
  end if;

  insert into moderator_regions (user_id, province)
  select quien, p from unnest(provincias) p
  on conflict do nothing;

  insert into audit_log (actor, entity, entity_id, action, diff)
  values (auth.uid(), 'moderator_regions', quien, 'designar_validador',
          jsonb_build_object('provincias', provincias));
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
  insert into audit_log (actor, entity, entity_id, action, diff)
  values (auth.uid(), 'moderator_regions', quien, 'quitar_validador', '{}'::jsonb);
end;
$$;

create or replace function listar_validadores()
returns table (user_id uuid, correo text, provincias text[])
language sql security definer stable set search_path = public as $$
  select m.user_id, u.email::text, array_agg(m.province order by m.province)
  from moderator_regions m
  join auth.users u on u.id = m.user_id
  where es_super_admin()
  group by m.user_id, u.email;
$$;

revoke execute on function designar_validador(text, text[]) from public, anon;
revoke execute on function quitar_validador(uuid) from public, anon;
revoke execute on function listar_validadores() from public, anon;
grant execute on function designar_validador(text, text[]) to authenticated;
grant execute on function quitar_validador(uuid) to authenticated;
grant execute on function listar_validadores() to authenticated;
