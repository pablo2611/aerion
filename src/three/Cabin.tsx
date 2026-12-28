import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { runtime, useExperience } from "../store";
import { INTERIORS, SIGNATURES } from "../data/content";
import { readTelemetry } from "../telemetry";
import { Html, RoundedBox } from "@react-three/drei";
import { lang, t } from "../i18n";
import CabinAssistant from "../sections/CabinAssistant";
import { detectedActors } from '../traffic';

const W = 1200, H = 664, PANE = 392;

function screenTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return { canvas, texture, ctx: canvas.getContext("2d")! };
}

/** Open-pore oak, drawn once: long wavering grain lines over a warm base. */
function woodTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024; canvas.height = 64;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#b08a62"; c.fillRect(0, 0, 1024, 64);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    const y = random() * 64, wave = 1 + random() * 3, phase = random() * 6;
    c.strokeStyle = random() > .5 ? `rgba(74,47,25,${.08 + random() * .22})` : `rgba(236,205,164,${.06 + random() * .16})`;
    c.lineWidth = .5 + random() * 1.4;
    c.beginPath();
    for (let x = 0; x <= 1024; x += 32) c.lineTo(x, y + Math.sin(x / 170 + phase) * wave);
    c.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const FONT = '"Space Grotesk Variable", system-ui, sans-serif';

function drawScreen(c: CanvasRenderingContext2D, color: string, time: number) {
  const car = readTelemetry();
  c.fillStyle = "#0b1116"; c.fillRect(0, 0, W, H);

  /* Driving pane */
  c.fillStyle = "#f3f7f9"; c.textAlign = "center";
  c.font = `500 104px ${FONT}`; c.fillText(String(car.speed), PANE / 2, 118);
  c.font = `20px ${FONT}`; c.fillStyle = "#9fb3bd"; c.fillText("km/h", PANE / 2, 146);
  c.textAlign = "left"; c.font = `600 22px ${FONT}`;
  ["P", "R", "N", "D"].forEach((gear, i) => {
    c.fillStyle = gear === (car.driving && !car.paused ? "D" : "P") ? "#ffffff" : "#51636d";
    c.fillText(gear, 22, 40 + i * 28);
  });
  c.textAlign = "right"; c.fillStyle = "#c6d4db"; c.font = `20px ${FONT}`;
  c.fillText(`${Math.round(car.battery)} %`, PANE - 22, 40);
  c.strokeStyle = "#6f838e"; c.lineWidth = 2; c.strokeRect(PANE - 60, 52, 34, 15); c.fillStyle = car.batteryLow ? "#ff6b57" : "#7fe3a4";
  c.fillRect(PANE - 58, 54, 30 * car.battery / 100, 11);

  /* The road the car perceives: own lane, traffic from the same simulation */
  c.save(); c.beginPath(); c.rect(0, 165, PANE, 400); c.clip();
  const vx = PANE / 2, top = 190, bottom = 565, span = bottom - top;
  const laneAt = (lane: number, depth: number) => vx + lane * (12 + depth * 118);
  const road = c.createLinearGradient(0, top, 0, bottom); road.addColorStop(0, "#0b1116"); road.addColorStop(1, "#1a252c");
  c.fillStyle = road; c.beginPath(); c.moveTo(laneAt(-1.5, 0), top); c.lineTo(laneAt(1.5, 0), top); c.lineTo(laneAt(1.5, 1), bottom); c.lineTo(laneAt(-1.5, 1), bottom); c.fill();
  c.lineWidth = 4; c.strokeStyle = car.autonomous ? color : "#5d717c";
  [-.5, .5].forEach(edge => { c.beginPath(); c.moveTo(laneAt(edge, 0), top); c.lineTo(laneAt(edge, 1), bottom); c.stroke(); });
  c.strokeStyle = "#4b5e68"; c.lineWidth = 3;
  const shift = runtime.reduced ? 0 : runtime.telemetry.distanceKm * 60;
  [-1.5, 1.5].forEach(edge => { for (let i = 0; i < 7; i++) {
    const near = ((i / 7 + shift) % 1) ** 2, far = Math.min(1, near + .02 + near * .09);
    c.beginPath(); c.moveTo(laneAt(edge, near), top + near * span); c.lineTo(laneAt(edge, far), top + far * span); c.stroke();
  } });
  const silhouette = (x: number, y: number, w: number, fill: string, own = false) => {
    const h = w * .72;
    c.fillStyle = fill; c.beginPath(); c.roundRect?.(x - w / 2, y - h * .62, w, h * .62, w * .16); if (!c.roundRect) c.rect(x - w / 2, y - h * .62, w, h * .62); c.fill();
    c.beginPath(); c.moveTo(x - w * .4, y - h * .58); c.lineTo(x - w * .28, y - h); c.lineTo(x + w * .28, y - h); c.lineTo(x + w * .4, y - h * .58); c.fill();
    c.fillStyle = own ? "#ff4a42" : "#8c3a38"; c.fillRect(x - w * .44, y - h * .44, w * .2, w * .06); c.fillRect(x + w * .24, y - h * .44, w * .2, w * .06);
  };
  const seen = detectedActors(runtime.lane);
  [...seen].sort((a, b) => b.x - a.x).forEach(actor => {
    const depth = Math.max(0, 1 - actor.x / 100) ** 1.7;
    silhouette(laneAt(actor.relativeLane / 3.2, depth), top + depth * span, (actor.kind === "car" ? 16 : 8) + depth * 88, "#93a7b2");
  });
  silhouette(vx, bottom - 28, 98, "#e8eef1", true);
  if (runtime.turn !== "off" && Math.floor(time * 2) % 2 === 0) {
    c.fillStyle = "#59d98a"; c.font = "bold 40px sans-serif"; c.textAlign = "center";
    c.fillText(runtime.turn === "left" ? "←" : "→", runtime.turn === "left" ? 90 : PANE - 90, 215);
  }
  c.restore();
  c.textAlign = "center"; c.font = `600 21px ${FONT}`; c.fillStyle = car.autonomous ? color : "#9fb3bd";
  c.fillText(car.autonomous ? t("Piloto automático") : t("En espera"), PANE / 2, 604);
  c.font = `18px ${FONT}`; c.fillStyle = "#9fb3bd"; c.fillText(t("{n} objetos", { n: seen.length }), PANE / 2, 634);

  /* Map pane: an abstract coast, replaced by the assistant from the seats */
  if (runtime.cabin) { c.fillStyle = "#07131c"; c.fillRect(PANE, 0, W - PANE, H); return; }
  c.save(); c.beginPath(); c.rect(PANE, 0, W - PANE, H); c.clip();
  c.fillStyle = "#17222a"; c.fillRect(PANE, 0, W - PANE, H);
  c.fillStyle = "#0e2a38"; c.beginPath(); c.moveTo(W, 0); c.lineTo(940, 0); c.bezierCurveTo(860, 190, 1090, 300, 960, 470); c.bezierCurveTo(910, 560, 1010, 610, 990, H); c.lineTo(W, H); c.fill();
  c.strokeStyle = "#2b3b45"; c.lineWidth = 7;
  [[430, 90, 900, 190], [410, 330, 960, 380], [520, 0, 610, H], [740, 0, 700, H], [400, 560, 920, 520]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); });
  c.strokeStyle = color; c.lineWidth = 9; c.lineCap = "round";
  c.beginPath(); c.moveTo(870, H); c.bezierCurveTo(900, 520, 880, 460, 900, 400); c.bezierCurveTo(960, 270, 790, 180, 860, 0); c.stroke();
  c.fillStyle = "#ffffff"; c.beginPath(); c.moveTo(900, 372); c.lineTo(922, 424); c.lineTo(900, 411); c.lineTo(878, 424); c.fill();
  c.textAlign = "left"; c.fillStyle = "#0b1116d9"; c.fillRect(PANE + 26, 26, 340, 96);
  c.fillStyle = "#ffffff"; c.font = `600 28px ${FONT}`; c.fillText(t("Ruta costera"), PANE + 48, 66);
  c.fillStyle = "#a9bcc6"; c.font = `21px ${FONT}`; c.fillText(`${t("Autonomía")} · ${car.rangeKm} km`, PANE + 48, 100);
  c.fillStyle = "#0b1116"; c.fillRect(PANE, H - 74, W - PANE, 74);
  c.textAlign = "center"; c.fillStyle = "#dfe8ec"; c.font = `500 30px ${FONT}`;
  c.fillText("21°", PANE + 90, H - 27); c.fillText(new Date().toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" }), (PANE + W) / 2, H - 27); c.fillText("21°", W - 90, H - 27);
  c.restore();
}

/** Round two-spoke wheel; it follows lane changes. */
function SteeringWheel({ accent }: { accent: string }) {
  const wheel = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!wheel.current) return;
    const angle = THREE.MathUtils.clamp((runtime.lane - runtime.targetLane) * .22, -.6, .6);
    wheel.current.rotation.z = THREE.MathUtils.damp(wheel.current.rotation.z, runtime.driving ? angle : 0, 5, Math.min(dt, .05));
  });
  return <group position={[.72, .905, -.45]} rotation={[0, -Math.PI / 2, 0]}>
    <group rotation={[-.38, 0, 0]}>
      <mesh position={[0, 0, -.17]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.034, .046, .30, 20]}/><meshStandardMaterial color="#12181c" roughness={.7}/></mesh>
      <group ref={wheel}>
        <mesh><torusGeometry args={[.172, .0165, 14, 56]}/><meshStandardMaterial color="#15191c" roughness={.62}/></mesh>
        <RoundedBox args={[.31, .046, .022]} radius={.01} smoothness={3} position={[0, -.006, -.004]}><meshStandardMaterial color="#1b2126" roughness={.5} metalness={.25}/></RoundedBox>
        <RoundedBox args={[.034, .15, .018]} radius={.008} smoothness={3} position={[0, -.092, -.006]}><meshStandardMaterial color="#1b2126" roughness={.5} metalness={.25}/></RoundedBox>
        <RoundedBox args={[.128, .098, .034]} radius={.016} smoothness={4} position={[0, -.004, .004]}><meshStandardMaterial color="#171c20" roughness={.58}/></RoundedBox>
        {[-.102, .102].map(x => <mesh key={x} position={[x, -.004, .011]} rotation={[Math.PI / 2, 0, Math.PI / 2]}><cylinderGeometry args={[.0095, .0095, .017, 16]}/><meshStandardMaterial color="#9aa6ad" metalness={.85} roughness={.3}/></mesh>)}
        <mesh position={[0, .022, .0225]}><planeGeometry args={[.034, .0025]}/><meshBasicMaterial color={accent} toneMapped={false}/></mesh>
      </group>
    </group>
  </group>;
}

/** AERION's own minimalist cockpit: one screen, one wheel, one line of wood. */
export default function Cabin() {
  const display = useMemo(screenTexture, []);
  const ambient = useRef<THREE.MeshBasicMaterial>(null);
  const wood = useMemo(woodTexture, []);
  const clock = useRef(-1);
  const interior = useExperience(s => s.config.interior);
  const finish = INTERIORS.find(item => item.id === interior) ?? INTERIORS[0];
  const signature = useExperience(s => s.config.signature);
  const cabin=useExperience(s=>s.cabinView && (s.driving||s.exploreOpen));
  const dome = useRef<THREE.PointLight>(null);
  const camera=useThree(s=>s.camera);
  const [seated,setSeated]=useState(false);
  const narrow=useThree(s=>s.size.width<768);
  const htmlPortal=useMemo(()=>{
    const layer=document.createElement('div');
    layer.id='aerion-cabin-screen-layer';
    Object.assign(layer.style,{position:'fixed',inset:'0',pointerEvents:'none',zIndex:'66'});
    return {current:layer};
  },[]);
  useEffect(()=>{
    document.body.appendChild(htmlPortal.current);
    return()=>htmlPortal.current.remove();
  },[htmlPortal]);
  const color = SIGNATURES.find(s => s.id === signature)?.hex ?? "#5fe8ff";
  useEffect(() => () => { display.texture.dispose(); wood.dispose(); }, [display, wood]);

  useFrame(({ clock: sceneClock }) => {
    // The HTML layer ignores depth: show it only once the camera sits in front of the screen.
    const inside = cabin && camera.position.x < .7 && camera.position.x > -.9 && Math.abs(camera.position.z) < .6;
    if (inside !== seated) setSeated(inside);
    const time = sceneClock.elapsedTime;
    const rate = runtime.cabin ? 0.12 : 0.6;
    if (time - clock.current < rate) return;
    clock.current = time;
    drawScreen(display.ctx, color, time);
    if (dome.current) dome.current.intensity = runtime.cabin ? 1.5 + runtime.lightState.ambient * 1.6 : 0;
    display.texture.needsUpdate = true;
    if (ambient.current) ambient.current.opacity = 0.2 + runtime.lightState.ambient * 0.65;
  });

  return <group name="AERIONCabin">
    {/* Dashboard: soft top, continuous air slot, oak strip and a recessed lower panel. */}
    <group position={[-.235, .045, 0]}>
    <RoundedBox args={[.50, .15, 2.08]} radius={.045} smoothness={4} position={[1.46, .925, 0]}><meshStandardMaterial color="#343d42" roughness={.88}/></RoundedBox>
    <mesh position={[1.216, .945, 0]}><boxGeometry args={[.012, .016, 1.98]}/><meshStandardMaterial color="#05080a" roughness={.9}/></mesh>
    <RoundedBox args={[.030, .056, 2.02]} radius={.008} smoothness={3} position={[1.215, .895, 0]}><meshStandardMaterial map={wood} roughness={.58}/></RoundedBox>
    <mesh position={[1.206, .862, 0]}><boxGeometry args={[.010, .005, 2.0]}/><meshBasicMaterial color={color} toneMapped={false}/></mesh>
    <RoundedBox args={[.30, .34, 1.90]} radius={.05} smoothness={4} position={[1.42, .68, 0]}><meshStandardMaterial color={finish.hex} roughness={.86}/></RoundedBox>

    </group>

    {/* Floating central screen, slightly turned to the driver. */}
    <group position={[.93, .925, .17]} rotation={[0, -Math.PI / 2 - .05, 0]}>
      <RoundedBox args={[.975, .555, .018]} radius={.009} smoothness={4} position={[0, 0, -.0125]}><meshStandardMaterial color="#0a0d0f" metalness={.6} roughness={.3}/></RoundedBox>
      <mesh><planeGeometry args={[.95, .5257]}/><meshBasicMaterial map={display.texture} toneMapped={false}/></mesh>
      <mesh position={[0, -.10, -.09]} rotation={[-.35, 0, 0]}><boxGeometry args={[.13, .10, .15]}/><meshStandardMaterial color="#12171a" metalness={.5} roughness={.4}/></mesh>
      {seated && <Html transform portal={htmlPortal} position={[narrow ? 0 : .155, 0, .008]} distanceFactor={narrow ? 1.0 : .79} zIndexRange={[66, 65]} style={{ width: 320 }}><CabinAssistant/></Html>}
    </group>
    {/* Always mounted: toggling a light would recompile every material. */}
    <pointLight ref={dome} position={[.15, 1.32, 0]} color="#fff1e0" intensity={0} distance={3.2} decay={1.6}/>
    <SteeringWheel accent={color}/>

    {/* Low console with armrest and two charging pads. */}
    <RoundedBox args={[1.02, .20, .27]} radius={.035} smoothness={4} position={[.52, .44, 0]}><meshStandardMaterial color="#1a2024" roughness={.8}/></RoundedBox>
    <RoundedBox args={[.36, .035, .245]} radius={.016} smoothness={3} position={[.24, .552, 0]}><meshStandardMaterial color={finish.hex} roughness={.85}/></RoundedBox>
    <RoundedBox args={[.25, .012, .235]} radius={.006} smoothness={3} position={[.87, .544, 0]} rotation={[0, 0, .10]}><meshStandardMaterial color="#070a0c" roughness={.28} metalness={.3}/></RoundedBox>
    {[.52, .63].map(x => <mesh key={x} position={[x, .5425, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[.036, .043, 28]}/><meshStandardMaterial color="#8d999f" metalness={.8} roughness={.35}/></mesh>)}

    {[-0.79, 0.79].map(z => <mesh key={z} position={[0.15,0.63,z]}><boxGeometry args={[1.72,0.009,0.014]}/><meshBasicMaterial ref={z<0?ambient:undefined} color={color} transparent opacity={0.7} toneMapped={false}/></mesh>)}
  </group>;
}
