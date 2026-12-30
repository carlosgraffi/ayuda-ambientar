import type { Metadata } from "next";
import { ArrowRight, Droplet, Flame, Wind } from "lucide-react";
import { brand } from "@/lib/brand";
import {
  enCurso,
  estaCerrada,
  ordenar,
  type DisasterType,
  type Tenant,
} from "@/lib/tenants";
import { getTenants } from "@/lib/content";
import { instancePath } from "@/lib/urls";
import { num, relativeTime } from "@/lib/format";
import { TopBar } from "@/components/site/TopBar";
import { LatentNotice } from "@/components/site/LatentNotice";

/**
 * La portada de la plataforma: qué emergencias hay relevadas y cuántas
 * organizaciones tiene cada una.
 *
 * Vive en `ayuda.ambient.ar`. En un dominio propio como ayudapatagonia.ar
 * esta ruta no se ve nunca: el borde reescribe `/` a su instancia (ver
 * `functions/_middleware.ts`).
 */

export const metadata: Metadata = {
  title: `${brand.name} · ¿Cómo ayudar ante una catástrofe?`,
  description: brand.description,
  alternates: { canonical: `${brand.url}/` },
};

const ICONO: Record<DisasterType, typeof Flame> = {
  fuego: Flame,
  agua: Droplet,
  viento: Wind,
};

const ESTADO: Record<Tenant["emergencyStatus"], string> = {
  activa: "Emergencia activa",
  contencion: "En contención",
  recuperacion: "En recuperación",
  latente: "Sin emergencia activa",
};

function TarjetaInstancia({ t }: { t: Tenant }) {
  const Icono = ICONO[t.disasterType];
  return (
    <li
      data-disaster={t.disasterType}
      className="card card-hover flex h-full flex-col gap-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {/* El año adelante: una colecta de 2025 y una de ahora no
              pueden verse igual. */}
          <p className="eyebrow" style={{ color: "var(--text-faint)" }}>
            {t.year} · {estaCerrada(t) ? "Campaña cerrada" : ESTADO[t.emergencyStatus]}
          </p>
          <div className="mt-1.5 flex items-start gap-3">
            <Icono
              size={24}
              strokeWidth={1.75}
              aria-hidden
              style={{ color: "var(--accent-600)", marginTop: 2 }}
            />
            <h3 className="heading-3">{t.name}</h3>
          </div>
        </div>
        {enCurso(t) && (
          <span className="badge badge-accent shrink-0">En curso</span>
        )}
        {estaCerrada(t) && (
          <span className="badge badge-outline shrink-0">Cerrada</span>
        )}
      </div>

      <div className="metric metric-md">
        <p className="metric-label">Organizaciones</p>
        <p className="metric-value">{num(t.organizations.length)}</p>
        <p className="metric-sub">
          {t.organizations.length === 0 && !estaCerrada(t) ? (
            // Recién abierta: cero no es "nadie ayuda", es "todavía no
            // terminamos de chequear".
            <>en verificación · relevado {relativeTime(t.lastReviewed)}</>
          ) : (
            <>
              con sus datos chequeados a mano, revisados{" "}
              {relativeTime(t.lastReviewed)}
            </>
          )}
        </p>
      </div>

      <p className="grow" style={{ color: "var(--text-muted)" }}>
        {t.lead}
      </p>

      <a
        href={instancePath(t)}
        className={`btn btn-md self-start ${
          estaCerrada(t) ? "btn-secondary" : "btn-primary"
        }`}
      >
        {estaCerrada(t) ? "Ver el resumen" : "Ver cómo ayudar"}
        <ArrowRight size={17} strokeWidth={1.75} aria-hidden />
      </a>
    </li>
  );
}

function Grupo({
  titulo,
  nota,
  instancias,
}: {
  titulo: string;
  nota?: string;
  instancias: Tenant[];
}) {
  if (!instancias.length) return null;
  return (
    <div className="mb-12 last:mb-0">
      <div className="section-head">
        <p className="eyebrow">{titulo}</p>
        {nota && (
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            {nota}
          </p>
        )}
      </div>
      <ul className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        {instancias.map((t) => (
          <TarjetaInstancia key={t.slug} t={t} />
        ))}
      </ul>
    </div>
  );
}

export default async function Page() {
  const instancias = ordenar(await getTenants());
  const activas = instancias.filter(enCurso);
  const abiertas = instancias.filter((t) => !enCurso(t) && !estaCerrada(t));
  const cerradas = instancias.filter(estaCerrada);
  // Modo latente: no hay nada abierto. Ver LatentNotice.
  const latente = activas.length === 0 && abiertas.length === 0;

  return (
    <>
      <TopBar />

      <main id="contenido">
        <section className="container section-tight">
          <p className="eyebrow">{brand.tagline}</p>
          <h1 className="display-1 mt-4 max-w-[16ch]">
            ¿Cómo <b>ayudar</b> ante una catástrofe?
          </h1>
          <p className="lead mt-5">{brand.description}</p>
          {/* Sin campaña abierta, la acción que más rinde es que las
              organizaciones se pre-registren antes de la temporada. */}
          {latente && (
            <div
              className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3"
              style={{
                background: "var(--cta-soft)",
                borderRadius: "var(--r-card-inner)",
                padding: "var(--sp-4) var(--sp-5)",
              }}
            >
              <a href="/registrarse/" className="btn btn-cta btn-md">
                Pre-registrá tu organización
                <ArrowRight size={17} strokeWidth={1.75} aria-hidden />
              </a>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                La temporada 2026–2027 se prepara ahora: cinco minutos hoy y
                tus datos quedan verificados para cuando hagan falta.
              </p>
            </div>
          )}
        </section>

        {latente && (
          <section className="section-subtle">
            <div className="container section-tight">
              <LatentNotice />
            </div>
          </section>
        )}

        <section className="section-subtle">
          <div className="container section-tight">
            <Grupo titulo="Ocurriendo ahora" instancias={activas} />
            <Grupo
              titulo="Abiertas"
              nota="La emergencia pasó, pero la reconstrucción sigue: estas organizaciones continúan recibiendo aportes."
              instancias={abiertas}
            />
            <Grupo
              titulo="Campañas cerradas"
              nota={
                latente
                  ? undefined
                  : "Quedan publicadas como registro. Ya no verificamos que esas cuentas sigan activas, así que no invitan a transferir."
              }
              instancias={cerradas}
            />
          </div>
        </section>

        <section className="container section-tight">
          <div className="container-text flex flex-col gap-4">
            <p className="eyebrow">Cómo funciona</p>
            <ol
              className="flex flex-col gap-2"
              style={{ color: "var(--text-body)", paddingLeft: "1.2em", listStyle: "decimal" }}
            >
              <li>
                <b>Una campaña es una catástrofe.</b> Una inundación, un
                incendio: cada una tiene su página.
              </li>
              <li>
                <b>Cada campaña reúne organizaciones</b> que están ayudando
                en el lugar.
              </li>
              <li>
                <b>Cada organización está verificada.</b> Ves quién la validó
                y a nombre de quién está la cuenta.
              </li>
              <li>
                <b>Donás directo.</b> Copiás el alias y transferís: la plata
                no pasa por nosotros.
              </li>
            </ol>

            <p className="eyebrow mt-6">Sobre esto</p>
            <h2 className="heading-2">
              No centralizamos donaciones. Centralizamos <b>a quién donar</b>.
            </h2>
            <p style={{ color: "var(--text-muted)" }}>
              Ante una catástrofe, la única forma de juntar fondos suele ser
              compartir alias de transferencia por historias de Instagram.
              Eso se pierde en un día, no se puede verificar y abre la puerta
              al fraude. Acá están todos juntos, con el titular de cada
              cuenta a la vista — y la transferencia va directo a la
              organización, sin pasar por ningún lado.
            </p>
            <p style={{ color: "var(--text-muted)" }}>
              Si estás organizando la respuesta a una catástrofe y te sirve
              una campaña, <a href="/solicitar-instancia/">te la abrimos</a>.
              Es 100% gratis: los costos de mantenimiento los cubren{" "}
              {brand.parentOrg.lab} y {brand.parentOrg.name}. Si querés
              contribuir a que este proyecto siga activo, podés hacerlo{" "}
              <a href="/aportar/">acá</a>.
            </p>
          </div>
        </section>

        <footer className="section-subtle">
          <div
            className="container flex flex-col gap-4"
            style={{ paddingBlock: "var(--sp-12)" }}
          >
            <p className="brand brand-sm">
              <b>{brand.productName}</b>
              <span style={{ color: "var(--text-faint)" }}>
                {brand.platformSuffix}
              </span>
            </p>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              Un proyecto de{" "}
              <a href={brand.parentOrg.url} target="_blank" rel="noopener noreferrer">
                {brand.parentOrg.name}
              </a>{" "}
              en el laboratorio{" "}
              <a href={brand.parentOrg.labUrl} target="_blank" rel="noopener noreferrer">
                {brand.parentOrg.lab}
              </a>{" "}
              · <a href={`mailto:${brand.contactEmail}`}>{brand.contactEmail}</a>
            </p>
          </div>
        </footer>
      </main>
    </>
  );
}
