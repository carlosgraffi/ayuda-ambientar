"use client";

import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Segundo factor: un código de la app de autenticación además de la
 * contraseña o el enlace.
 *
 * Son dos piezas. `PuertaSegundoFactor` se pone delante del panel: si la
 * cuenta tiene un factor y esta sesión todavía no lo pasó, pide el código
 * antes de mostrar nada. `Seguridad` es la tarjeta donde se configura y
 * donde quien administra la plataforma lo vuelve obligatorio.
 *
 * Nada de esto es la protección: la protección está en la base, que no
 * reconoce los roles de equipo sin una sesión `aal2` cuando el interruptor
 * está prendido. Esto es sólo cómo se llega a tener esa sesión.
 */

const campo = {
  background: "var(--surface-card)",
  border: "1px solid var(--border-hairline)",
  borderRadius: "var(--r-field)",
  color: "var(--text-strong)",
  minHeight: "var(--touch-min)",
  padding: "10px 14px",
  width: "100%",
  maxWidth: 220,
  letterSpacing: "0.2em",
} as const;

function CampoCodigo({
  valor,
  onChange,
}: {
  valor: string;
  onChange: (v: string) => void;
}) {
  return (
    <input
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]{6}"
      maxLength={6}
      required
      autoFocus
      aria-label="Código de 6 dígitos"
      placeholder="000000"
      value={valor}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
      style={campo}
    />
  );
}

export function PuertaSegundoFactor({
  db,
  children,
}: {
  db: SupabaseClient;
  children: React.ReactNode;
}) {
  const [estado, setEstado] = useState<"viendo" | "pedir" | "pasa">("viendo");
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    void db.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data }) => {
      setEstado(
        data?.nextLevel === "aal2" && data.currentLevel !== "aal2"
          ? "pedir"
          : "pasa",
      );
    });
  }, [db]);

  async function verificar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    const { data } = await db.auth.mfa.listFactors();
    const factor = data?.totp?.[0];
    if (!factor) {
      setEstado("pasa");
      return;
    }
    const { error } = await db.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code: codigo,
    });
    setEnviando(false);
    if (error) {
      setCodigo("");
      setError("Ese código no es válido. Probá con el siguiente.");
    } else {
      setEstado("pasa");
    }
  }

  if (estado === "viendo") return null;
  if (estado === "pasa") return <>{children}</>;

  return (
    <form onSubmit={verificar} className="card flex flex-col gap-4">
      <div>
        <p className="eyebrow">Segundo factor</p>
        <h1 className="heading-2 mt-2">Ingresá el código</h1>
      </div>
      <p style={{ color: "var(--text-muted)" }}>
        Abrí tu app de autenticación y copiá los 6 dígitos.
      </p>
      <CampoCodigo valor={codigo} onChange={setCodigo} />
      {error && (
        <p className="text-sm" style={{ color: "var(--danger)" }}>
          {error}
        </p>
      )}
      <button
        type="submit"
        className="btn btn-primary btn-md self-start"
        disabled={enviando || codigo.length !== 6}
      >
        {enviando ? "Un momento…" : "Entrar"}
      </button>
    </form>
  );
}

type Alta = { id: string; qr: string; secreto: string };

export function Seguridad({ db }: { db: SupabaseClient }) {
  const [activo, setActivo] = useState<boolean | null>(null);
  const [sesionFuerte, setSesionFuerte] = useState(false);
  const [deEquipo, setDeEquipo] = useState(false);
  const [superadmin, setSuperadmin] = useState(false);
  const [exigido, setExigido] = useState(false);
  const [alta, setAlta] = useState<Alta | null>(null);
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    const [factores, nivel, sa, mod, mem, seg] = await Promise.all([
      db.auth.mfa.listFactors(),
      db.auth.mfa.getAuthenticatorAssuranceLevel(),
      // Cada quien ve sólo su propia fila: una respuesta no vacía es el rol.
      db.from("super_admins").select("user_id").limit(1),
      db.from("moderator_regions").select("user_id").limit(1),
      db.from("memberships").select("role").in("role", ["admin", "editor"]).limit(1),
      db.from("seguridad").select("exigir_segundo_factor").eq("id", 1).maybeSingle(),
    ]);
    const esSuper = (sa.data ?? []).length > 0;
    setActivo((factores.data?.totp ?? []).length > 0);
    setSesionFuerte(nivel.data?.currentLevel === "aal2");
    setSuperadmin(esSuper);
    setDeEquipo(
      esSuper || (mod.data ?? []).length > 0 || (mem.data ?? []).length > 0,
    );
    setExigido(Boolean(seg.data?.exigir_segundo_factor));
  }, [db]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function empezar() {
    setOcupado(true);
    setError(null);
    // Un intento anterior que quedó a medias ocupa el nombre: se limpia.
    const { data: previos } = await db.auth.mfa.listFactors();
    for (const f of previos?.all ?? []) {
      if (f.status === "unverified") await db.auth.mfa.unenroll({ factorId: f.id });
    }
    const { data, error } = await db.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `Panel ${new Date().toISOString().slice(0, 10)}`,
    });
    setOcupado(false);
    if (error || !data) {
      setError(
        "No se pudo empezar. Revisá que el segundo factor esté habilitado en Supabase.",
      );
      return;
    }
    setAlta({ id: data.id, qr: data.totp.qr_code, secreto: data.totp.secret });
  }

  async function confirmar(e: React.FormEvent) {
    e.preventDefault();
    if (!alta) return;
    setOcupado(true);
    setError(null);
    const { error } = await db.auth.mfa.challengeAndVerify({
      factorId: alta.id,
      code: codigo,
    });
    setOcupado(false);
    if (error) {
      setCodigo("");
      setError("Ese código no es válido. Probá con el siguiente.");
      return;
    }
    setAlta(null);
    setCodigo("");
    // Con la sesión ya fuerte, lo que la base escondía ahora aparece.
    window.location.reload();
  }

  async function alternarExigencia() {
    setOcupado(true);
    setError(null);
    const { error } = await db
      .from("seguridad")
      .update({ exigir_segundo_factor: !exigido, updated_at: new Date().toISOString() })
      .eq("id", 1);
    setOcupado(false);
    if (error) setError("No se pudo cambiar.");
    else void cargar();
  }

  if (activo === null) return null;

  const bloqueado = exigido && deEquipo && !sesionFuerte;

  return (
    <section
      className="card flex flex-col gap-4"
      style={bloqueado ? { borderColor: "var(--danger)" } : undefined}
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="heading-3">Seguridad de tu cuenta</h2>
        <span className={`badge ${activo ? "badge-accent" : "badge-outline"}`}>
          {activo ? "Segundo factor activo" : "Sin segundo factor"}
        </span>
      </div>

      {bloqueado && (
        <p style={{ color: "var(--text-strong)" }}>
          El equipo necesita segundo factor. Hasta que lo actives no vas a ver
          ni poder editar nada.
        </p>
      )}

      {!activo && !alta && (
        <>
          <p style={{ color: "var(--text-muted)" }}>
            Un código de tu teléfono además de la contraseña. Si te roban la
            clave, no alcanza para entrar.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-md self-start"
            onClick={empezar}
            disabled={ocupado}
          >
            Activar
          </button>
        </>
      )}

      {alta && (
        <form onSubmit={confirmar} className="flex flex-col gap-4">
          <p style={{ color: "var(--text-muted)" }}>
            Escaneá el código con tu app de autenticación y escribí los 6
            dígitos que te muestra.
          </p>
          {/* El QR llega como SVG en una URL de datos; fondo blanco para que
              se lea también en tema oscuro. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={alta.qr}
            alt="Código QR para la app de autenticación"
            width={180}
            height={180}
            style={{ background: "#fff", padding: 8, borderRadius: 8 }}
          />
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            ¿No podés escanear? Cargá esta clave a mano:{" "}
            <code style={{ wordBreak: "break-all" }}>{alta.secreto}</code>
          </p>
          <CampoCodigo valor={codigo} onChange={setCodigo} />
          <button
            type="submit"
            className="btn btn-primary btn-md self-start"
            disabled={ocupado || codigo.length !== 6}
          >
            Confirmar
          </button>
        </form>
      )}

      {superadmin && activo && sesionFuerte && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 pt-4"
          style={{ borderTop: "1px solid var(--border-hairline)" }}
        >
          <p className="text-sm" style={{ color: "var(--text-muted)", maxWidth: 460 }}>
            {exigido
              ? "Es obligatorio para quien administra, modera o edita."
              : "Todavía es opcional. Antes de exigirlo, avisale al equipo que lo active."}
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={alternarExigencia}
            disabled={ocupado}
          >
            {exigido ? "Dejar de exigirlo" : "Exigirlo al equipo"}
          </button>
        </div>
      )}

      {error && (
        <p className="text-sm" style={{ color: "var(--danger)" }}>
          {error}
        </p>
      )}
    </section>
  );
}
