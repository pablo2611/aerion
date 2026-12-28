import { t } from "../i18n";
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
    short: t("Viaje nocturno"),
    prompt: t("AERION, prepárame para un viaje nocturno."),
    response: t("Perfil nocturno listo. Elegí la ruta tranquila, acondicioné la cabina y reduje el brillo de las pantallas."),
    effect: t("Ruta, clima e iluminación aplicados"),
    telemetry: [
      { label: t("RUTA"), value: t("COSTA / 46 MIN") },
      { label: t("CARGA AL LLEGAR"), value: "61 %" },
      { label: t("CABINA"), value: "21°C" },
      { label: "AURAWEAVE", value: t("NOCHE / 24 %") },
    ],
  },
  {
    id: "range",
    short: t("Explicar autonomía"),
    prompt: t("AERION, muéstrame en qué se va la energía."),
    response: t("Al ritmo actual, la propulsión usa el 72 por ciento. Climatización y cabina siguen por debajo del objetivo del viaje."),
    effect: t("Modelo de energía abierto"),
    telemetry: [
      { label: t("AUTONOMÍA PREVISTA"), value: "612 KM" },
      { label: t("PROPULSIÓN"), value: "72 %" },
      { label: t("TÉRMICA"), value: "8 %" },
      { label: t("REGENERADO HOY"), value: "+18,4 KWH" },
    ],
  },
  {
    id: "autonomous",
    short: t("¿Qué ves?"),
    prompt: t("AERION, explica qué está viendo el coche."),
    response: t("Sigo siete vehículos, dos ciclistas y los dos límites del carril. Neural Path planifica tres segundos por delante."),
    effect: t("Fusión de sensores Halomind activa"),
    telemetry: [
      { label: t("OBJETOS SEGUIDOS"), value: "9" },
      { label: t("CARRILES"), value: "2 FIJADOS" },
      { label: t("VISIBILIDAD"), value: "248 M" },
      { label: t("ASISTENCIA"), value: t("L2+ / CONDUCTOR ATENTO") },
    ],
  },
  {
    id: "relax",
    short: t("Calmar la cabina"),
    prompt: t("AERION, crea un ambiente más tranquilo."),
    response: t("Suavicé la luz, templé tu lado de la cabina y dejé en pantalla solo lo esencial."),
    effect: t("Perfil de calma aplicado"),
    telemetry: [
      { label: t("ILUMINACIÓN"), value: t("CÁLIDA / 68 %") },
      { label: t("CLIMA"), value: "22°C" },
      { label: "SOUNDVAULT", value: t("CONCENTRACIÓN") },
      { label: t("PANTALLA"), value: t("ESENCIAL") },
    ],
  },
];
