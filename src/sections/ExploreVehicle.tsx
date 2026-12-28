import { t } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { VEHICLE_HOTSPOTS } from "../data/content";
import { setVehicleHotspot, setVehicleView, type VehicleView, vehicleCamera, useExperience } from "../store";

const VIEWS: { id: VehicleView; label: string }[] = [
  { id: "front", label: t("Frente") },
  { id: "front3q", label: t("Perspectiva") },
  { id: "side", label: t("Lateral") },
  { id: "rear", label: t("Trasera") },
  { id: "detail", label: t("Detalle") },
  { id: "interior", label: t("Entrar a cabina") },
];

const PIN_POSITIONS = [
  "left-[68%] top-[49%]",
  "left-[62%] top-[66%]",
  "left-[29%] top-[56%]",
  "left-[47%] top-[70%]",
  "left-[70%] top-[43%]",
  "left-[47%] top-[40%]",
];

export default function ExploreVehicle() {
  const open = useExperience((s) => s.exploreOpen);
  const rolling = useExperience(s => s.showroomWheels);
  const setRolling = useExperience(s => s.setShowroomWheels);
  const reduced = useExperience(s => s.reducedMotion);
  const doorsOpen = useExperience(s => s.doorsOpen);
  const cabin = useExperience(s => s.cabinView);
  const headlights = useExperience(s => s.headlightsOn);
  const quality = useExperience(s => s.quality);
  const [selectedView, setView] = useState<VehicleView>("front3q");
  const active = useExperience((s) => s.activeHotspot);
  const setExplore = useExperience((s) => s.setExplore);
  const setHotspot = useExperience((s) => s.setHotspot);
  const drag = useRef({ active: false, x: 0, y: 0, at: 0 });
  const closeButton = useRef<HTMLButtonElement>(null);
  const [pinsVisible, setPinsVisible] = useState(true);

  useEffect(() => {
    if (!open) return;
    setPinsVisible(window.innerWidth >= 768);
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setExplore(false);
        setHotspot(null);
      }
    };
    const pinsTimer = window.setInterval(() => {
      if (performance.now() - vehicleCamera.lastInput > 3100) setPinsVisible(false);
    }, 500);
    window.addEventListener("keydown", onKey);
    const opener = document.activeElement as HTMLElement | null;
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      // The page is still inert during this cleanup; give focus back afterwards.
      requestAnimationFrame(() => opener?.focus({ preventScroll: true }));
      document.documentElement.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      window.clearInterval(pinsTimer);
    };
  }, [open, setExplore, setHotspot]);

  if (!open) return null;
  const selected = VEHICLE_HOTSPOTS.find((h) => h.id === active);
  const pickHotspot = (id: string) => {
    setPinsVisible(false);
    setHotspot(id);
    setVehicleHotspot(id);
  };
  const reset = () => {
    setPinsVisible(true);
    setHotspot(null);
    setVehicleView("front3q");
  };
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cabin) return;
    drag.current = { active: true, x: e.clientX, y: e.clientY, at: performance.now() };
    e.currentTarget.setPointerCapture(e.pointerId);
    vehicleCamera.lastInput = performance.now();
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current.active) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    const elapsed = Math.max(0.016, (performance.now() - drag.current.at) / 1000);
    drag.current.x = e.clientX;
    drag.current.y = e.clientY;
    drag.current.at = performance.now();
    vehicleCamera.targetYaw -= dx * 0.006;
    vehicleCamera.targetPitch = Math.max(-0.1, Math.min(0.48, vehicleCamera.targetPitch - dy * 0.0045));
    vehicleCamera.yawVelocity = (-dx * 0.006) / elapsed;
    vehicleCamera.pitchVelocity = (-dy * 0.0045) / elapsed;
    vehicleCamera.lastInput = performance.now();
    if (Math.abs(dx) + Math.abs(dy) > 2) setPinsVisible(false);
  };
  const onUp = () => {
    drag.current.active = false;
    vehicleCamera.lastInput = performance.now();
  };

  return (
    <section className="fixed inset-0 z-[21] text-white" role="dialog" aria-modal="true" aria-label={t("Explorar AERION ONE en 360 grados")}>
      {/* This transparent surface drives the camera; controls live above it. */}
      <div
        className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
        tabIndex={0}
        role="group"
        style={{ touchAction: "none" }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={(e) => {
          if (cabin) return;
          vehicleCamera.targetRadius = Math.max(2.45, Math.min(9.5, vehicleCamera.targetRadius + e.deltaY * 0.006));
          vehicleCamera.lastInput = performance.now();
        }}
        onKeyDown={e => {
          if (cabin) return;
          if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)) e.preventDefault();
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") vehicleCamera.targetYaw += e.key === "ArrowLeft" ? 0.2 : -0.2;
          if (e.key === "ArrowUp" || e.key === "ArrowDown") vehicleCamera.targetPitch = Math.max(-0.1,Math.min(0.48,vehicleCamera.targetPitch+(e.key === "ArrowUp"?0.08:-0.08)));
          vehicleCamera.lastInput = performance.now();
        }}
        aria-label={t("Girar coche: arrastra o usa las flechas. Rueda del ratón para acercar.")}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-[22] flex items-start justify-between px-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-10 sm:pt-7">
        <div className="explore-chrome pointer-events-auto max-w-[230px] border border-white/20 bg-black/30 px-4 py-3 backdrop-blur-sm sm:max-w-none">
          <p className="font-mono-tech text-[12px] tracking-[0.35em] text-ion">{t("AERION ONE / EXPOSICIÓN")}</p>
          <p className="mt-1.5 font-display text-sm font-bold tracking-wide">{cabin ? t("CABINA AERION") : t("CONCESIONARIO — 360°")}</p>
          <p className="mt-2 text-xs text-white/80">{cabin ? t("Volante y gran pantalla central") : t("Abre las puertas y descubre el interior")}</p>
        </div>
        <button
          ref={closeButton}
          onClick={() => { setExplore(false); setHotspot(null); }}
          className="pointer-events-auto explore-close flex h-11 items-center gap-3 border border-white/25 bg-black/30 px-4 font-mono-tech text-[12px] tracking-[0.28em] uppercase backdrop-blur-sm transition-colors hover:border-ion hover:text-ion"
          data-cursor
        >
          <span className="text-lg leading-none">×</span>{" "}{t("Cerrar")}
        </button>
      </div>

      {/* Discreet pins align to the default front 3/4 composition. The list below is the accessible counterpart. */}
      <div className={`absolute inset-0 z-[23] transition-opacity duration-400 ${active || cabin || !pinsVisible ? "pointer-events-none opacity-0" : ""}`} aria-hidden={Boolean(active) || cabin || !pinsVisible}>
        {VEHICLE_HOTSPOTS.map((hotspot, i) => (
          <button
            key={hotspot.id}
            onClick={() => pickHotspot(hotspot.id)}
            className={`explore-pin absolute ${PIN_POSITIONS[i]} h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ion/75 bg-[#071016]/70 text-[12px] text-ion backdrop-blur-sm`}
            aria-label={`${t("Vista")}: ${hotspot.title}`}
          >
            <span className="absolute inset-[8px] rounded-full bg-ion" />
          </button>
        ))}
      </div>

      <div className="showroom-controls pointer-events-none absolute inset-x-0 bottom-0 z-[24] px-3 pb-[max(0.8rem,env(safe-area-inset-bottom))] sm:px-10 sm:pb-6">
        <div className="showroom-views pointer-events-auto mx-auto flex max-w-max flex-wrap justify-center gap-1 border border-white/20 bg-[#06090e]/95 p-1.5">
          {VIEWS.map((view) => (
            <button
              key={view.id}
              onClick={() => { setView(view.id); setHotspot(null); setPinsVisible(false); setVehicleView(view.id); }}
              aria-pressed={view.id === "interior" ? cabin : !cabin && view.id === selectedView}
              className="px-2.5 py-2 font-mono-tech text-[12px] tracking-[0.19em] uppercase text-white/65 transition-colors hover:bg-white/10 hover:text-ion sm:px-3 sm:text-[12px]"
              data-cursor
            >
              {view.label}
            </button>
          ))}
        </div>
        <div className="showroom-actions pointer-events-auto mt-2 flex flex-wrap justify-center gap-2">
          <button onClick={() => { useExperience.setState({ doorsOpen: !doorsOpen }); setPinsVisible(false); }} aria-pressed={doorsOpen}>
            {doorsOpen ? t("Cerrar puertas") : t("Abrir puertas")}
          </button>
          <button onClick={() => useExperience.setState({headlightsOn: !headlights})} aria-pressed={headlights}>{headlights ? t("Apagar faros") : t("Encender faros")}</button>
          <button onClick={() => setRolling(!rolling)} disabled={reduced || doorsOpen} aria-pressed={rolling && !reduced && !doorsOpen} data-cursor>
            {doorsOpen || reduced ? t("Llantas detenidas") : rolling ? t("Pausar llantas") : t("Activar llantas")}
          </button>
        </div>
        <p className="pointer-events-none mt-2 text-center text-xs text-white/85">
          {cabin ? t("Conducción IA conceptual · selecciona una vista para salir") : t("Arrastra para girar · scroll para acercar")} · {quality === "LOW" ? t("Modo ligero") : t("Calidad automática")}
        </p>
      </div>

      <aside className={`pointer-events-auto absolute bottom-[6.5rem] right-5 z-[25] w-[min(20rem,calc(100vw-2.5rem))] border border-ion/35 bg-[#081018]/95 p-5 backdrop-blur-md transition-all duration-500 sm:right-10 sm:bottom-28 ${selected ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`} aria-live="polite">
        {selected && <>
          <div className="flex items-start justify-between gap-5">
            <div>
              <p className="font-mono-tech text-[12px] tracking-[0.3em] text-ion">{selected.label}{" "}{t("/ COMPONENTE")}</p>
              <h2 className="mt-1.5 font-display text-xl font-extrabold">{selected.title}</h2>
            </div>
            <button onClick={reset} className="font-mono-tech text-[12px] tracking-[0.22em] text-white/65 hover:text-ion">{t("VOLVER")}</button>
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-white/75">{selected.body}</p>
        </>}
      </aside>

      <div className="sr-only">
        <p>{t("Componentes de AERION ONE.")}</p>
        {VEHICLE_HOTSPOTS.map((hotspot) => <button key={hotspot.id} onClick={() => pickHotspot(hotspot.id)}>{hotspot.title}</button>)}
      </div>
    </section>
  );
}
