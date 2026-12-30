-- Evidencia: con qué se constató que una organización es quien dice ser.
--
-- «Validada por…» dice quién dio fe; esto muestra en qué se apoyó: la
-- nota donde figura el alias, una captura, el contacto de quien confirmó.
-- Es público a propósito —es lo que ve quien dona— y por eso no lo carga
-- la propia organización, sino quien modera o administra la campaña.

create type evidence_kind as enum ('enlace', 'imagen', 'contacto');

create table org_evidence (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  kind evidence_kind not null,
  -- Enlace: la página. Imagen: dónde está el archivo. Contacto: opcional.
  url text check (url is null or url ~* '^https?://'),
  -- Qué es, en una línea. En un contacto, es el contacto mismo.
  label text not null check (char_length(trim(label)) between 2 and 200),
  added_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint evidencia_con_destino check (kind = 'contacto' or url is not null)
);
create index org_evidence_org on org_evidence (org_id);

create or replace function puede_cargar_evidencia(org uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select es_moderador_de_org(org)
      or exists (
        select 1 from organizations o
        where o.id = org and o.tenant_id is not null and puede_editar(o.tenant_id)
      )
      or exists (
        select 1 from event_activations a
        where a.org_id = org and puede_editar(a.tenant_id)
      );
$$;
revoke execute on function puede_cargar_evidencia(uuid) from public, anon;
grant execute on function puede_cargar_evidencia(uuid) to authenticated;

alter table org_evidence enable row level security;
-- Sigue la visibilidad de la organización, como sus enlaces.
create policy evidencia_lectura on org_evidence for select
  using (puede_ver_org(org_id));
create policy evidencia_alta on org_evidence for insert
  with check (puede_cargar_evidencia(org_id));
create policy evidencia_baja on org_evidence for delete
  using (puede_cargar_evidencia(org_id));

grant select on org_evidence to anon, authenticated;
grant insert, delete on org_evidence to authenticated;
grant all on org_evidence to service_role;

-- Las capturas. Lectura pública (se muestran en el sitio); sólo imágenes
-- y de hasta 3 MB. La carpeta es el id de la organización, y con eso se
-- decide quién puede subir.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidencia', 'evidencia', true, 3145728,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy evidencia_subir on storage.objects for insert to authenticated
  with check (
    bucket_id = 'evidencia'
    and puede_cargar_evidencia(((storage.foldername(name))[1])::uuid)
  );
create policy evidencia_borrar on storage.objects for delete to authenticated
  using (
    bucket_id = 'evidencia'
    and puede_cargar_evidencia(((storage.foldername(name))[1])::uuid)
  );
