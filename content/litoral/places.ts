import type { AffectedPlace, PlaceSource, ProvinceTotal } from "@/lib/types";

/**
 * Localidades afectadas por las crecidas de diciembre de 2026 en el
 * Litoral y el noreste.
 *
 * Cada dato va tal como lo publicó su fuente, con la fecha. No hay cifra
 * propia ni índice calculado: si una nota no dio un número, acá no hay
 * número. Las coordenadas son los centroides de Georef (datos.gob.ar).
 *
 * `evacuados` significa que una fuente reportó gente fuera de su casa en
 * esa localidad. `alerta`, que el río está sobre la cota de evacuación o
 * cerca, sin que la fuente dé evacuados ahí. No es una escala de gravedad.
 */

export const sources: Record<string, PlaceSource> = {
  infobae: {
    name: "Infobae",
    date: "2026-12-27",
    url: "https://www.infobae.com/sociedad/2026/12/27/miles-de-evacuados-70-ciudades-afectadas-y-el-agua-que-sigue-subiendo-la-situacion-de-las-provincias-por-el-nino/",
  },
  perfil: {
    name: "Perfil",
    date: "2026-12-29",
    url: "https://www.perfil.com/sociedad/inundaciones-en-el-litoral-mas-de-20.000-personas-desplazadas-localidades-bajo-agua-y-rios-en-niveles-historicos-adq9s4X63M4m",
  },
  tribuno: {
    name: "El Tribuno",
    date: "2026-12-29",
    url: "https://www.eltribuno.com/nacionales/2026-12-29-19-29-0-inundaciones-en-el-litoral-mas-de-20-000-personas-debieron-abandonar-sus-hogares-y-se-esperan-nuevas-tormentas",
  },
  epoca: {
    name: "Diario Época",
    date: "2026-12-29",
    url: "https://www.diarioepoca.com/1398647-ya-hay-mas-de-20000-personas-evacuadas-por-las-inundaciones",
  },
};

const { infobae, perfil, tribuno, epoca } = sources;

export const places: AffectedPlace[] = [
  // Formosa
  {
    name: "Clorinda",
    province: "Formosa",
    river: "Paraguay",
    lat: -25.2861,
    lon: -57.7224,
    level: "evacuados",
    facts: [
      { text: "1.233 familias evacuadas, sin contar autoevacuados", source: infobae },
      { text: "Río en 9,66 m, 3,66 m sobre la cota de evacuación", source: perfil },
    ],
  },
  {
    name: "Formosa",
    province: "Formosa",
    river: "Paraguay",
    lat: -26.185,
    lon: -58.1749,
    level: "alerta",
    facts: [{ text: "Río en 10,45 m, sobre la cota de evacuación", source: perfil }],
  },
  {
    name: "Herradura",
    province: "Formosa",
    river: "Paraguay",
    lat: -26.4898,
    lon: -58.3116,
    level: "evacuados",
    facts: [
      { text: "Más de 400 familias salieron de sus casas", source: tribuno },
    ],
  },

  // Chaco
  {
    name: "Puerto Vilelas",
    province: "Chaco",
    lat: -27.5108,
    lon: -58.9417,
    level: "evacuados",
    facts: [{ text: "1.281 evacuados y 326 autoevacuados", source: infobae }],
  },
  {
    name: "Barranqueras",
    province: "Chaco",
    river: "Paraná",
    lat: -27.4851,
    lon: -58.9307,
    level: "alerta",
    facts: [
      { text: "Río en 8,07 m", source: tribuno },
      { text: "1,54 m sobre el nivel de evacuación", source: epoca },
    ],
  },
  {
    name: "Las Palmas",
    province: "Chaco",
    river: "Paraguay",
    lat: -27.0488,
    lon: -58.6824,
    level: "alerta",
    facts: [{ text: "Río en más de 8,84 m", source: perfil }],
  },
  {
    name: "Isla del Cerrito",
    province: "Chaco",
    river: "Paraná y Paraguay",
    lat: -27.2915,
    lon: -58.6194,
    level: "evacuados",
    facts: [
      { text: "Evacuaciones masivas, sin cifra", source: infobae },
      { text: "El río superó los 9 m", source: perfil },
    ],
  },
  {
    name: "Puerto Bermejo",
    province: "Chaco",
    river: "Paraguay",
    lat: -26.9078,
    lon: -58.5417,
    level: "alerta",
    facts: [{ text: "Río en 8,50 m, 1,50 m sobre la cota", source: infobae }],
  },
  {
    name: "Colonia Benítez",
    province: "Chaco",
    lat: -27.3326,
    lon: -58.9464,
    level: "evacuados",
    facts: [
      { text: "Familias debieron dejar sus casas, sin cifra", source: perfil },
    ],
  },

  // Corrientes
  {
    name: "Paso de la Patria",
    province: "Corrientes",
    river: "Paraná",
    lat: -27.3174,
    lon: -58.5726,
    level: "evacuados",
    facts: [
      {
        text: "Más de 870 familias autoevacuadas, 150 personas aisladas y más de 400 en albergues",
        source: perfil,
      },
      { text: "85% de las manzanas bajo agua", source: perfil },
      { text: "Río en 8,87 m", source: tribuno },
    ],
  },
  {
    name: "Itatí",
    province: "Corrientes",
    river: "Paraná",
    lat: -27.2692,
    lon: -58.2424,
    level: "alerta",
    facts: [
      { text: "Río en 8,99 m", source: tribuno },
      { text: "1,48 m sobre la cota de evacuación", source: epoca },
    ],
  },
  {
    name: "Corrientes",
    province: "Corrientes",
    river: "Paraná",
    lat: -27.4633,
    lon: -58.8395,
    level: "alerta",
    facts: [{ text: "Río en 8,31 m", source: tribuno }],
  },
  {
    name: "Bella Vista",
    province: "Corrientes",
    river: "Paraná",
    lat: -28.5077,
    lon: -59.0452,
    level: "alerta",
    facts: [{ text: "Río en 7,18 m, en ascenso", source: tribuno }],
  },
  {
    name: "Goya",
    province: "Corrientes",
    river: "Paraná",
    lat: -29.1401,
    lon: -59.2599,
    level: "alerta",
    facts: [
      { text: "Río en 6,68 m, en ascenso", source: tribuno },
      {
        text: "El Ejército arma un puente en el paraje La Soledad",
        source: perfil,
      },
    ],
  },

  // Misiones
  {
    name: "Puerto Iguazú",
    province: "Misiones",
    river: "Iguazú",
    lat: -25.5972,
    lon: -54.5772,
    level: "alerta",
    facts: [
      { text: "Río en 30 m, 2 m sobre la cota, bajando", source: infobae },
    ],
  },

  // Santa Fe
  {
    name: "Reconquista",
    province: "Santa Fe",
    river: "Paraná",
    lat: -29.1445,
    lon: -59.6435,
    level: "alerta",
    facts: [
      { text: "Río en 6,36 m. Entre las más comprometidas de la provincia", source: tribuno },
    ],
  },
  {
    name: "Santa Rosa de Calchines",
    province: "Santa Fe",
    lat: -31.4204,
    lon: -60.3327,
    level: "alerta",
    facts: [
      { text: "Entre las más comprometidas de la provincia, sin cifra", source: perfil },
    ],
  },
  {
    name: "San Javier",
    province: "Santa Fe",
    lat: -30.5817,
    lon: -59.9281,
    level: "alerta",
    facts: [{ text: "En alerta o evacuación, sin cifra", source: infobae }],
  },
  {
    name: "Santa Fe",
    province: "Santa Fe",
    river: "Paraná",
    lat: -31.6575,
    lon: -60.7105,
    level: "alerta",
    facts: [
      { text: "Río en 5,82 m, sobre el nivel de evacuación", source: tribuno },
    ],
  },

  // Entre Ríos
  {
    name: "Concordia",
    province: "Entre Ríos",
    river: "Uruguay",
    lat: -31.3975,
    lon: -58.0172,
    level: "evacuados",
    facts: [
      {
        text: "Evacuación preventiva de familias en la costanera, sin cifra",
        source: infobae,
      },
      { text: "Río en 12,20 m", source: tribuno },
    ],
  },
  {
    name: "Concepción del Uruguay",
    province: "Entre Ríos",
    river: "Uruguay",
    lat: -32.4847,
    lon: -58.2321,
    level: "alerta",
    facts: [
      { text: "Río en 6,42 m, en nivel de evacuación y subiendo", source: infobae },
    ],
  },
  {
    name: "Colón",
    province: "Entre Ríos",
    river: "Uruguay",
    lat: -32.2251,
    lon: -58.1423,
    level: "alerta",
    facts: [{ text: "Río en 8,23 m", source: tribuno }],
  },
  {
    name: "Paraná",
    province: "Entre Ríos",
    river: "Paraná",
    lat: -31.7402,
    lon: -60.5274,
    level: "evacuados",
    facts: [
      { text: "9 evacuados y 50 familias autoevacuadas", source: infobae },
      { text: "Río en 5,71 m", source: tribuno },
    ],
  },
  {
    name: "Victoria",
    province: "Entre Ríos",
    lat: -32.6216,
    lon: -60.158,
    level: "evacuados",
    facts: [{ text: "8 evacuados y 53 autoevacuados", source: infobae }],
  },
  {
    name: "La Paz",
    province: "Entre Ríos",
    river: "Paraná",
    lat: -30.7405,
    lon: -59.6443,
    level: "evacuados",
    facts: [
      { text: "1 familia evacuada y 9 autoevacuadas", source: infobae },
      { text: "Río en 6,40 m", source: tribuno },
    ],
  },
  {
    name: "Hernandarias",
    province: "Entre Ríos",
    river: "Paraná",
    lat: -31.23,
    lon: -59.9883,
    level: "alerta",
    facts: [{ text: "Río en 6,49 m", source: tribuno }],
  },
  {
    name: "Villa Paranacito",
    province: "Entre Ríos",
    lat: -33.7156,
    lon: -58.6653,
    level: "alerta",
    facts: [{ text: "A 15 cm de la cota de evacuación", source: infobae }],
  },
];

/**
 * Personas fuera de su casa por provincia, evacuadas y autoevacuadas.
 * Relevamiento de la Agencia Federal de Emergencias con datos al 28 de
 * diciembre de 2026, 11 h, publicado por Diario Época y El Tribuno. Es un
 * informe parcial: los partes provinciales dan cifras distintas.
 */
export const provinceTotals: ProvinceTotal[] = [
  { province: "Formosa", people: 13895 },
  { province: "Corrientes", people: 2925 },
  { province: "Chaco", people: 1765 },
  { province: "Santa Fe", people: 1352 },
  { province: "Entre Ríos", people: 412 },
  { province: "Misiones", people: 10 },
];

export const totalsSource: PlaceSource = {
  name: "Agencia Federal de Emergencias, vía Diario Época",
  date: "2026-12-28",
  url: epoca.url,
};
