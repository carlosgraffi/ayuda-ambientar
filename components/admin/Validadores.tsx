"use client";

import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PROVINCIAS } from "@/lib/provincias";
import { ORG_TYPE_LABEL, type OrgType } from "@/lib/types";

/**
 * El atajo de emergencia, en dos piezas.
 *
 * `Validadores`: quien administra la plataforma le da a un correo el rol
 * de validar una o más provincias. `CargarOrganizacion`: quien valida
 * carga una organización y, si ya la chequeó, la publica en el mismo paso.
 *
 * El sistema de avales sigue ahí; esto es para cuando la red que lo
 * sostiene todavía no existe en la región. Lo que no se pierde es el
 * registro: cada alta y cada aprobación queda con quién la hizo.
 */

const campo = {
  background: "var(--surface-card)",
  border: "1px solid var(--border-hairline)",
  borderRadius: "var(--r-field)",
  color: "var(--text-strong)",
  minHeight: "var(--touch-min)",
  padding: "10px 14px",
  width: "100%",
} as const;

/** Avisa al borde que hay algo nuevo para publicar; agrupa los avisos. */
export async function avisarPublicacion(db: SupabaseClient) {
  const { data } = await db.auth.getSession();
  void fetch("/api/publish", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${data.session?.access_token ?? ""}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ auto: true }),
  }).catch(() => {});
}

function slugDe(nombre: string) {
  return nombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function CargarOrganizacion({
  db,
  provincias,
  onDone,
}: {
  db: SupabaseClient;
  provincias: readonly string[];
  onDone: () => void;
}) {
  const vacio = {
    name: "", type: "ong" as OrgType, description: "",
    province: provincias.length === 1 ? provincias[0] : "",
    locality: "", alias: "", holder_name: "", instagram: "", web: "",
  };
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState(vacio);
  const [publicar, setPublicar] = useState(true);
  const [estado, setEstado] = useState<"inicial" | "enviando">("inicial");
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEstado("enviando");
    setError(null);

    const { data: org, error: e1 } = await db
      .from("organizations")
      .insert({
        slug: slugDe(f.name), name: f.name, type: f.type,
        description: f.description, province: f.province,
        locality: f.locality || null,
        holder_name: f.holder_name || null,
        holder_status: f.holder_name ? "declarado" : "no_declarado",
        status: "en_revision",
      })
      .select("id")
      .single();

    if (e1 || !org) {
      setError(
        e1?.code === "23505"
          ? "Ya hay una organización con un nombre muy parecido."
          : (e1?.message ?? "No se pudo cargar."),
      );
      setEstado("inicial");
      return;
    }

    if (f.alias) {
      await db.from("org_channels").insert({
        org_id: org.id, rail: "alias_ar", identifier: f.alias.trim(), position: 0,
      });
    }
    const usuario = f.instagram.replace(/^@/, "").trim();
    const web = f.web.trim();
    const links = [
      usuario && {
        org_id: org.id, kind: "instagram", handle: `@${usuario}`,
        url: `https://instagram.com/${usuario}`,
      },
      web && {
        org_id: org.id, kind: "web",
        url: /^https?:\/\//i.test(web) ? web : `https://${web}`,
      },
    ].filter(Boolean);
    if (links.length) await db.from("org_links").insert(links as never[]);

    if (publicar) {
      // Segundo paso a propósito: el alta entra en nivel 0 como todas, y
      // la aprobación queda registrada aparte, con quién la dio.
      const { data: ok, error: e2 } = await db
        .from("organizations")
        .update({ verification_level: 2, status: "verificada" })
        .eq("id", org.id)
        .select("id");
      if (e2 || !ok?.length) {
        setError("Se cargó, pero no se pudo aprobar. Quedó en la cola.");
        setEstado("inicial");
        onDone();
        return;
      }
      void avisarPublicacion(db);
    }

    setHecho(
      publicar
        ? `${f.name}: aprobada. Aparece en el sitio en unos minutos.`
        : `${f.name}: cargada. Quedó en la cola.`,
    );
    setF(vacio);
    setEstado("inicial");
    // Se cierra para que la confirmación quede a la vista.
    setAbierto(false);
    onDone();
  }

  if (!abierto) {
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          className="btn btn-secondary btn-md self-start"
          onClick={() => setAbierto(true)}
        >
          Cargar una organización
        </button>
        {hecho && (
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>{hecho}</p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="card flex flex-col gap-4">
      <p className="eyebrow">Cargar una organización</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="metric-label">Nombre</span>
          <input required value={f.name} style={campo}
                 onChange={(e) => setF({ ...f, name: e.target.value })} />
        </label>
        <label className="flex flex-col gap-2">
          <span className="metric-label">Tipo</span>
          <select value={f.type} style={campo}
                  onChange={(e) => setF({ ...f, type: e.target.value as OrgType })}>
            {(Object.keys(ORG_TYPE_LABEL) as OrgType[]).map((t) => (
              <option key={t} value={t}>{ORG_TYPE_LABEL[t]}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className="metric-label">Provincia</span>
          <select required value={f.province} style={campo}
                  onChange={(e) => setF({ ...f, province: e.target.value })}>
            <option value="">Elegí…</option>
            {provincias.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className="metric-label">Localidad</span>
          <input value={f.locality} style={campo}
                 onChange={(e) => setF({ ...f, locality: e.target.value })} />
        </label>
      </div>
      <label className="flex flex-col gap-2">
        <span className="metric-label">Qué hace y qué necesita</span>
        <textarea required rows={3} value={f.description}
                  style={{ ...campo, minHeight: 0 }}
                  onChange={(e) => setF({ ...f, description: e.target.value })} />
      </label>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="metric-label">Alias de transferencia</span>
          <input value={f.alias} style={campo}
                 onChange={(e) => setF({ ...f, alias: e.target.value })} />
        </label>
        <label className="flex flex-col gap-2">
          <span className="metric-label">Titular de la cuenta</span>
          <input value={f.holder_name} style={campo}
                 onChange={(e) => setF({ ...f, holder_name: e.target.value })} />
        </label>
        <label className="flex flex-col gap-2">
          <span className="metric-label">Instagram</span>
          <input value={f.instagram} placeholder="@usuario" style={campo}
                 onChange={(e) => setF({ ...f, instagram: e.target.value })} />
        </label>
        <label className="flex flex-col gap-2">
          <span className="metric-label">Sitio web</span>
          <input value={f.web} placeholder="https://" style={campo}
                 onChange={(e) => setF({ ...f, web: e.target.value })} />
        </label>
      </div>

      <label className="flex items-start gap-3">
        <input type="checkbox" checked={publicar} className="mt-1"
               onChange={(e) => setPublicar(e.target.checked)} />
        <span style={{ color: "var(--text-body)" }}>
          Ya chequeé el alias y el titular: publicar ahora.
          <span className="block text-sm" style={{ color: "var(--text-muted)" }}>
            Queda registrado que la aprobaste vos.
          </span>
        </span>
      </label>

      {error && <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary btn-md"
                disabled={estado === "enviando"}>
          {estado === "enviando" ? "Un momento…" : publicar ? "Cargar y publicar" : "Cargar"}
        </button>
        <button type="button" className="btn btn-ghost btn-md"
                onClick={() => setAbierto(false)}>
          Cerrar
        </button>
      </div>
    </form>
  );
}

interface Validador {
  user_id: string;
  correo: string;
  provincias: string[];
  nombre_publico: string | null;
  enlace: string | null;
}

export function Validadores({ db }: { db: SupabaseClient }) {
  const [visible, setVisible] = useState(false);
  const [lista, setLista] = useState<Validador[]>([]);
  const [sugeridas, setSugeridas] = useState<string[]>([]);
  const [correo, setCorreo] = useState("");
  const [nombre, setNombre] = useState("");
  const [enlace, setEnlace] = useState("");
  const [elegidas, setElegidas] = useState<string[]>([]);
  const [aviso, setAviso] = useState<{ tono: "ok" | "error"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    const [{ data: sa }, { data: val }, { data: abiertas }] = await Promise.all([
      db.from("super_admins").select("user_id").limit(1),
      db.rpc("listar_validadores"),
      db.from("tenants").select("provinces").is("closed_at", null),
    ]);
    setVisible((sa ?? []).length > 0);
    setLista((val ?? []) as Validador[]);
    // Las provincias de las campañas abiertas van primero: son las que
    // casi siempre se quieren asignar.
    const provs = [
      ...new Set((abiertas ?? []).flatMap((t) => (t.provinces ?? []) as string[])),
    ];
    setSugeridas(provs);
    setElegidas((antes) => (antes.length ? antes : provs));
  }, [db]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function designar(e: React.FormEvent) {
    e.preventDefault();
    if (!elegidas.length) {
      return setAviso({ tono: "error", texto: "Elegí al menos una provincia." });
    }
    // Acepta «@usuario» de Instagram o una dirección con o sin https.
    const crudo = enlace.trim();
    const url = !crudo
      ? null
      : crudo.startsWith("@")
        ? `https://instagram.com/${crudo.slice(1)}`
        : /^https?:\/\//i.test(crudo)
          ? crudo
          : `https://${crudo}`;
    setOcupado(true);
    setAviso(null);
    const { data, error } = await db.rpc("designar_validador", {
      correo,
      provincias: elegidas,
      nombre_publico: nombre,
      enlace: url,
    });
    setOcupado(false);
    if (error) {
      setAviso({ tono: "error", texto: "No se pudo. Revisá tu sesión." });
    } else if (data === "sin_cuenta") {
      setAviso({
        tono: "error",
        texto: `${correo} todavía no tiene cuenta. Pedile que entre una vez a /admin con ese correo y volvé a intentarlo.`,
      });
    } else {
      setAviso({ tono: "ok", texto: `${correo} ya puede cargar y aprobar organizaciones.` });
      setCorreo("");
      setNombre("");
      setEnlace("");
      void cargar();
    }
  }

  async function quitar(v: Validador) {
    setOcupado(true);
    await db.rpc("quitar_validador", { quien: v.user_id });
    setOcupado(false);
    void cargar();
  }

  if (!visible) return null;

  const opciones = [
    ...sugeridas,
    ...PROVINCIAS.filter((p) => !sugeridas.includes(p)),
  ];

  return (
    <section className="flex flex-col gap-4">
      <div>
        <p className="eyebrow">Administración de la plataforma</p>
        <h2 className="heading-3 mt-2">Validadores</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
          Personas de confianza que cargan y aprueban organizaciones en sus
          provincias. Todo lo que aprueban queda a su nombre.
        </p>
      </div>

      {lista.length > 0 && (
        <ul className="flex flex-col gap-2">
          {lista.map((v) => (
            <li key={v.user_id}
                className="card flex items-center justify-between gap-4"
                style={{ padding: "12px 16px" }}>
              <span className="min-w-0">
                <span className="block truncate" style={{ color: "var(--text-strong)" }}>
                  {v.nombre_publico ?? "Sin nombre público"}
                </span>
                <span className="block truncate text-sm" style={{ color: "var(--text-muted)" }}>
                  {v.correo}
                  {v.enlace && ` · ${v.enlace.replace(/^https?:\/\//, "")}`}
                </span>
                <span className="text-sm" style={{ color: "var(--text-muted)" }}>
                  {v.provincias.join(", ")}
                </span>
              </span>
              <button type="button" className="btn btn-ghost btn-sm shrink-0"
                      disabled={ocupado} onClick={() => quitar(v)}>
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={designar} className="card flex flex-col gap-4">
        <label className="flex flex-col gap-2">
          <span className="metric-label">Correo de la persona</span>
          <input type="email" required value={correo} style={campo}
                 onChange={(e) => setCorreo(e.target.value)} />
        </label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className="metric-label">Nombre público</span>
            <input required minLength={2} maxLength={80} value={nombre} style={campo}
                   placeholder="Defensa Civil de Formosa"
                   onChange={(e) => setNombre(e.target.value)} />
          </label>
          <label className="flex flex-col gap-2">
            <span className="metric-label">Red o sitio para constatar</span>
            <input value={enlace} style={campo} placeholder="@usuario o https://"
                   onChange={(e) => setEnlace(e.target.value)} />
          </label>
        </div>
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Así va a figurar en el sitio: «Validada por…». Institución o persona;
          el correo nunca se muestra.
        </p>
        <fieldset className="flex flex-col gap-2">
          <legend className="metric-label">Provincias</legend>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            {opciones.map((p) => (
              <label key={p} className="flex items-center gap-2 text-sm"
                     style={{ color: "var(--text-body)" }}>
                <input
                  type="checkbox"
                  checked={elegidas.includes(p)}
                  onChange={(e) =>
                    setElegidas(
                      e.target.checked
                        ? [...elegidas, p]
                        : elegidas.filter((x) => x !== p),
                    )
                  }
                />
                {p}
              </label>
            ))}
          </div>
        </fieldset>
        {aviso && (
          <p className="text-sm"
             style={{ color: aviso.tono === "ok" ? "var(--text-strong)" : "var(--danger)" }}>
            {aviso.texto}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-md self-start" disabled={ocupado}>
          Dar acceso
        </button>
      </form>
    </section>
  );
}
