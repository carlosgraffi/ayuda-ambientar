-- Pruebas del núcleo de confianza v2.
--
-- Lo que estas pruebas garantizan es la regla central del PRD: ningún rol
-- se auto-eleva. El owner registra pero no se publica solo; los avales
-- suben a nivel 1 automáticamente pero el nivel 2 sólo lo pone una
-- persona; el moderador opera únicamente su región. Si algo de esto falla
-- en silencio, el sitio publica entidades que nadie sostuvo.
--
-- Se corren con: npm run test:rls

begin;

-- ── Fixtures (como superusuario) ──────────────────────────────────────
insert into auth.users (id, email, instance_id, aud, role) values
  ('d0000000-0000-0000-0000-000000000001', 'dueno@t.org',      '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-000000000001', 'avalista1@t.org',  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('a0000000-0000-0000-0000-000000000002', 'avalista2@t.org',  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('e0000000-0000-0000-0000-000000000001', 'mod.chubut@t.org', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('e0000000-0000-0000-0000-000000000002', 'mod.salta@t.org',  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');

insert into moderator_regions (user_id, province) values
  ('e0000000-0000-0000-0000-000000000001', 'Chubut'),
  ('e0000000-0000-0000-0000-000000000002', 'Salta');

insert into tenants (id, slug, campaign_key, year, name, short_name, headline, lead,
                     disaster_type, disaster_type_key, provinces)
values ('f0000000-0000-0000-0000-000000000001', 'prueba-fuego-2026', 'prueba-fuego', 2026,
        'Incendio de prueba', 'Prueba', 'X', 'Y', 'fuego', 'incendio_forestal',
        array['Chubut']);

insert into organizations (id, tenant_id, slug, name, type, description,
                           holder_status, status, verification_level, is_validator,
                           province, owner_user_id)
values
  ('b0000000-0000-0000-0000-000000000001', null, 'avalista-uno', 'Brigada Avalista Uno',
   'brigada', 'X', 'no_declarado', 'verificada', 2, false, 'Chubut',
   'a0000000-0000-0000-0000-000000000001'),
  ('b0000000-0000-0000-0000-000000000002', null, 'avalista-dos', 'ONG Avalista Dos',
   'brigada', 'X', 'no_declarado', 'verificada', 2, true, 'Chubut',
   'a0000000-0000-0000-0000-000000000002');

-- ═══ 1 · El auto-registro entra en nivel 0 y NO se publica ═══════════
set local role authenticated;
set local request.jwt.claims = '{"sub":"d0000000-0000-0000-0000-000000000001","role":"authenticated"}';

insert into organizations (id, slug, name, type, description, holder_status,
                           status, province, locality, owner_user_id)
values ('c0000000-0000-0000-0000-000000000001', 'brigada-nueva', 'Brigada Nueva',
        'brigada', 'Recién registrada.', 'no_declarado', 'en_revision',
        'Chubut', 'Epuyén', 'd0000000-0000-0000-0000-000000000001');

reset role;
reset request.jwt.claims;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$
declare n int;
begin
  select count(*) into n from organizations where slug = 'brigada-nueva';
  assert n = 0, 'una entidad nivel 0 NUNCA es pública';
end $$;
reset role;
reset request.jwt.claims;

-- ═══ 2 · El owner no puede auto-elevarse ═════════════════════════════
set local role authenticated;
set local request.jwt.claims = '{"sub":"d0000000-0000-0000-0000-000000000001","role":"authenticated"}';

do $$
begin
  begin
    update organizations set verification_level = 2 where slug = 'brigada-nueva';
    raise exception 'el owner NO debería poder subirse el nivel';
  exception when others then
    if sqlerrm not like '%moderador%' then raise; end if;
  end;
  begin
    update organizations set status = 'verificada' where slug = 'brigada-nueva';
    raise exception 'el owner NO debería poder publicarse solo';
  exception when others then
    if sqlerrm not like '%moderador%' then raise; end if;
  end;
  -- Su perfil sí es suyo.
  update organizations set description = 'Brigada de Epuyén, formada en 2026.'
  where slug = 'brigada-nueva';
end $$;

-- ═══ 3 · Pide avales (hasta 3) ═══════════════════════════════════════
insert into endorsements (endorser_org_id, endorsed_org_id, status, created_by)
values ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001',
        'solicitado', 'd0000000-0000-0000-0000-000000000001'),
       ('b0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001',
        'solicitado', 'd0000000-0000-0000-0000-000000000001');

-- Un pedido hecho por error se puede retirar mientras nadie respondió
-- (y libera cupo). Se borra y se vuelve a pedir para seguir la historia.
delete from endorsements
 where endorser_org_id = 'b0000000-0000-0000-0000-000000000002'
   and endorsed_org_id = 'c0000000-0000-0000-0000-000000000001';
do $$
declare n int;
begin
  select count(*) into n from endorsements
   where endorsed_org_id = 'c0000000-0000-0000-0000-000000000001';
  assert n = 1, 'el owner retira su propio pedido sin responder';
end $$;
insert into endorsements (endorser_org_id, endorsed_org_id, status, created_by)
values ('b0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001',
        'solicitado', 'd0000000-0000-0000-0000-000000000001');

-- ═══ 4 · Un aval no alcanza; dos publican con nivel 1 ════════════════
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}';
update endorsements set status = 'activo',
       context_note = 'Trabajamos juntos en el incendio de El Bolsón 2025.'
 where endorser_org_id = 'b0000000-0000-0000-0000-000000000001';

-- La avalista SÍ ve la ficha de quien la nombró — aunque esté en nivel
-- 0: no se puede avalar (ni negarse con fundamento) a quien no se ve.
do $$
declare n int;
begin
  select count(*) into n from organizations where slug = 'brigada-nueva';
  assert n = 1, 'la avalista ve la ficha de la entidad que le pide aval';
end $$;

-- Pero es un permiso de la nombrada hacia la nombrada, no una ventana
-- general: la moderadora de OTRA región (sin pedido de por medio) no ve.
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000002","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from organizations where slug = 'brigada-nueva';
  assert n = 0, 'sin pedido de aval de por medio, nivel 0 sigue invisible';
end $$;
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}';

-- La aserción de nivel corre como superusuario.
reset role;
reset request.jwt.claims;
do $$
declare n int;
begin
  select verification_level into n from organizations where slug = 'brigada-nueva';
  assert n = 0, format('con 1 aval sigue en nivel 0, está en %s', n);
end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated"}';
update endorsements set status = 'activo', context_note = 'La conocemos de la red de brigadas.'
 where endorser_org_id = 'b0000000-0000-0000-0000-000000000002';

reset role;
reset request.jwt.claims;
do $$
declare n int; s org_status;
begin
  select verification_level, status into n, s from organizations where slug = 'brigada-nueva';
  assert n = 1, format('con 2 avales calificados sube sola a nivel 1, está en %s', n);
  assert s = 'verificada', 'nivel 1 publica: el badge amarillo es el punto del aval';
end $$;

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$
declare n int;
begin
  select count(*) into n from organizations where slug = 'brigada-nueva';
  assert n = 1, 'con nivel 1 ya es pública';
end $$;
reset role;
reset request.jwt.claims;

-- Un aval YA DADO no lo borra quien lo recibió: es una declaración de la
-- otra organización.
set local role authenticated;
set local request.jwt.claims = '{"sub":"d0000000-0000-0000-0000-000000000001","role":"authenticated"}';
delete from endorsements
 where endorsed_org_id = 'c0000000-0000-0000-0000-000000000001' and status = 'activo';
reset role;
reset request.jwt.claims;
do $$
declare n int;
begin
  select count(*) into n from endorsements
   where endorsed_org_id = 'c0000000-0000-0000-0000-000000000001' and status = 'activo';
  assert n = 2, 'un aval dado no se borra desde afuera';
end $$;

-- ═══ 5 · La auto-activación la metió en el evento de su provincia ════
do $$
declare esauto boolean;
begin
  select auto into esauto from event_activations
  where org_id = 'c0000000-0000-0000-0000-000000000001'
    and tenant_id = 'f0000000-0000-0000-0000-000000000001';
  assert esauto is true, 'al llegar a nivel 1 se auto-activa en el evento abierto de su provincia';
end $$;

-- ═══ 6 · Si el avalista cae, el nivel automático también ═════════════
update organizations set is_validator = false, verification_level = 1
 where id = 'b0000000-0000-0000-0000-000000000002';

do $$
declare n int; e endorsement_status;
begin
  select status into e from endorsements
   where endorser_org_id = 'b0000000-0000-0000-0000-000000000002';
  assert e = 'en_revision', 'los avales de una validadora degradada quedan en revisión';

  select verification_level into n from organizations where slug = 'brigada-nueva';
  assert n = 0, format('sin avales suficientes vuelve a nivel 0, está en %s', n);
end $$;

-- ═══ 7 · El moderador de OTRA región no puede tocarla ════════════════
set local role authenticated;
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000002","role":"authenticated"}';
do $$
declare n int;
begin
  update organizations set moderation_note = 'intrusión'
   where slug = 'brigada-nueva';
  get diagnostics n = row_count;
  assert n = 0, 'un moderador de Salta no edita entidades de Chubut';
end $$;

-- ═══ 8 · El de su región completa el checklist y sube a nivel 2 ══════
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into verification_checks (org_id, moderator_id, check_type, result, notes)
values ('c0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001',
        'titularidad', 'ok', 'Constancia de CBU a nombre de la responsable.'),
       ('c0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001',
        'registro', 'ok', 'Figura en el registro provincial de brigadas.');

update organizations set verification_level = 2, status = 'verificada'
 where slug = 'brigada-nueva';

reset role;
reset request.jwt.claims;
do $$
declare n int; quien uuid;
begin
  select verification_level into n from organizations where slug = 'brigada-nueva';
  assert n = 2, 'el nivel 2 lo pone el moderador de la región';

  select actor into quien from audit_log
   where action = 'cambio_confianza'
   order by occurred_at desc limit 1;
  assert quien = 'e0000000-0000-0000-0000-000000000001',
    'la decisión del moderador queda en el log, con su autor';
end $$;

-- El nivel 2 no se degrada solo: lo puso una persona.
update endorsements set status = 'revocado'
 where endorsed_org_id = 'c0000000-0000-0000-0000-000000000001';
do $$
declare n int;
begin
  select verification_level into n from organizations where slug = 'brigada-nueva';
  assert n = 2, 'perder avales no baja un nivel 2: eso es decisión humana';
end $$;

-- ═══ 9 · Reportes: entran por el borde, sólo el moderador regional lee ═
-- El alta la hace /api/report con la clave de servicio, después de un
-- desafío. Directo con la clave anónima, no.
insert into reports (org_id, reason, detail)
values ('c0000000-0000-0000-0000-000000000001', 'datos_incorrectos',
        'El alias publicado no coincide con el de sus redes.');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$
begin
  begin
    insert into reports (org_id, reason, detail)
    values ('c0000000-0000-0000-0000-000000000001', 'otro', 'Relleno.');
    raise exception 'anon NO inserta reportes directo en la base';
  exception when insufficient_privilege then null;
  end;
  begin
    perform count(*) from reports;
    raise exception 'anon NO lee reportes';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
reset request.jwt.claims;

set local role authenticated;
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000002","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from reports;
  assert n = 0, 'el moderador de Salta no ve reportes de Chubut';
end $$;
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000001","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from reports;
  assert n = 1, 'el moderador de Chubut ve el reporte';
end $$;

-- ═══ 10 · El owner mantiene sus necesidades; el catálogo es público ══
set local request.jwt.claims = '{"sub":"d0000000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into org_needs (org_id, kind, supply_id, urgency, quantity_note)
select 'c0000000-0000-0000-0000-000000000001', 'insumos', id, 'urgente', '2 en buen estado'
from supply_catalog where name = 'Motobombas';

update org_needs set urgency = 'cubierto'
 where org_id = 'c0000000-0000-0000-0000-000000000001';
do $$
declare c timestamptz;
begin
  select covered_at into c from org_needs
   where org_id = 'c0000000-0000-0000-0000-000000000001';
  assert c is not null, 'cubierto guarda cuándo, para el tachado de 72 hs';
end $$;
reset role;
reset request.jwt.claims;

-- ═══ 11 · Las funciones internas no se llaman desde afuera ══════════
set local role authenticated;
set local request.jwt.claims = '{"sub":"d0000000-0000-0000-0000-000000000001","role":"authenticated"}';
do $$
begin
  begin
    perform recalcular_nivel('c0000000-0000-0000-0000-000000000001');
    raise exception 'recalcular_nivel NO se llama a mano';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ═══ 12 · Un enlace es http(s) o correo, nada más ═══════════════════
-- El owner edita su entidad; lo que no puede es guardar código como enlace.
do $$
begin
  begin
    insert into org_links (org_id, kind, url)
    values ('c0000000-0000-0000-0000-000000000001', 'web', 'javascript:alert(1)');
    raise exception 'un enlace javascript: NO se guarda';
  exception when check_violation then null;
  end;
end $$;
insert into org_links (org_id, kind, url)
values ('c0000000-0000-0000-0000-000000000001', 'web', 'https://ejemplo.org');
reset role;
reset request.jwt.claims;

-- ═══ 13 · Segundo factor: con el interruptor prendido, el rol de ════
-- ═══      equipo vale sólo en una sesión que lo pasó ═══════════════
-- Apagado (como arranca), la moderadora de Chubut ve el reporte: lo probó
-- la sección 9. Un moderador sin segundo factor NO puede prenderlo.
set local role authenticated;
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}';
update seguridad set exigir_segundo_factor = true where id = 1;
do $$
declare v boolean;
begin
  select exigir_segundo_factor into v from seguridad where id = 1;
  assert v = false, 'una moderadora no prende el interruptor: es del superadmin';
end $$;
reset role;
reset request.jwt.claims;

insert into super_admins (user_id) values ('a0000000-0000-0000-0000-000000000002');

-- Superadmin con sesión de un solo factor: tampoco.
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}';
update seguridad set exigir_segundo_factor = true where id = 1;
do $$
declare v boolean;
begin
  select exigir_segundo_factor into v from seguridad where id = 1;
  assert v = false, 'sin segundo factor propio no se le exige al resto';
end $$;

-- Superadmin con sesión fuerte: sí.
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}';
update seguridad set exigir_segundo_factor = true where id = 1;
do $$
declare v boolean;
begin
  select exigir_segundo_factor into v from seguridad where id = 1;
  assert v = true, 'el superadmin con segundo factor prende el interruptor';
end $$;

-- Prendido: la misma moderadora, con un solo factor, deja de ver.
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';
do $$
declare n int;
begin
  select count(*) into n from reports;
  assert n = 0, 'con un solo factor la moderadora no ve reportes';
  update organizations set verification_level = 2
   where id = 'c0000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  assert n = 0, 'con un solo factor la moderadora no edita entidades';
end $$;

-- Con el segundo factor, vuelve a ver.
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}';
do $$
declare n int;
begin
  select count(*) into n from reports;
  assert n = 1, 'con segundo factor la moderadora ve el reporte';
end $$;

-- El owner no es equipo: sigue editando lo suyo sin segundo factor.
set local request.jwt.claims = '{"sub":"d0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';
do $$
declare n int;
begin
  update organizations set description = 'Actualizada'
   where id = 'c0000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  assert n = 1, 'el owner edita su entidad sin segundo factor';
end $$;
reset role;
reset request.jwt.claims;

-- ═══ 14 · Validadores por correo: el atajo de emergencia ═══════════
-- (El interruptor del segundo factor quedó prendido en la sección 13.)
-- Una cuenta común no se designa a sí misma.
set local role authenticated;
set local request.jwt.claims = '{"sub":"d0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}';
do $$
begin
  begin
    perform designar_validador('dueno@t.org', array['Formosa'], 'Yo misma');
    raise exception 'una cuenta común NO designa validadores';
  exception when insufficient_privilege then null;
  end;
end $$;

-- El superadmin sí, por correo. Un correo sin cuenta no rompe: avisa.
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}';
do $$
declare r text; n int;
begin
  select designar_validador('nadie@t.org', array['Formosa'], 'Nadie') into r;
  assert r = 'sin_cuenta', 'un correo sin cuenta devuelve sin_cuenta';
  select designar_validador('  Dueno@T.org ', array['Formosa'], 'Defensa Civil de Formosa', 'https://instagram.com/defensacivilfsa') into r;
  assert r = 'ok', 'el superadmin designa por correo, sin importar mayúsculas';
  select count(*) into n from listar_validadores() where correo = 'dueno@t.org';
  assert n = 1, 'el superadmin ve a quién designó';
end $$;

-- La validadora de Formosa carga una entidad de Formosa y la aprueba.
set local request.jwt.claims = '{"sub":"d0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}';
do $$
declare n int;
begin
  select count(*) into n from listar_validadores();
  assert n = 0, 'la lista de validadores es sólo para el superadmin';

  -- Con RETURNING, como lo hace el panel: el alta exige además poder
  -- leer la fila recién creada.
  insert into organizations (id, slug, name, type, description, holder_status, status, province)
  values ('c0000000-0000-0000-0000-0000000000f1', 'caritas-formosa-prueba',
          'Cáritas Formosa', 'ong', 'X', 'no_declarado', 'en_revision', 'Formosa')
  returning 1 into n;

  update organizations set verification_level = 2, status = 'verificada'
   where id = 'c0000000-0000-0000-0000-0000000000f1';
  get diagnostics n = row_count;
  assert n = 1, 'la validadora aprueba lo que cargó en su provincia';

  -- La aprobación queda firmada con su nombre público, no con lo que mande.
  select count(*) into n from organizations
   where id = 'c0000000-0000-0000-0000-0000000000f1'
     and validated_by_name = 'Defensa Civil de Formosa'
     and validated_by_url = 'https://instagram.com/defensacivilfsa'
     and validated_at is not null;
  assert n = 1, 'la organización aprobada lleva la firma pública de quien validó';

  update organizations set validated_by_name = 'Presidencia de la Nación'
   where id = 'c0000000-0000-0000-0000-0000000000f1';
  select count(*) into n from organizations
   where id = 'c0000000-0000-0000-0000-0000000000f1'
     and validated_by_name = 'Defensa Civil de Formosa';
  assert n = 1, 'la firma NO se reescribe a mano';

  -- Fuera de su provincia, no.
  begin
    insert into organizations (slug, name, type, description, holder_status, status, province)
    values ('ajena-salta', 'Ajena', 'ong', 'X', 'no_declarado', 'en_revision', 'Salta');
    raise exception 'una validadora NO carga entidades de otra provincia';
  exception when insufficient_privilege then null;
  end;

  -- Y no puede cargarla ya aprobada de un solo golpe.
  begin
    insert into organizations (slug, name, type, description, holder_status, status, province, verification_level)
    values ('directa', 'Directa', 'ong', 'X', 'no_declarado', 'verificada', 'Formosa', 2);
    raise exception 'el alta NO entra ya aprobada: son dos pasos, los dos registrados';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Quitarle el rol la deja sin poder.
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal2"}';
select quitar_validador('d0000000-0000-0000-0000-000000000001');
set local request.jwt.claims = '{"sub":"d0000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}';
do $$
begin
  begin
    insert into organizations (slug, name, type, description, holder_status, status, province)
    values ('despues', 'Después', 'ong', 'X', 'no_declarado', 'en_revision', 'Formosa');
    raise exception 'sin el rol, ya no carga';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
reset request.jwt.claims;

-- El registro no lo lee la validadora: se comprueba desde adentro.
do $$
declare n int;
begin
  select count(*) into n from audit_log
   where entity_id = 'c0000000-0000-0000-0000-0000000000f1'
     and actor = 'd0000000-0000-0000-0000-000000000001'
     and action = 'cambio_confianza';
  assert n = 1, 'la aprobación queda registrada a nombre de quien la dio';
  select count(*) into n from audit_log where action = 'designar_validador';
  assert n = 1, 'designar un validador también queda registrado';
end $$;

select 'Todas las pruebas v2 pasaron' as resultado;

rollback;
