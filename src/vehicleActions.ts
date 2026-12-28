import { t } from "./i18n";
import { runtime, useExperience } from './store';
import { detectedActors } from './traffic';
import { sonic } from './audio';

/** One entry to the road: resets the record and starts the engine from the user's gesture. */
export function enterRoad() {
  runtime.driving=true;runtime.peakSpeed=0;
  sonic.setDrivingMix(true);
  useExperience.setState({driving:true,exploreOpen:false});
  if(!useExperience.getState().audioOn)void sonic.toggle().then(audioOn=>useExperience.setState({audioOn}));
}
/** Shared by voice and buttons so neither can bypass traffic or boost limits. */
export function changeVehicleLane(direction:'left'|'right'):string {
  if(!runtime.driving||useExperience.getState().drivingPaused)return t("Reanuda el recorrido antes de cambiar de carril.");
  if(performance.now()<runtime.nitroUntil)return t("Espera a que termine el nitro para cambiar de carril.");
  const next=Math.max(-3.2,Math.min(3.2,runtime.targetLane+(direction==='left'?-3.2:3.2)));
  if(next===runtime.targetLane)return t("Ya estás en el carril exterior.");
  if(detectedActors(next).some(actor=>Math.abs(actor.relativeLane)<1&&actor.x<25))return t("Carril ocupado. Espera a que el vehículo se aleje.");
  runtime.turn=direction;runtime.targetLane=next;
  return direction==='left'?t("Cambio al carril izquierdo con direccional activa."):t("Cambio al carril derecho con direccional activa.");
}
export function startVehicleNitro():string {
  const state=useExperience.getState(),now=performance.now();
  if(!runtime.driving||state.drivingPaused||state.engineView)return t("Reanuda el recorrido antes de activar el nitro.");
  if(now<runtime.nitroCooldownUntil)return t("El nitro se está recargando. Espera unos segundos.");
  runtime.nitroUntil=now+7000;runtime.nitroCooldownUntil=now+9500;
  const until=runtime.nitroUntil;
  const play=()=>{if(runtime.driving&&runtime.nitroUntil===until&&performance.now()<until)sonic.nitro();};
  if(state.audioOn)play();
  else void sonic.toggle().then(on=>{useExperience.setState({audioOn:on});if(on)play();}).catch(()=>useExperience.setState({audioError:t("Reactiva el motor para escuchar el nitro.")}));
  return t("Nitro activado durante siete segundos. Velocidad máxima simulada: 460 kilómetros por hora.");
}
