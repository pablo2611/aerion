import { speechLang, t } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { sonic } from "../audio";
import { useAIDemo } from "../hooks/useAIDemo";
import { useExperience } from "../store";

export default function VoiceControls() {
  const run = useAIDemo();
  const voice = useExperience(s=>s.voiceOn);
  const setVoice = (value:boolean)=>useExperience.setState({voiceOn:value});
  const [status, setStatus] = useState(t("Di: noche, autonomía, sensores o relajar."));
  const recognition = useRef<any>(null);
  const supported = "SpeechRecognition" in window || "webkitSpeechRecognition" in window;
  useEffect(() => () => { if(recognition.current){recognition.current.onend=null;recognition.current.onerror=null;recognition.current.onresult=null;recognition.current.abort();} sonic.setListening(false); sonic.cancelSpeech(); }, []);
  const listen = () => {
    if (recognition.current) { recognition.current.abort(); recognition.current = null; return; }
    const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const r = new Ctor();
    recognition.current = r;
    r.lang = speechLang;
    r.continuous = false;
    r.interimResults = false;
    sonic.cancelSpeech(); sonic.setListening(true);
    setStatus(t("Escuchando…"));
    r.onresult = (event: any) => {
      const text = event.results[0][0].transcript.toLowerCase();
      sonic.setListening(false);
      setStatus(`“${text}”`);
      sonic.voiceEnabled = true; setVoice(true);
      if (/noche|nocturn|night|noite|nuit|nacht/.test(text)) run("night");
      else if (/energ|énerg|autonom|bat+er|rango|range|reichweite|akku/.test(text)) run("range");
      else if (/sensor|capteur|\bves\b|viendo|carretera|\bsee|estrada|route|stra(ss|ß)e/.test(text)) run("autonomous");
      else if (/relaj|relax|calm|tranquil|détente|entspann|ruhig/.test(text)) run("relax");
      else { setStatus(t("Prueba: noche, autonomía, sensores o relajar.")); sonic.speak(t("Puedes pedirme modo nocturno, autonomía, sensores o relajar la cabina.")); }
    };
    r.onerror = () => {sonic.setListening(false);setStatus(t("No pude escuchar. Usa los botones o revisa el permiso del micrófono."));};
    r.onend = () => { recognition.current = null; sonic.setListening(false); setStatus(s => s === "Escuchando…" ? t("Escucha terminada. Puedes intentarlo de nuevo.") : s); };
    try { r.start(); } catch { recognition.current = null; sonic.setListening(false); setStatus(t("El micrófono no está disponible. Usa los botones.")); }
  };
  return <div className="voice-panel max-w-lg">
    <div className="flex flex-wrap gap-2">
      <button aria-pressed={voice} onClick={() => { sonic.voiceEnabled = !voice; setVoice(!voice); if (!voice) sonic.speak(t("Hola, soy tu asistente AERION. Elige un comando para comenzar.")); else sonic.cancelSpeech(); }}>{voice ? t("Silenciar voz") : t("Activar voz")}</button>
      <button disabled={!supported} onClick={listen}>{supported ? t("Hablar con AERION") : t("Usa los comandos de abajo")}</button>
    </div>
    <p className="mt-2 text-sm text-white/80" role="status">{status}</p>
  </div>;
}

