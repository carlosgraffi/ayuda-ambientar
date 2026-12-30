import Image from "next/image";
import { brand } from "@/lib/brand";
import {
  FOCOS_ACTIVOS,
  REGION_BBOX,
  SITUACION,
  SITUATION_HEADING,
  edicionVigente,
  estaCerrada,
  type Tenant,
} from "@/lib/tenants";
import { fullDate, relativeTime } from "@/lib/format";
import { TopBar } from "./TopBar";
import { HotspotList } from "./HotspotList";
import { OrgList } from "./OrgList";
import { CampaignList } from "./CampaignList";
import { Disclaimer } from "./Disclaimer";
import { FiresMapPanel } from "./FiresMapPanel";
import { ClosedNotice } from "./ClosedNotice";
import { CampaignResultsPanel } from "./CampaignResultsPanel";
import { RiskPanel } from "./RiskPanel";
import { AffectedMapPanel } from "./AffectedMapPanel";
import { AffectedList, AffectedTotal } from "./AffectedList";
import { SegunAncho } from "./SegunAncho";

/**
 * La página de una instancia. La misma para todas: lo que cambia son los
 * datos y `data-disaster`, que selecciona la paleta funcional.
 *
 * Antes esto era `FireBrigadesApp.tsx`, 55 KB en un solo archivo con los
 * focos, las hectáreas y los textos escritos a mano dentro del JSX — o sea
 * que una segunda catástrofe significaba copiar el archivo entero.
 */

/** El gesto de la marca: titular liviano con UNA palabra en 800. */
function Headline({ text }: { text: string }) {
  const partes = text.split(/\*\*(.+?)\*\*/g);
  return (
    <>
      {partes.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))}
    </>
  );
}

export function InstancePage({ tenant }: { tenant: Tenant }) {
  const {
    headline,
    lead,
    hero,
    hotspots,
    campaigns,
    organizations,
    lastReviewed,
    shortName,
  } = tenant;

  const cerrada = estaCerrada(tenant);
  const vigente = cerrada ? edicionVigente(tenant.campaign) : undefined;
  // Localidades afectadas relevadas a mano. Hoy sólo las campañas de agua.
  const situacion = SITUACION[tenant.campaign];
  const sinOrganizaciones = organizations.length === 0 && !cerrada;

  const donarPrimero = !cerrada && organizations.length > 0;

  const situacionBloque = (
        <section id="situacion" className="container section-tight" style={{ scrollMarginTop: 72 }}>
          <div className="section-head">
            <p className="eyebrow">Situación</p>
            <h2 className="heading-2">
              {SITUATION_HEADING[tenant.disasterType]}
            </h2>
            <p className="lead">
              {lead} Último relevamiento{" "}
              <time dateTime={lastReviewed} title={fullDate(lastReviewed)}>
                {relativeTime(lastReviewed)}
              </time>
              .
            </p>
          </div>

          {situacion && !donarPrimero && (
            <div className="flex flex-col gap-10">
              {!cerrada && <AffectedMapPanel places={situacion.places} />}
              <AffectedList situacion={situacion} />
            </div>
          )}
          {/* Con las organizaciones arriba, el total y el mapa ya están en
              el encabezado; acá queda el detalle. En el teléfono el mapa
              vive acá, porque arriba no entra. */}
          {situacion && donarPrimero && (
            <div className="flex flex-col gap-10">
              <SegunAncho cuando="angosto">
                <AffectedMapPanel places={situacion.places} />
              </SegunAncho>
              <AffectedList situacion={situacion} sinTotal />
            </div>
          )}

          {/* Un mapa de focos ACTIVOS en una campaña cerrada mostraría el
              fuego de hoy junto a datos de otro año. Y una campaña sin
              recuadro en regions.json directamente no tiene mapa: mejor
              ninguno que uno del lugar equivocado. Y sólo si la campaña
              está en focos-activos.json: sin incendio abierto, no hay
              mapa de focos ni pedido a la NASA. */}
          {!cerrada &&
            FOCOS_ACTIVOS.includes(tenant.campaign) &&
            REGION_BBOX[tenant.campaign] && (
            <div className={hotspots.length ? "mb-10" : ""}>
              <FiresMapPanel
                slug={tenant.campaign}
                bbox={REGION_BBOX[tenant.campaign]}
              />
            </div>
          )}

          {hotspots.length > 0 && <HotspotList hotspots={hotspots} />}
        </section>
  );

  const ayuda = (
        <section className="section-subtle">
          <div
            className="container section-tight"
            style={donarPrimero ? { paddingTop: "var(--sp-6)" } : undefined}
          >
            <div
              className="section-head"
              style={donarPrimero ? { marginBottom: "var(--sp-4)" } : undefined}
            >
              <p className="eyebrow">Cómo ayudar</p>
              <h2 className="heading-2">Organizaciones que reciben donaciones</h2>
              {/* Con la lista arriba de todo, la bajada sobra: cada renglón
                  de más aleja la primera tarjeta. */}
              {!donarPrimero && (
                <p className="lead">
                  {sinOrganizaciones
                    ? "Las estamos chequeando una por una. No publicamos ningún alias sin verificar."
                    : "Cada tarjeta muestra qué hacen y quién recibe la transferencia, antes de pedirte nada."}
                </p>
              )}
            </div>

            {sinOrganizaciones ? (
              /* Una campaña recién abierta no tiene a nadie verificado
                 todavía. Se dice, y se abre la puerta: una lista vacía con
                 filtros parece un sitio roto. */
              <div
                className="card flex flex-col items-start gap-4"
                style={{ background: "var(--cta-soft)", borderColor: "var(--cta-border)" }}
              >
                <h3 className="heading-3">Todavía no hay organizaciones publicadas.</h3>
                <p style={{ color: "var(--text-muted)" }}>
                  Si tu organización está recibiendo ayuda para {shortName},
                  registrala: lleva cinco minutos y es gratis.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <a href="/registrarse/" className="btn btn-cta btn-md">
                    Registrar una organización
                  </a>
                  <a
                    href={`mailto:${brand.contactEmail}?subject=${encodeURIComponent(`Colecta para ${shortName}`)}`}
                    className="btn btn-secondary btn-md"
                  >
                    Avisar de una colecta
                  </a>
                </div>
              </div>
            ) : (
              <>
                <OrgList
                  organizations={organizations}
                  tenantSlug={tenant.slug}
                  closed={cerrada}
                />

                <div className="mt-6">
                  <Disclaimer />
                </div>
              </>
            )}
          </div>
        </section>
  );

  return (
    // El tipo de desastre vive acá y no en <html>: es lo que permite que
    // un mismo deploy sirva una instancia de fuego y una de agua.
    // `data-campana` es de donde la medición saca la campaña (lib/medir.ts).
    <div data-disaster={tenant.disasterType} data-campana={tenant.slug}>
      <TopBar lastReviewed={lastReviewed} />

      <main id="contenido">
        {cerrada && (
          <div className="container" style={{ paddingTop: "var(--sp-6)" }}>
            <ClosedNotice tenant={tenant} vigente={vigente} />
          </div>
        )}

        <section className="container" style={{ paddingTop: "var(--sp-6)" }}>
          {hero ? (
            /* Cuando hay foto, la página se compromete con ella: degradado
               real y texto blanco encima. Sin vidrio — no hay nada detrás
               que desenfocar. */
            <div className="relative overflow-hidden rounded-[var(--r-card)]">
              <Image
                src={hero.src}
                alt=""
                width={hero.width}
                height={hero.height}
                priority
                className="h-72 w-full object-cover md:h-80"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(to top, rgba(7,16,12,.94) 10%, rgba(7,16,12,.72) 55%, rgba(7,16,12,.3) 100%)",
                }}
              />
              <div className="absolute inset-x-0 bottom-0 p-6 md:p-10">
                <p className="eyebrow" style={{ color: "rgba(255,255,255,.72)" }}>
                  {shortName} · {tenant.year} · chequeado a mano
                </p>
                <h1 className="display-2 mt-3 max-w-[18ch]" style={{ color: "#fff" }}>
                  <Headline text={headline} />
                </h1>
              </div>
            </div>
          ) : (
            /* Sin foto, héroe tipográfico. No se inventa una imagen de
               archivo para una catástrofe. */
            /* Con organizaciones publicadas, el título y el total van a la
               izquierda y el mapa a la derecha. En el teléfono queda sólo
               el total: el mapa vive más abajo, con el detalle. */
            <div
              className={
                donarPrimero && situacion
                  ? "grid grid-cols-1 items-center gap-8 pt-4 pb-2 md:grid-cols-2"
                  : "pt-4 pb-2"
              }
            >
              <div className="flex flex-col items-start">
                <p className="eyebrow">
                  {shortName} · {tenant.year} · chequeado a mano
                </p>
                <h1 className="display-2 mt-3 max-w-[18ch]">
                  <Headline text={headline} />
                </h1>
                {donarPrimero && situacion && (
                  <>
                    <div className="mt-6">
                      <AffectedTotal situacion={situacion} />
                    </div>
                    <a href="#situacion" className="mt-4 text-sm">
                      <span className="md:hidden">Ver el mapa y el detalle ↓</span>
                      <span className="hidden md:inline">
                        Ver el detalle por provincia ↓
                      </span>
                    </a>
                  </>
                )}
              </div>
              {donarPrimero && situacion && (
                <SegunAncho cuando="ancho">
                  <AffectedMapPanel places={situacion.places} />
                </SegunAncho>
              )}
            </div>
          )}
        </section>

        {/* Con organizaciones publicadas y la campaña abierta, donar va
            primero: es a lo que viene la gente. El mapa queda abajo. */}
        {donarPrimero && ayuda}
        {situacionBloque}
        {/* Antes del fuego. Se muestra siempre, también con la campaña
            cerrada: el riesgo del año que viene no depende de si la
            colecta del año pasado sigue abierta. */}
        {tenant.disasterType === "fuego" && (
        <section className="section-subtle">
          <div className="container section-tight">
            <div className="section-head">
              <p className="eyebrow">Antes del fuego</p>
              <h2 className="heading-2">Cómo está la zona hoy</h2>
              <p className="lead">
                Alertas oficiales y condiciones en {shortName}, al momento de
                publicar esta página.
              </p>
            </div>
            <RiskPanel campaign={tenant.campaign} />
          </div>
        </section>
        )}

        {!donarPrimero && ayuda}

        {campaigns.length > 0 && (
          <section className="container section-tight">
            <div className="section-head">
              <p className="eyebrow">También podés</p>
              <h2 className="heading-2">Campañas y fuentes</h2>
              <p className="lead">
                Colectas de otras plataformas y repositorios que siguen la
                situación de cerca.
              </p>
            </div>
            <CampaignList campaigns={campaigns} />
          </section>
        )}

        {cerrada && <CampaignResultsPanel tenant={tenant} />}

        <footer className="section-subtle">
          <div
            className="container flex flex-col gap-4"
            style={{ paddingBlock: "var(--sp-12)" }}
          >
            <a className="brand brand-sm" href={brand.url}>
              <b>{brand.productName}</b>
              <span style={{ color: "var(--text-faint)" }}>
                {brand.platformSuffix}
              </span>
            </a>
            <p className="max-w-[60ch] text-sm" style={{ color: "var(--text-muted)" }}>
              {brand.description}
            </p>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              Un proyecto de{" "}
              <a href={brand.parentOrg.url} target="_blank" rel="noopener noreferrer">
                {brand.parentOrg.name}
              </a>{" "}
              · <a href={`mailto:${brand.contactEmail}`}>{brand.contactEmail}</a>
            </p>
            <p className="eyebrow" style={{ color: "var(--text-faint)" }}>
              {shortName} {tenant.year} · Revisado{" "}
              <time dateTime={lastReviewed}>{relativeTime(lastReviewed)}</time>
            </p>
          </div>
        </footer>
      </main>
    </div>
  );
}
