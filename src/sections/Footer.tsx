import { t } from "../i18n";
import { BRAND, CHAPTERS } from "../data/content";
import { AERION_MODEL, MODEL_CREDITS } from "../data/model";

export default function Footer() {
  return (
    <footer className="relative z-10 border-t border-white/10 bg-[#030408] px-5 py-14 sm:px-10">
      <nav aria-label={t("Capítulos")} className="mb-12 flex flex-wrap gap-x-6 gap-y-3 border-b border-white/15 pb-8">
        {CHAPTERS.map(chapter => <a key={chapter.id} href={`#${chapter.id}`} className="py-2 text-sm text-white/80 hover:text-ion">{chapter.label}</a>)}
      </nav>
      <div className="grid gap-10 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="font-display text-2xl font-extrabold tracking-[0.3em]">AERION</p>
          <p className="mt-3 max-w-xs text-[13px] leading-relaxed opacity-75">
            {BRAND.tagline}{" "}{t("Una nueva generación de gran turismo eléctrico, imaginada para Génova 2027.")}
          </p>
        </div>
        <div className="md:col-span-3">
          <p className="font-mono-tech text-[12px] tracking-[0.35em] opacity-75">{t("SISTEMAS")}</p>
          <ul className="mt-4 space-y-2 text-[13px] opacity-80">
            <li>{t("Propulsión Triax Vortech")}</li>
            <li>IonVault 120 · CryoLoop</li>
            <li>{t("Aerodinámica activa AeroWeave")}</li>
            <li>Halomind · Neural Path</li>
            <li>{t("Iluminación LumenSig")}</li>
          </ul>
        </div>
        <div className="md:col-span-2">
          <p className="font-mono-tech text-[12px] tracking-[0.35em] opacity-75">{t("TECNOLOGÍA")}</p>
          <ul className="mt-4 space-y-2 text-[13px] opacity-80">
            <li>React · Three.js</li>
            <li>GSAP ScrollTrigger</li>
            <li>{t("Shaders GLSL")}</li>
            <li>WebAudio — SonicCore</li>
          </ul>
        </div>
        <div className="md:col-span-2">
          <p className="font-mono-tech text-[12px] tracking-[0.35em] opacity-75">{t("COLORES")}</p>
          <div className="mt-4 flex gap-2">
            {["#5fe8ff", "#0c0e11", "#e6e8e3", "#ff5a2a", "#9aa1a8"].map((c) => (
              <span key={c} className="h-5 w-5 rounded-full border border-white/20" style={{ backgroundColor: c }} title={c} />
            ))}
          </div>
        </div>
      </div>
      <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-[13px] text-white/75 sm:flex-row sm:items-center sm:justify-between">
        <p>{t("AERION ONE es un concepto ficticio. Todas las cifras son simuladas.")}</p>
        <p>{t("Vídeo: Rob Zohrab y Nicola Narracci (Pexels) · Render en tiempo real")}</p>
      </div>
      <div className="mt-5 max-w-5xl border-t border-white/10 pt-5 text-[13px] leading-relaxed text-white/75">
        <p>{MODEL_CREDITS}</p>
        <p className="mt-3">{t("Sonido del motor de carrera: domasx2, CC0. Normalizado y adaptado para AERION.")}{" "}<a href="https://opengameart.org/content/racing-car-engine-sound-loops" target="_blank" rel="noreferrer" className="underline hover:text-ion">{t("Fuente del audio")}</a></p>
        <p className="mt-3">{t("Entorno costero: Poly Haven, CC0 (Coastal Cliff 01, Boulder 01 y Pine Sapling Small), con escenario de Blender y mallas optimizadas para la web.")}{" "}<a href={`${import.meta.env.BASE_URL}environment/SOURCES.md`} className="underline hover:text-ion" target="_blank" rel="noreferrer">{t("Créditos del entorno")}</a></p>
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          <a href={AERION_MODEL.source} target="_blank" rel="noreferrer" className="transition-colors hover:text-ion">{t("Modelo original")}</a>
          <a href={AERION_MODEL.licenseUrl} target="_blank" rel="noreferrer" className="transition-colors hover:text-ion">{t("Licencia CC BY 4.0")}</a>
          <span>{AERION_MODEL.optimization}</span>
        </p>
        <p className="mt-3">
          {t("Imágenes de la cabina: capturas de la escena 3D. Imagen del concesionario: generada con IA. Las marcas de IA solo identifican enlaces a sus plataformas.")}
        </p>
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          <a href={`${import.meta.env.BASE_URL}images/GENERATED.md`} target="_blank" rel="noreferrer" className="transition-colors hover:text-ion">{t("Notas de las imágenes")}</a>
          <a href={`${import.meta.env.BASE_URL}icons/CREDITS.md`} target="_blank" rel="noreferrer" className="transition-colors hover:text-ion">{t("Créditos de los logotipos")}</a>
          <a href="https://developer.android.com/design/ui/cars/guides/ux-requirements/communicate-app-by-voice" target="_blank" rel="noreferrer" className="transition-colors hover:text-ion">{t("Referencia de voz en automoción")}</a>
        </p>
      </div>
    </footer>
  );
}

