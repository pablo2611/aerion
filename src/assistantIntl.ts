import { t } from "./i18n";
import type { VehicleAnswer } from "./vehicleAssistant";
import type { readTelemetry } from "./telemetry";

/* Compact command set for English, Portuguese, French and German.
   Spanish keeps its richer rules in vehicleAssistant.ts. */
const WORDS = {
  negative: /\b(don'?t|do not|nao|ne|nicht|kein)\b/,
  off: /\b(off|disable|deactivate|apag\w*|deslig\w*|desativ\w*|etein\w*|eteign\w*|coupe\w*|desactive\w*|aus|ausschalten|deaktivier\w*)\b/,
  set: /\b(set|go|drive|speed up|slow|increase|reduce|coloque|ajust\w*|acelere|mets|mettez|regle\w*|roule\w*|stell\w*|fahr\w*|setz\w*)\b/,
  stop: /\b(stop|halt|pare|parar|freie|arrete\w*|freine|anhalten|bremse?)\b/,
  resume: /\b(resume|continue|keep going|continu\w*|retom\w*|reprend\w*|weiter\w*|fortsetzen)\b/,
  lights: /\b(headlights?|lights?|farois|farol|luzes|phares?|lumieres?|scheinwerfer|licht)\b/,
  left: /\b(left|esquerda|gauche|links|linke)\b/,
  right: /\b(right|direita|droite|rechts|rechte)\b/,
  nitro: /\b(nitro|boost|turbo)\b/,
  battery: /\b(battery|charge|range|energy|bateria|carga|autonomia|energia|batterie|autonomie|energie|akku|reichweite|ladung)\b/,
  motor: /\b(motor|engine|power|temperature|potencia|temperatura|moteur|puissance|leistung|temperatur)\b/,
  speed: /\b(speed|fast|velocidade|rapido|vitesse|vite|tempo|geschwindigkeit|schnell)\b/,
};

export function answerIntl(question: string, car: ReturnType<typeof readTelemetry>): VehicleAnswer {
  const q = question.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const has = (key: keyof typeof WORDS) => WORDS[key].test(q);
  const say = (text: string, topic: string, command?: VehicleAnswer["command"]): VehicleAnswer => ({ text, topic, command });
  const help = say(t("Puedo consultar velocidad, batería y motor, y ajustar velocidad, faros, carril o nitro."), "help");
  const report: string[] = [];
  if (has("speed")) report.push(t("Vamos a {n} kilómetros por hora.", { n: car.speed }));
  if (has("battery")) report.push(t("Batería al {n} por ciento. Autonomía estimada: {r} kilómetros.", { n: Math.round(car.battery), r: car.rangeKm }));
  if (has("motor")) report.push(t("Motor a {n} grados. Potencia estimada: {p} kilovatios.", { n: car.motorTemp, p: car.powerKw }));
  if (has("negative")) return report.length ? say(report.join(" "), "status") : help;

  const drive = (text: string, topic: string, command: NonNullable<VehicleAnswer["command"]>) =>
    car.driving ? say(text, topic, command) : say(t("Abre Ver en carretera para conducir."), topic);
  const number = q.match(/\d+/);
  if (number && (has("set") || has("speed"))) {
    const value = Number(number[0]);
    if (car.driving && (value < 20 || value > 420)) return say(t("Elige entre 20 y 420 km/h."), "speed");
    return drive(t("Ajusto la velocidad a {n} kilómetros por hora.", { n: value }), "speed", { type: "speed", value });
  }
  if (has("lights")) return say(has("off") ? t("Faros apagados.") : t("Faros encendidos."), "lights", { type: "lights", value: !has("off") });
  if (has("nitro")) return drive("", "drive", { type: "nitro", value: !has("off") });
  if (has("left") || has("right")) return drive("", "drive", { type: "lane", value: has("left") ? "left" : "right" });
  if (has("resume")) return drive(t("Reanudo el recorrido."), "drive", { type: "resume" });
  if (has("stop")) return drive(t("Detengo el coche de forma gradual."), "drive", { type: "pause" });
  return report.length ? say(report.join(" "), "status") : help;
}
