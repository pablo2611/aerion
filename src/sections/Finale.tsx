import { t } from "../i18n";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SectionShell, Kicker, Magnetic, CineVideo, formatNumber, goTo } from "../components/ui";
import { useReveal } from "../hooks/useReveal";
import { BRAND, CHAPTERS, COPY, INTERIORS, MEDIA, PAINTS, SIGNATURES, WHEELS, configPrice } from "../data/content";
import { configLink } from "../data/savedConfig";
import { useExperience } from "../store";
import { sonic } from "../audio";
import { prefersReduced } from "../utils/motion";

gsap.registerPlugin(ScrollTrigger);

const nameOf = (options: { id: string; name: string }[], id: string) => options.find((option) => option.id === id)?.name ?? "—";

export default function Finale() {
  const root = useRef<HTMLDivElement>(null);
  const speed = useRef<HTMLDivElement>(null);
  useReveal(root);
  const config = useExperience((s) => s.config);
  const [copied, setCopied] = useState(false);
  const [manualLink, setManualLink] = useState("");
  const c = COPY.finale;

  useEffect(() => { setCopied(false); setManualLink(""); }, [config]);

  useEffect(() => {
    const sec = document.getElementById("finale");
    if (!sec || !speed.current || prefersReduced()) return;
    const st = ScrollTrigger.create({
      trigger: sec,
      start: "top 80%",
      end: "bottom bottom",
      scrub: 1,
      onUpdate: (self) => (speed.current!.style.opacity = String(self.progress * 0.9)),
    });
    return () => st.kill();
  }, []);

  const share = async () => {
    const url = configLink(config);
    sonic.blip();
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ title: "Mi AERION ONE", url }); return; }
      catch (error) { if ((error as DOMException).name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); setCopied(true); }
    catch { setManualLink(url); }
  };

  const summary = [
    [t("Pintura"), nameOf(PAINTS, config.paint)],
    [t("Llantas"), nameOf(WHEELS, config.wheel)],
    [t("Interior"), nameOf(INTERIORS, config.interior)],
    [t("Firma"), nameOf(SIGNATURES, config.signature)],
    [t("Total"), `US$ ${formatNumber(configPrice(config))}`],
  ];

  return (
    <SectionShell id="finale" chapter="finale" height={CHAPTERS[8].height}>
      <div ref={root} className="relative h-full w-full">
        <div className="pointer-events-none absolute inset-0 opacity-[0.16] mix-blend-screen" aria-hidden="true">
          <CineVideo src={MEDIA.speedStreaks.src} poster={MEDIA.speedStreaks.poster} className="h-full w-full" />
        </div>
        <div ref={speed} className="speedlines pointer-events-none absolute inset-0" style={{ opacity: 0 }} aria-hidden="true" />

        <div className="finale-content relative flex h-full flex-col items-center justify-center px-5 pt-20 text-center">
          <Kicker index="09" label={t("Tu AERION")} />
          <h2 aria-label={BRAND.model} className="mt-6 select-none font-display text-[clamp(2.8rem,min(9vw,15vh),9rem)] font-extrabold leading-[0.9] tracking-[-0.02em]" data-rv="up">
            <span aria-hidden="true" className="block">AERION</span>
            <span aria-hidden="true" className="block text-outline">ONE</span>
          </h2>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed opacity-85" data-rv="up">{c.body}</p>
          <dl className="finale-summary" data-rv="up">
            {summary.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
          <div className="pointer-events-auto mt-7 flex flex-col items-center gap-3 sm:flex-row" data-rv="up">
            <Magnetic as="button" onClick={() => void share()} className="btn-solid">{copied ? c.copied : c.share}</Magnetic>
            <Magnetic as="button" onClick={() => goTo("configurator")} className="btn-ghost">{c.edit}</Magnetic>
          </div>
          <p className="sr-only" role="status">{copied ? t("Enlace copiado") : ""}</p>
          {manualLink && <label className="mt-4 w-full max-w-md text-sm">{t("Copia este enlace")}<input readOnly value={manualLink} onFocus={(e) => e.currentTarget.select()} className="mt-2 w-full border border-white/40 bg-black/60 p-3 text-white" /></label>}
          <p className="mt-6 max-w-md text-[13px] opacity-75">{c.note}</p>
        </div>
      </div>
    </SectionShell>
  );
}
