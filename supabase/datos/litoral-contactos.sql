-- Contacto de las organizaciones del Litoral, para chequear antes de donar.
-- Los de Fundación Sí y Bomberos salen de su propio sitio.
insert into org_links (org_id, kind, url, handle)
select o.id, v.kind::link_kind, v.url, v.handle
from (values
  ('fundacion-si', 'instagram', 'https://www.instagram.com/sifundacion/', 'sifundacion'),
  ('fundacion-bomberos-de-argentina', 'instagram', 'https://www.instagram.com/bomberosfund/', 'bomberosfund'),
  ('fundacion-bomberos-de-argentina', 'web', 'https://fundacionbomberos.org.ar/', null),
  ('mundo-aparte', 'instagram', 'https://www.instagram.com/mundoaparteoficial/', 'mundoaparteoficial'),
  ('mundo-aparte', 'web', 'https://visitamundoaparte.com.ar/', null)
) as v(slug, kind, url, handle)
join organizations o on o.slug = v.slug;

-- Evidencia de cada una (después de la migración de evidencia).
insert into org_evidence (org_id, kind, url, label, added_by)
select o.id, v.kind::evidence_kind, v.url, v.label, null
from (values
  ('fundacion-si', 'enlace', 'https://fundacionsi.org.ar/inundaciones-en-el-litoral-como-ayudar/', 'El alias figura en el sitio de Fundación Sí'),
  ('fundacion-bomberos-de-argentina', 'enlace', 'https://www.lagaceta.com.ar/nota/1168926/sociedad/inundaciones-litoral-mercado-pago-activo-boton-donar-para-ayudar-damnificados.html', 'La Gaceta: está en «Donar» de Mercado Pago'),
  ('mundo-aparte', 'enlace', 'https://www.lagaceta.com.ar/nota/1168926/sociedad/inundaciones-litoral-mercado-pago-activo-boton-donar-para-ayudar-damnificados.html', 'La Gaceta: está en «Donar» de Mercado Pago')
) as v(slug, kind, url, label)
join organizations o on o.slug = v.slug;
