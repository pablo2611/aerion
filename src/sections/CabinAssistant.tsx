import { lang, speechLang, t } from "../i18n";
import { answerIntl } from "../assistantIntl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { sonic } from "../audio";
import { runtime, useExperience } from "../store";
import { readTelemetry } from "../telemetry";
import { answerVehicle, type VehicleCommand } from "../vehicleAssistant";
import { changeVehicleLane, startVehicleNitro } from '../vehicleActions';

export function applyVehicleCommand(command?:VehicleCommand){
  if(!command)return;
  const store=useExperience.getState();
  switch(command.type){
    case "lane":return changeVehicleLane(command.value);
    case "nitro":if(command.value)return startVehicleNitro();runtime.nitroUntil=0;return t("Nitro desactivado. Vuelvo a la velocidad de crucero.");
    case "speed":useExperience.setState({cruiseSpeed:command.value,drivingPaused:false,autonomous:true,engineView:false});break;
    case "pause":runtime.nitroUntil=0;useExperience.setState({drivingPaused:true,autonomous:false});break;
    case "resume":useExperience.setState({drivingPaused:false,autonomous:true,engineView:false});break;
    case "lights":useExperience.setState({headlightsOn:command.value});break;
    case "doors":useExperience.setState({doorsOpen:command.value});break;
    case "volume":sonic.setVolume(command.value/100);break;
    case "sound":sonic.setEngineMode(command.value);break;
    case "night":runtime.lightState.ambient=.24;useExperience.setState({headlightsOn:true});store.setConfig({signature:"ion"});break;
    case "relax":runtime.lightState.ambient=.45;store.setConfig({signature:"solar"});break;
  }
}
export default function CabinAssistant(){
  const [input,setInput]=useState("");
  const [status,setStatus]=useState(t("Pregúntame por el coche"));
  const [reply,setReply]=useState("");
  const [listening,setListening]=useState(false);
  const [speaking,setSpeaking]=useState(false);
  const previousTopic=useRef("");
  const recognition=useRef<any>(null);
  const mounted=useRef(true);
  const supported="SpeechRecognition" in window || "webkitSpeechRecognition" in window;
  const speechSupported="speechSynthesis" in window;
  const stopListening=()=>{
    const r=recognition.current;recognition.current=null;
    if(r){r.onend=null;r.onerror=null;r.onresult=null;r.abort();}
    sonic.setListening(false);setListening(false);
  };
  useEffect(()=>{
    mounted.current=true;
    return()=>{mounted.current=false;const r=recognition.current;if(r){r.onend=null;r.onerror=null;r.onresult=null;r.abort();}sonic.setListening(false);sonic.cancelSpeech();};
  },[]);
  const ask=(text:string)=>{
    const trimmed=text.trim().slice(0,400);if(!trimmed)return;
    stopListening();
    const result=lang==="es"?answerVehicle(trimmed,readTelemetry(),previousTopic.current):answerIntl(trimmed,readTelemetry());
    previousTopic.current=result.topic;const feedback=applyVehicleCommand(result.command);setInput("");
    const reply=feedback||result.text;setReply(reply);
    if(!speechSupported){setStatus(t("Listo para otra pregunta"));return;}
    sonic.voiceEnabled=true;useExperience.setState({voiceOn:true});setSpeaking(true);setStatus(t("AERION está hablando"));
    sonic.speak(reply,()=>{if(mounted.current){setSpeaking(false);setStatus(t("Listo para otra pregunta"));}});
  };
  const listen=()=>{
    if(recognition.current){stopListening();setStatus(t("Escucha detenida"));return;}
    const Ctor=(window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;if(!Ctor)return;
    sonic.cancelSpeech();setSpeaking(false);sonic.setListening(true);
    const r=new Ctor();recognition.current=r;r.lang=speechLang;r.continuous=false;r.interimResults=false;
    setListening(true);setStatus(t("Escuchando… habla ahora"));
    r.onresult=(event:any)=>{const text=event.results?.[0]?.[0]?.transcript;if(text)ask(text);};
    r.onerror=(event:any)=>{if(!mounted.current)return;stopListening();setStatus(event.error==="not-allowed"?t("Permite el micrófono o escribe abajo"):t("No pude escuchar. Puedes escribir abajo"));};
    r.onend=()=>{if(recognition.current!==r)return;recognition.current=null;sonic.setListening(false);if(mounted.current){setListening(false);setStatus(t("Pulsa Hablar para preguntar"));}};
    try{r.start();}catch{stopListening();setStatus(t("Micrófono no disponible. Escribe abajo"));}
  };
  const submit=(e:FormEvent)=>{e.preventDefault();ask(input);};
  return <section className="cabin-screen-ai" aria-label={t("Asistente de voz en la pantalla del coche")} onPointerDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}>
    <div className="screen-ai-heading"><span className={`screen-ai-presence ${speaking||listening?'is-active':''}`} aria-hidden="true">◉</span><div><strong>{t("AERION IA")}</strong><small>{t("Asistente de conducción · voz")}</small></div><button onClick={()=>{stopListening();sonic.cancelSpeech();setSpeaking(false);setStatus(t("Respuesta detenida"));}} aria-label={t("Detener respuesta")}>{t("Detener")}</button></div>
    {reply&&!listening?<p className="screen-ai-reply" role="status" tabIndex={0}>{reply}</p>:<div className={`screen-voice-wave ${speaking||listening?"is-active":""}`} aria-hidden="true">{Array.from({length:13},(_,i)=><i key={i} style={{animationDelay:`${i*-.09}s`}}/>)}</div>}
    <div className="screen-ai-suggestions">{[t("Velocidad"),t("Motor"),t("Batería")].map(q=><button key={q} onClick={()=>ask(lang==="es"?`¿Cómo va ${q.toLowerCase()}?`:q)}>{q}</button>)}</div>
    <button className="screen-ai-talk" disabled={!supported||!speechSupported} aria-pressed={listening} onClick={listen}>{listening?t("Dejar de escuchar"):t("Hablar")}</button>
    <form onSubmit={submit}><label className="sr-only" htmlFor="screen-question">{t("Pregunta al coche")}</label><input id="screen-question" value={input} maxLength={400} onChange={e=>setInput(e.target.value)} placeholder={t("Pregunta o pide un ajuste…")}/><button disabled={!input.trim()}>{t("Enviar")}</button></form>
    <p className="screen-ai-status" role="status">{!speechSupported?t("Sin voz en este navegador: lee aquí las respuestas"):status}</p>
  </section>;
}
