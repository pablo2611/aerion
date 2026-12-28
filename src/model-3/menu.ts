// Índice de la página: un botón de cristal en la cabecera que despliega las paradas.
export class Menu {
  open = false; private btn: HTMLButtonElement; private nav: HTMLElement; private p = -1; private links: HTMLAnchorElement[];
  constructor(btn: HTMLButtonElement, nav: HTMLElement, private cue: (open: boolean) => void) {
    this.btn = btn; this.nav = nav; this.links = [...nav.querySelectorAll("a")]; nav.inert = true;
    btn.addEventListener("click", () => this.set(!this.open)); this.links.forEach((a) => a.addEventListener("click", () => this.set(false)));
    addEventListener("keydown", (e) => { if (!this.open) return; if (e.key === "Escape") { this.set(false); btn.focus(); } const i = this.links.indexOf(document.activeElement as HTMLAnchorElement), d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0; if (d) { e.preventDefault(); this.links[(i + d + this.links.length) % this.links.length].focus(); } });
    addEventListener("pointerdown", (e) => { if (this.open && !nav.contains(e.target as Node) && !btn.contains(e.target as Node)) this.set(false); });
  }
  set(v: boolean) { if (v === this.open) return; this.open = v; this.nav.inert = !v; this.nav.classList.toggle("open", v); this.btn.setAttribute("aria-expanded", String(v)); this.cue(v); if (v) (this.links.find((a) => a.hasAttribute("aria-current")) ?? this.links[0]).focus({ preventScroll: true }); }
  /** nombre de la parada y cuánto queda */
  at(i: number) { const s = this.btn.querySelector("span")!; s.textContent = this.links[i].textContent; }
  update(p: number) { if (Math.abs(p - this.p) < 0.002) return; this.p = p; this.btn.style.setProperty("--p", p.toFixed(3)); }
}
