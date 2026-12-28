import { sonic } from "./audio";
import { useExperience } from "./store";

/** Sounds follow the car's state, so every control (button, voice or key) sounds the same. */
export function connectCarSounds() {
  let doorTimer = 0;
  const stop = useExperience.subscribe((now, before) => {
    if (now.doorsOpen !== before.doorsOpen) sonic.cue(now.doorsOpen ? "door-open" : "door-close");
    if (now.headlightsOn !== before.headlightsOn) sonic.cue("lights");
    if (now.cabinView && !before.cabinView) sonic.cue("enter");
    if (now.driving && !before.driving) { clearTimeout(doorTimer); doorTimer = window.setTimeout(() => sonic.cue("ready"), 350); return; }
    if (now.driving && now.autonomous !== before.autonomous) sonic.cue(now.autonomous ? "pilot-on" : "pilot-off");
  });
  return () => { stop(); clearTimeout(doorTimer); };
}
