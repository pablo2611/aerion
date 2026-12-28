import { t, formatNumber } from "../i18n";
export { formatNumber };
import widths from "../fonts/displayWidths.json";
import { useEffect, useRef, useState, type ReactNode, type CSSProperties, type KeyboardEvent } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CHAPTERS } from "../data/content";

gsap.registerPlugin(ScrollTrigger);

const finePointer = () =>
  typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;


export const goTo = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth" });

/** Arrow keys inside a role="radiogroup", as assistive technology announces them. */
export function radioKeys(event: KeyboardEvent<HTMLElement>) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  if (!step) return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]'));
  const index = items.indexOf(document.activeElement as HTMLElement);
  if (index < 0) return;
  event.preventDefault();
  const next = items[(index + step + items.length) % items.length];
  next.focus();
  next.click();
}

/* ---------------------------- headline ----------------------------- */

/** Sizes itself so the longest line always fits its column: no word is ever clipped. */
export function Headline({ lines, outline = [], max }: { lines: string[]; outline?: number[]; max: string }) {
  // Real glyph widths (in em), so any language fits: "SCULPTED" is far wider than "SILENCIO".
  const longest = Math.max(...lines.map((line) => [...line].reduce((sum, char) => sum + ((widths as Record<string, number>)[char] ?? 1.1), 0)));
  return (
    <h2 className="headline font-display font-extrabold" style={{ "--em-width": longest.toFixed(2), "--max": max } as CSSProperties}>
      {lines.map((line, i) => (
        <span key={line} className={`headline-line ${outline.includes(i) ? "text-outline" : ""}`} data-rv="up">{line} </span>
      ))}
    </h2>
  );
}

export function NextChapter({ to, label }: { to: string; label: string }) {
  return (
    <button onClick={() => goTo(to)} className="group ml-auto flex min-h-11 shrink-0 items-center gap-3 font-mono-tech text-[12px] tracking-[0.2em] uppercase opacity-80 transition-opacity hover:opacity-100" data-rv="fade">
      <span className="hidden sm:inline">{t("Siguiente —")}</span> {label}
      <span aria-hidden="true" className="inline-block transition-transform duration-500 group-hover:translate-x-1.5">→</span>
    </button>
  );
}

/* ---------------------------- magnetic ----------------------------- */

export function Magnetic({
  children,
  className,
  strength = 0.32,
  as: Tag = "a",
  ...rest
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
  as?: any;
  [key: string]: any;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !finePointer() || prefersReduced()) return;
    let raf = 0;
    const onMove = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() =>
        el.style.transform = `translate3d(${dx * strength}px, ${dy * strength}px, 0)`
      );
    };
    const onLeave = () => {
      el.style.transform = "translate3d(0,0,0)";
    };
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, [strength]);
  return (
    <Tag ref={ref} className={`magnetic ${className ?? ""}`} {...rest}>
      {children}
    </Tag>
  );
}

/* --------------------------- cine video ---------------------------- */

export function CineVideo({
  src,
  poster,
  className = "",
  videoClassName = "",
  alt = "",
}: {
  src: string;
  poster: string;
  className?: string;
  videoClassName?: string;
  alt?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [loaded, setLoaded] = useState(false);
  const inView = useRef(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[0];
        inView.current = e.isIntersecting;
        if (e.isIntersecting) setLoaded(true);
        const v = video.current;
        if (v) {
          if (e.isIntersecting && !document.hidden && !prefersReduced()) v.play().catch(() => {});
          else v.pause();
        }
      },
      { rootMargin: "0px" }
    );
    io.observe(el);
    const syncVideo = () => {
      const v = video.current;
      if (!v) return;
      if (inView.current && !document.hidden && !prefersReduced()) void v.play().catch(() => {});
      else v.pause();
    };
    document.addEventListener("visibilitychange",syncVideo);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange",syncVideo); };
  }, []);

  return (
    <div ref={wrap} className={`relative overflow-hidden ${className}`} role={alt ? "img" : "presentation"} aria-label={alt}>
      {!loaded ? (
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${poster})` }} />
      ) : (
        <video
          ref={video}
          className={`absolute inset-0 h-full w-full object-cover ${videoClassName}`}
          src={src}
          poster={poster}
          muted
          loop
          playsInline
          preload="metadata"
          onLoadedData={e => { if (inView.current && !document.hidden && !prefersReduced()) void e.currentTarget.play().catch(() => {}); }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}

/* ----------------------------- kicker ------------------------------ */

export function Kicker({ index, label, className = "" }: { index: string; label: string; className?: string }) {
  return (
    <div className={`flex items-center gap-3 font-mono-tech text-[12px] sm:text-[12px] tracking-[0.32em] uppercase opacity-80 ${className}`}>
      <span className="inline-block h-px w-8 sm:w-12 bg-current opacity-75" data-rv="line" />
      <span>{index} // {label}</span>
    </div>
  );
}

/* ---------------------- scrub-driven counter ----------------------- */

export function Counter({
  to,
  dec = 0,
  sectionId,
  className = "",
}: {
  to: number;
  dec?: number;
  sectionId: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    const sec = document.getElementById(sectionId);
    if (!el || !sec) return;
    const fmt = (v: number) => {
      el.textContent = formatNumber(v, dec);
    };
    fmt(0);
    const st = ScrollTrigger.create({
      trigger: sec,
      start: "top 85%",
      end: "top 15%", // full value by the time the chapter fills the screen
      scrub: 0.8,
      onUpdate: (self) => fmt(self.progress * to),
    });
    return () => st.kill();
  }, [sectionId, to, dec]);
  return (
    <span ref={ref} className={className}>
      0
    </span>
  );
}

/* ---------------------------- hotspots ----------------------------- */

export function Hotspot({
  x,
  y,
  title,
  body,
  className = "",
}: {
  x: string;
  y: string;
  title: string;
  body: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`absolute ${className}`} style={{ left: x, top: y }}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={title}
        data-cursor
        data-cursor-label="VIEW"
        className="hotspot-dot relative block h-5 w-5"
      >
        <span className={`hotspot-pulse absolute inset-0 rounded-full ${open ? "opacity-0" : ""}`} />
        <span className={`absolute inset-[7px] rounded-full ${open ? "bg-ion" : "bg-current"}`} />
      </button>
      <div
        className={`hotspot-panel absolute left-1/2 top-7 z-20 w-60 -translate-x-1/2 ${
          open ? "hotspot-panel-open" : ""
        }`}
        role="region"
        aria-hidden={!open}
      >
        <p className="font-display text-[13px] font-bold tracking-wide">{title}</p>
        <p className="mt-1.5 text-[12px] leading-relaxed opacity-75">{body}</p>
      </div>
    </div>
  );
}

/* ----------------------- section shell ----------------------------- */

export function SectionShell({
  id,
  chapter,
  height,
  children,
  style,
  flow = false,
}: {
  id: string;
  chapter: string;
  height: string;
  children: ReactNode;
  style?: CSSProperties;
  flow?: boolean;
}) {
  return (
    <section id={id} data-chapter={chapter} className={flow ? "story-chapter-flow relative" : "story-chapter relative"} style={flow ? style : { "--chapter-height": height, "--chapter-mobile-height": `${Math.max(135, parseFloat(height) * 0.82)}svh`, ...style } as CSSProperties} aria-label={CHAPTERS.find((c) => c.id === chapter)?.label ?? chapter}>
      <div className={flow ? "w-full" : "chapter-stage sticky top-0 h-[100dvh] min-h-[560px] w-full overflow-hidden"}>{children}</div>
    </section>
  );
}
