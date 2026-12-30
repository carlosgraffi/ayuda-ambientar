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
