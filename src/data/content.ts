import { t } from "../i18n";
/* ------------------------------------------------------------------ */
/*  AERION — brand, copy, specs and product data (single source)      */
/* ------------------------------------------------------------------ */

export const BRAND = {
  name: "AERION",
  model: "AERION ONE",
  tagline: "THE AIR, ENGINEERED.",
  premiere: t("ESTRENO MUNDIAL — GÉNOVA 2027"),
  intro:
    t("Un gran turismo eléctrico de 1.340 hp, Cx de 0,197 y 705 km de autonomía. Sin ruido. Sin concesiones. Solo aire en movimiento."),
  priceBase: 148900,
};

export const NAV_LINKS = [
  { id: "design", label: t("Diseño") },
  { id: "performance", label: t("Prestaciones") },
  { id: "intelligence", label: t("Tecnología") },
  { id: "interior", label: t("Interior") },
  { id: "configurator", label: t("Configurar") },
];

/* Chapter order — must match DOM sections (data-chapter)              */
export const CHAPTER_IDS = [
  "design",
  "aero",
  "performance",
  "battery",
  "interior",
  "intelligence",
  "night",
  "configurator",
  "finale",
] as const;

export type ChapterId = (typeof CHAPTER_IDS)[number];

export interface ChapterMeta {
  id: ChapterId;
  index: string;
  label: string;
  theme: "dark" | "light";
  height: string; // css height of the scroll section
}

export const CHAPTERS: ChapterMeta[] = [
  { id: "design", index: "01", label: t("Diseño"), theme: "light", height: "190vh" },
  { id: "aero", index: "02", label: t("Aerodinámica"), theme: "dark", height: "170vh" },
  { id: "performance", index: "03", label: t("Prestaciones"), theme: "dark", height: "175vh" },
  { id: "battery", index: "04", label: t("Batería"), theme: "dark", height: "165vh" },
  { id: "interior", index: "05", label: t("Interior"), theme: "dark", height: "185vh" },
  { id: "intelligence", index: "06", label: t("Tecnología"), theme: "dark", height: "170vh" },
  { id: "night", index: "07", label: t("Iluminación"), theme: "dark", height: "170vh" },
  { id: "configurator", index: "08", label: t("Configurar"), theme: "light", height: "200vh" },
  { id: "finale", index: "09", label: t("Tu AERION"), theme: "dark", height: "165vh" },
];

export const SPEC = {
  power: 1340,
  torque: 1200,
  zero100: 2.1,
  topSpeed: 350,
  range: 705,
  batteryKwh: 120,
  voltage: 800,
  chargeMin: 18, // 10→80 %
  cd: 0.197,
  lengthMm: 4710,
  weightKg: 2090,
  downforceKg: 940,
};

/* ---------------------------- copy -------------------------------- */

export const COPY = {
  design: {
    kicker: t("LA FORMA ES LA PRIMERA TECNOLOGÍA"),
    title: [t("ESCULPIDO"), t("EN"), t("SILENCIO.")],
    body: t("Una carrocería monolítica de CarbonWeave, una sola superficie continua del morro a la cola. Cada milímetro se negocia con el viento: el resultado es una proporción que parece rápida incluso en reposo."),
    facts: [
      { k: t("LONGITUD"), v: "4.710 MM" },
      { k: t("PESO EN SECO"), v: "2.090 KG" },
      { k: t("AERODINÁMICA"), v: "0,197 Cx" },
      { k: t("CARROCERÍA"), v: t("CARBONO") },
    ],
    hotspots: [
      {
        title: t("Morro AeroWeave"),
        body: t("El splitter y los canards se mueven 4 mm con la velocidad: el eje delantero queda firme y el Cx baja de 0,20."),
      },
      {
        title: t("Estructura CarbonWeave"),
        body: t("Monocasco de carbono de una pieza con entramado interior de titanio. Rigidez torsional de 41.000 Nm/°."),
      },
      {
        title: "Photon Tail",
        body: t("Una barra de luz de 1,9 m a todo lo ancho. Firma el coche en cualquier situación: freno, giro y carga."),
      },
    ],
  },
  aero: {
    title: [t("NADA QUE"), t("COMBATIR.")],
    body: t("AeroWeave es aerodinámica activa: doce superficies móviles leen 64 puntos de presión 200 veces por segundo. El coche nunca está quieto: negocia sin parar con el aire que lo rodea."),
    live: [
      { id: "drag", k: t("COEFICIENTE AERODINÁMICO"), v: 0.197, dec: 3 },
      { id: "wing", k: t("ALERÓN TRASERO"), v: 27, dec: 0 },
      { id: "surfaces", k: t("SUPERFICIES ACTIVAS"), v: 12, dec: 0 },
      { id: "downforce", k: t("CARGA A 250 KM/H"), v: 940, dec: 0, unit: "KG" },
    ],
  },
  performance: {
    title: [t("TRES MOTORES."), t("UNA INTENCIÓN.")],
    body: t("Dos motores axiales Vortex detrás y uno delante, coordinados por PulseVector en 4 ms. El par no se aplica: se redirige, curva a curva, 1.000 veces por segundo."),
    readouts: [
      { k: t("POTENCIA"), v: SPEC.power, unit: "HP" },
      { k: t("PAR"), v: SPEC.torque, unit: "NM" },
      { k: "0–100 KM/H", v: SPEC.zero100, unit: "S", dec: 1 },
      { k: t("VEL. MÁXIMA"), v: SPEC.topSpeed, unit: "KM/H" },
    ],
  },
  battery: {
    title: [t("ENERGÍA CON"), t("ARQUITECTURA.")],
    body: t("Una batería estructural de 120 kWh, plana bajo la cabina y refrigerada por CryoLoop: un circuito dieléctrico cerrado que mantiene cada celda entre 24 y 34 °C con temperaturas exteriores de −15 a 45 °C."),
    rows: [
      { k: t("CAPACIDAD"), v: "120 KWH" },
      { k: t("AUTONOMÍA (WLTP)"), v: "705 KM" },
      { k: t("ARQUITECTURA"), v: "800 V" },
      { k: "10 → 80 %", v: "18 MIN" },
      { k: t("TÉRMICA"), v: "CRYOLOOP" },
    ],
  },
  night: {
    title: [t("UN LENGUAJE"), t("DE LUZ.")],
    body: t("Los faros LumenSig proyectan 320 m de haz adaptativo y leen el tráfico en tiempo real. El Photon Tail lo firma todo, y tú eliges su voz."),
    note: t("LA FIRMA Y LA LUZ AMBIENTE SE APLICAN AL COCHE EN VIVO."),
  },
  configurator: {
    delivery: t("PRECIO DE CONCEPTO"),
    done: t("VER MI AERION"),
  },
  finale: {
    body: t("Este es el AERION que has creado. Se guarda en este navegador y puedes compartirlo con un enlace."),
    share: t("COMPARTIR MI AERION"),
    copied: t("✓ ENLACE COPIADO"),
    edit: t("SEGUIR CONFIGURANDO"),
    note: t("AERION ONE es un concepto ficticio: no está a la venta ni admite reservas."),
  },
};

/* ----------------------- configurator ----------------------------- */

export interface PaintOption {
  id: string;
  name: string;
  hex: string;
  metal: number;
  rough: number;
  clear: number;
  price: number;
}
export const PAINTS: PaintOption[] = [
  { id: "obsidian", name: t("Negro Obsidiana"), hex: "#080b10", metal: 0.72, rough: 0.13, clear: 1.0, price: 0 },
  { id: "silver", name: t("Plata Líquida"), hex: "#b9c3cc", metal: 0.96, rough: 0.17, clear: 0.92, price: 900 },
  { id: "ion", name: t("Azul AERION"), hex: "#155cc8", metal: 0.76, rough: 0.14, clear: 1.0, price: 1200 },
  { id: "pearl", name: t("Blanco Perla"), hex: "#f4f3ee", metal: 0.04, rough: 0.2, clear: 1.0, price: 1100 },
  { id: "titanium", name: t("Grafito Titanio"), hex: "#434b54", metal: 0.9, rough: 0.25, clear: 0.78, price: 1200 },
  { id: "crimson", name: t("Rojo Carmesí"), hex: "#a40e22", metal: 0.7, rough: 0.15, clear: 1.0, price: 1400 },
  { id: "emerald", name: t("Verde Esmeralda"), hex: "#176552", metal: 0.72, rough: 0.19, clear: 0.95, price: 1500 },
  { id: "bronze", name: t("Bronce Solar"), hex: "#9a5129", metal: 0.88, rough: 0.2, clear: 0.86, price: 1500 },
];

export interface FinishOption {
  id: string;
  name: string;
  metal: number;
  rough: number;
  clear: number;
  price: number;
}
export const FINISHES: FinishOption[] = [
  { id: "mirror", name: t("Espejo"), metal: 1.0, rough: 0.18, clear: 1.0, price: 0 },
  { id: "satin", name: t("Satinado"), metal: 0.7, rough: 0.5, clear: 0.25, price: 1900 },
  { id: "forge", name: t("Forjado"), metal: 1.0, rough: 0.38, clear: 0.05, price: 3200 },
];

export interface WheelOption {
  id: string;
  name: string;
  price: number;
}
export const WHEELS: WheelOption[] = [
  { id: "aeroblade", name: "AeroBlade", price: 0 },
  { id: "turbine", name: "Turbine", price: 1100 },
  { id: "monolith", name: "Monolith", price: 1450 },
  { id: "vector", name: "Vector RS", price: 1900 },
];

export const WHEEL_FINISHES = [
  { id: "black", name: t("Negro Brillo"), hex: "#11161c", rough: 0.12 },
  { id: "silver", name: t("Plata Mecanizada"), hex: "#c1cbd4", rough: 0.18 },
  { id: "graphite", name: t("Grafito"), hex: "#505b66", rough: 0.26 },
  { id: "titanium", name: t("Titanio"), hex: "#8d9298", rough: 0.22 },
] as const;

export interface SignatureOption {
  id: string;
  name: string;
  hex: string;
}
export const SIGNATURES: SignatureOption[] = [
  { id: "ion", name: t("Cian Ion"), hex: "#5fe8ff" },
  { id: "daylight", name: t("Luz de Día"), hex: "#eef7ff" },
  { id: "solar", name: t("Solar"), hex: "#ff5a2a" },
];

export interface InteriorOption {
  id: string;
  name: string;
  hex: string;
  trim: string;
  price: number;
}
export const INTERIORS: InteriorOption[] = [
  { id: "graphite", name: t("Tejido Grafito"), hex: "#1a2028", trim: "#a8b4c2", price: 0 },
  { id: "alabaster", name: t("Alabastro"), hex: "#c7c7bd", trim: "#687887", price: 2500 },
  { id: "oxide", name: t("Óxido"), hex: "#5e211b", trim: "#c2a38a", price: 2900 },
];

export interface CaliperOption {
  id: string;
  name: string;
  hex: string;
  price: number;
}
export const CALIPERS: CaliperOption[] = [
  { id: "ion", name: t("Cian Ion"), hex: "#5fe8ff", price: 0 },
  { id: "solar", name: t("Naranja Solar"), hex: "#ff5a2a", price: 650 },
  { id: "titanium", name: t("Titanio"), hex: "#b5bdc7", price: 750 },
];

export interface VehicleHotspot {
  id: string;
  label: string;
  title: string;
  body: string;
  view: "front" | "front3q" | "side" | "rear3q" | "rear" | "detail" | "interior";
}
export const VEHICLE_HOTSPOTS: VehicleHotspot[] = [
  { id: "headlamp", label: "01", title: t("Óptica LumenSig"), body: t("Una lámina micro-LED de 14 elementos con núcleo láser para la luz larga. La lente queda enrasada en el morro AeroWeave."), view: "detail" },
  { id: "wheel", label: "02", title: t("Rueda Vortex"), body: t("Llanta monobloque forjada de 22 pulgadas sobre frenos carbocerámicos con telemetría de temperatura activa."), view: "front3q" },
  { id: "aero", label: "03", title: t("Cola AeroWeave"), body: t("El difusor y la lámina adaptativa se mueven como una sola superficie y equilibran resistencia y carga trasera en milisegundos."), view: "rear3q" },
  { id: "battery", label: "04", title: t("Estructura IonVault"), body: t("La batería de 120 kWh forma parte de la estructura y baja el centro de gravedad por debajo de los bujes."), view: "side" },
  { id: "sensor", label: "05", title: t("Sensores Halo"), body: t("Un LiDAR y un radar frontales integrados mantienen limpia la superficie mientras Halomind lee 250 metros por delante."), view: "front" },
  { id: "cabin", label: "06", title: t("Cabina silenciosa"), body: t("Asientos tejidos a baja altura, volante limpio y una gran pantalla central bajo un techo de cristal."), view: "interior" },
];

export function configPrice(cfg: { paint: string; finish: string; wheel: string; interior?: string; caliper?: string }): number {
  const p = PAINTS.find((x) => x.id === cfg.paint)?.price ?? 0;
  const f = FINISHES.find((x) => x.id === cfg.finish)?.price ?? 0;
  const w = WHEELS.find((x) => x.id === cfg.wheel)?.price ?? 0;
  const i = INTERIORS.find((x) => x.id === cfg.interior)?.price ?? 0;
  const c = CALIPERS.find((x) => x.id === cfg.caliper)?.price ?? 0;
  return BRAND.priceBase + p + f + w + i + c;
}

/* ---------------------------- media ------------------------------- */

export const MEDIA = {
  nightDrive: {
    src: "https://videos.pexels.com/video-files/9299639/9299639-hd_1920_1080_25fps.mp4",
    poster: `${import.meta.env.BASE_URL}images/aerion-road-ai-640.webp`,
    credit: "Rob Zohrab / Pexels",
  },
  speedStreaks: {
    src: "https://videos.pexels.com/video-files/39931590/17038370_1920_1080_30fps.mp4",
    poster: `${import.meta.env.BASE_URL}images/aerion-showroom-1280.webp`,
    credit: "Nicola Narracci / Pexels",
  },
};
