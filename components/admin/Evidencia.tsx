"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { OrgPicker } from "./OrgPicker";
import { avisarPublicacion } from "./Validadores";

/**
 * Evidencia de una organización: con qué se constató. Se muestra en
 * público, en la tarjeta y en el perfil; por eso el aviso de no cargar
 * datos personales.
 */

type Tipo = "enlace" | "imagen" | "contacto";

interface Fila {
  id: string;
  kind: Tipo;
  url: string | null;
  label: string;
}

const campo = {
  background: "var(--surface-card)",
  border: "1px solid var(--border-hairline)",
  borderRadius: "var(--r-field)",
  color: "var(--text-strong)",
  minHeight: "var(--touch-min)",
  padding: "10px 14px",
  width: "100%",
} as const;

const TIPOS: { id: Tipo; label: string; ayuda: string }[] = [
  { id: "enlace", label: "Enlace", ayuda: "Qué muestra (p. ej. «El alias figura en su Instagram»)" },
  { id: "imagen", label: "Imagen", ayuda: "Qué se ve en la captura" },
  { id: "contacto", label: "Contacto", ayuda: "Quién confirmó y cómo (p. ej. «Defensa Civil de Clorinda, por teléfono»)" },
];

/** La evidencia de una organización, con alta y baja. */
export function EvidenciaDe({ db, orgId }: { db: SupabaseClient; orgId: string }) {
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [tipo, setTipo] = useState<Tipo>("enlace");
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const { data } = await db
      .from("org_evidence")
      .select("id, kind, url, label")
      .eq("org_id", orgId)
      .order("created_at");
    setFilas((data ?? []) as Fila[]);
  }, [db, orgId]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (label.trim().length < 2) return setError("Falta decir qué es.");
    let destino: string | null = url.trim() || null;

    if (tipo === "enlace" && !destino) return setError("Falta el enlace.");
    if (destino && !/^https?:\/\//i.test(destino))
      return setError("El enlace tiene que empezar con https://");

    setOcupado(true);
    if (tipo === "imagen") {
      if (!archivo) {
        setOcupado(false);
        return setError("Falta elegir la imagen.");
      }
      const ext = archivo.type === "image/png" ? "png" : archivo.type === "image/webp" ? "webp" : "jpg";
      const ruta = `${orgId}/${crypto.randomUUID()}.${ext}`;
      const { error: e1 } = await db.storage
        .from("evidencia")
        .upload(ruta, archivo, { contentType: archivo.type });
      if (e1) {
        setOcupado(false);
        return setError("No se pudo subir. Tiene que ser JPG, PNG o WebP de hasta 3 MB.");
      }
      destino = db.storage.from("evidencia").getPublicUrl(ruta).data.publicUrl;
    }

    // `.select()` a propósito: si la base filtra la fila, no hay error.
    const { data, error: e2 } = await db
      .from("org_evidence")
      .insert({ org_id: orgId, kind: tipo, url: destino, label: label.trim() })
      .select("id");
    setOcupado(false);
    if (e2 || !data?.length) return setError(e2?.message ?? "No se pudo guardar.");
    setLabel("");
    setUrl("");
    setArchivo(null);
    void avisarPublicacion(db);
    void cargar();
  }

  async function quitar(f: Fila) {
    const { error: e1 } = await db.from("org_evidence").delete().eq("id", f.id);
    if (e1) return setError(e1.message);
    // La captura se va con la fila; si falla, queda huérfana y no se ve.
    const marca = "/evidencia/";
    if (f.kind === "imagen" && f.url?.includes(marca)) {
      const ruta = f.url.slice(f.url.indexOf(marca) + marca.length);
      void db.storage.from("evidencia").remove([ruta]);
    }
    void avisarPublicacion(db);
    void cargar();
  }

  const actual = TIPOS.find((t) => t.id === tipo)!;

  return (
    <div className="flex flex-col gap-3">
      {filas === null ? (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>Cargando…</p>
      ) : filas.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Todavía no hay evidencia cargada.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {filas.map((f) => (
            <li key={f.id} className="flex items-start justify-between gap-3 text-sm">
              <span className="min-w-0">
                <span className="badge badge-outline mr-2">{f.kind}</span>
                {f.url ? (
                  <a href={f.url} target="_blank" rel="noopener noreferrer">{f.label}</a>
                ) : (
                  f.label
                )}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm shrink-0"
                aria-label={`Quitar: ${f.label}`}
                onClick={() => quitar(f)}
              >
                <Trash2 size={15} strokeWidth={1.75} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={agregar} className="flex flex-col gap-3">
        <div role="group" aria-label="Tipo de evidencia" className="flex flex-wrap gap-2">
          {TIPOS.map((t) => (
            <button
              key={t.id}
              type="button"
              className="chip"
              aria-pressed={tipo === t.id}
              onClick={() => setTipo(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={actual.ayuda}
          aria-label="Qué es"
          maxLength={200}
          style={campo}
        />
        {tipo === "imagen" ? (
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Imagen"
            onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
          />
        ) : (
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={tipo === "enlace" ? "https://…" : "Enlace (opcional)"}
            aria-label="Enlace"
            style={campo}
          />
        )}
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Se muestra en público. No cargues teléfonos ni datos de personas
          sin su permiso.
        </p>
        {error && <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
        <button className="btn btn-secondary btn-sm self-start" disabled={ocupado}>
          {ocupado ? "Guardando…" : "Agregar evidencia"}
        </button>
      </form>
    </div>
  );
}

/** Sección del panel: elegir una organización publicada y cargarle evidencia. */
export function Evidencia({ db }: { db: SupabaseClient }) {
  const [puede, setPuede] = useState(false);
  const [org, setOrg] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    void (async () => {
      const { data: user } = await db.auth.getUser();
      if (!user.user) return;
      const [{ data: regiones }, { data: sa }, { data: miembro }] = await Promise.all([
        db.from("moderator_regions").select("province").eq("user_id", user.user.id).limit(1),
        db.from("super_admins").select("user_id").eq("user_id", user.user.id),
        db.from("memberships").select("tenant_id").eq("user_id", user.user.id).limit(1),
      ]);
      setPuede(Boolean(regiones?.length || sa?.length || miembro?.length));
    })();
  }, [db]);

  if (!puede) return null;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="heading-2">Evidencia</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
          Con qué constataste cada organización. Aparece en su tarjeta.
        </p>
      </div>
      <OrgPicker db={db} onPick={(o) => setOrg({ id: o.id, name: o.name })} />
      {org && (
        <div className="card flex flex-col gap-3">
          <p className="eyebrow">{org.name}</p>
          <EvidenciaDe key={org.id} db={db} orgId={org.id} />
        </div>
      )}
    </div>
  );
}
