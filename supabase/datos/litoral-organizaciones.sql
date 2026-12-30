-- Organizaciones nacionales de la campaña del Litoral (30 dic 2026).
-- Se corre una vez. Fuente de cada una en `validated_by_url`.
with campania as (
  select id from tenants where slug = 'litoral-2026'
),
nuevas as (
  insert into organizations
    (slug, name, type, description, holder_name, holder_status, status,
     verification_level, validated_by_name, validated_by_url, validated_at)
  values
    ('fundacion-si', 'Fundación Sí', 'ong',
     'Compra alimentos y productos de higiene para las familias inundadas. También recibe donaciones en Ángel Carranza 1962, Palermo, de lunes a sábado de 10 a 19.',
     'Fundación Sí Argentina', 'declarado', 'verificada', 2, 'ambient.ar',
     'https://fundacionsi.org.ar/inundaciones-en-el-litoral-como-ayudar/', now()),
    ('fundacion-bomberos-de-argentina', 'Fundación Bomberos de Argentina', 'ong',
     'Compra chalecos de rescate, insumos de primeros auxilios y materiales para refugios temporales.',
     null, 'no_declarado', 'verificada', 2, 'ambient.ar',
     'https://www.lagaceta.com.ar/nota/1168926/sociedad/inundaciones-litoral-mercado-pago-activo-boton-donar-para-ayudar-damnificados.html', now()),
    ('mundo-aparte', 'Mundo Aparte', 'ong',
     'Rescata, atiende y rehabilita fauna silvestre desplazada por la crecida del Paraná.',
     null, 'no_declarado', 'verificada', 2, 'ambient.ar',
     'https://www.lagaceta.com.ar/nota/1168926/sociedad/inundaciones-litoral-mercado-pago-activo-boton-donar-para-ayudar-damnificados.html', now())
  returning id, slug
),
canales as (
  insert into org_channels (org_id, rail, identifier, position)
  select id,
         case slug when 'fundacion-si' then 'alias_ar' else 'mp_donar' end,
         case slug
           when 'fundacion-si' then 'DONAFUNDACIONSI'
           when 'fundacion-bomberos-de-argentina' then 'Fundación Bomberos de Argentina'
           else 'Mundo Aparte'
         end,
         0
  from nuevas
),
enlaces as (
  insert into org_links (org_id, kind, url, label)
  select id, 'web', 'https://fundacionsi.org.ar/inundaciones-en-el-litoral-como-ayudar/', 'Fundación Sí'
  from nuevas where slug = 'fundacion-si'
)
insert into event_activations (tenant_id, org_id)
select campania.id, nuevas.id from campania, nuevas;
