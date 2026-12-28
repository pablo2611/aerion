import type { AIAction } from "../store";

export interface IntelligenceDemo {
  id: Exclude<AIAction, "idle">;
  short: string;
  prompt: string;
  response: string;
  effect: string;
  telemetry: { label: string; value: string }[];
}

export const INTELLIGENCE_DEMOS: IntelligenceDemo[] = [
  {
    id: "night",
    short: "Viaje nocturno",
    prompt: "AERION, prepárame para un viaje nocturno.",
    response: "Perfil nocturno listo. Elegí la ruta tranquila, acondicioné la cabina y reduje el brillo de las pantallas.",
    effect: "Ruta, clima e iluminación aplicados",
    telemetry: [
      { label: "RUTA", value: "COSTA / 46 MIN" },
      { label: "CARGA AL LLEGAR", value: "61 %" },
      { label: "CABINA", value: "21°C" },
      { label: "AURAWEAVE", value: "NOCHE / 24 %" },
    ],
  },
  {
    id: "range",
    short: "Explicar autonomía",
    prompt: "AERION, muéstrame en qué se va la energía.",
    response: "Al ritmo actual, la propulsión usa el 72 por ciento. Climatización y cabina siguen por debajo del objetivo del viaje.",
    effect: "Modelo de energía abierto",
    telemetry: [
      { label: "AUTONOMÍA PREVISTA", value: "612 KM" },
      { label: "PROPULSIÓN", value: "72 %" },
      { label: "TÉRMICA", value: "8 %" },
      { label: "REGENERADO HOY", value: "+18,4 KWH" },
    ],
  },
  {
    id: "autonomous",
    short: "¿Qué ves?",
    prompt: "AERION, explica qué está viendo el coche.",
    response: "Sigo siete vehículos, dos ciclistas y los dos límites del carril. Neural Path planifica tres segundos por delante.",
    effect: "Fusión de sensores Halomind activa",
    telemetry: [
      { label: "OBJETOS SEGUIDOS", value: "9" },
      { label: "CARRILES", value: "2 FIJADOS" },
      { label: "VISIBILIDAD", value: "248 M" },
      { label: "ASISTENCIA", value: "L2+ / CONDUCTOR ATENTO" },
    ],
  },
  {
    id: "relax",
    short: "Calmar la cabina",
    prompt: "AERION, crea un ambiente más tranquilo.",
    response: "Suavicé la luz, templé tu lado de la cabina y dejé en pantalla solo lo esencial.",
    effect: "Perfil de calma aplicado",
    telemetry: [
      { label: "ILUMINACIÓN", value: "CÁLIDA / 68 %" },
      { label: "CLIMA", value: "22°C" },
      { label: "SOUNDVAULT", value: "CONCENTRACIÓN" },
      { label: "PANTALLA", value: "ESENCIAL" },
    ],
  },
];
