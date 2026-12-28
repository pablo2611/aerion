// Una semana en siete tubos de luz: lo que queda en la batería cada noche y las noches que se enchufa.
import * as THREE from "three";

const DAYS = ["L", "M", "X", "J", "V", "S", "D"], H = 2.2, R = 0.17;
export interface Day { from: number; to: number; plug: boolean }
/** reparte la semana: sale llena el lunes y se enchufa la noche en que no llega para el día siguiente */
export function plan(km: number, range: number): Day[] {
  let left = range; return DAYS.map(() => { const from = left / range; left = Math.max(0, left - km); const to = left / range, plug = left < km; if (plug) left = range; return { from, to, plug }; });
}

export class Week {
  root = new THREE.Group(); busy = false;
  private t: { g: THREE.Group; u: { a: { value: number }; b: { value: number }; p: { value: number }; o: { value: number }; c: { value: THREE.Color } }; day: THREE.SpriteMaterial; bolt: THREE.SpriteMaterial; bs: THREE.Sprite }[] = [];
  constructor() {
    const geo = new THREE.CapsuleGeometry(R, H - 2 * R, 10, 28); geo.translate(0, H / 2, 0);
    for (const d of DAYS) {
      const u = { a: { value: 0 }, b: { value: 0 }, p: { value: 0 }, o: { value: 0 }, c: { value: new THREE.Color() } };
      const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, toneMapped: false,
        vertexShader: "varying float y; varying vec3 n; varying vec3 e; void main(){ y=position.y; n=normalize(normalMatrix*normal); vec4 q=modelViewMatrix*vec4(position,1.); e=normalize(-q.xyz); gl_Position=projectionMatrix*q; }",
        fragmentShader: `uniform float a,b,p,o; uniform vec3 c; varying float y; varying vec3 n; varying vec3 e;
          void main(){ float f=max(dot(normalize(n),normalize(e)),0.), rim=pow(1.-f,2.4), h=y/${H.toFixed(2)};
          float on=1.-smoothstep(b-.004,b+.004,h), was=(1.-smoothstep(a-.004,a+.004,h))*(1.-on), edge=exp(-pow((h-b)*60.,2.))*step(.02,b);
          vec3 w=mix(vec3(.93,.95,1.),c*1.25,p), col=w*on*(.62+.38*f)+w*was*.24+vec3(.75,.8,.9)*rim*.5+w*edge*.35;
          gl_FragColor=vec4(col, o*max(max(on*.96,was*.34),.07+rim*.6));
          #include <colorspace_fragment>
          }` });
      const g = new THREE.Group(), tube = new THREE.Mesh(geo, m); tube.renderOrder = 3; g.add(tube);
      const day = this.mark((x) => { x.font = '700 84px "Instrument Sans", sans-serif'; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(d, 64, 68); }), bolt = this.mark((x) => { x.beginPath(); [[74, 12], [30, 72], [60, 72], [52, 116], [98, 54], [68, 54]].forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); });
      const ds = new THREE.Sprite(day), bs = new THREE.Sprite(bolt); ds.position.y = H + 0.3; ds.scale.setScalar(0.42); bs.position.y = -0.27; ds.renderOrder = bs.renderOrder = 4; g.add(ds, bs); this.root.add(g); this.t.push({ g, u, day, bolt, bs });
    }
    this.root.visible = false;
  }
  private mark(draw: (g: CanvasRenderingContext2D) => void) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!; g.fillStyle = "#fff"; draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0 }); }
  /** k: presencia 0..1; gap: separación entre días */
  update(k: number, days: Day[], dt: number, gap: number, size: number, acc: THREE.Color, calm: boolean) {
    this.root.visible = k > 0.002; if (!this.root.visible) { this.busy = false; this.t.forEach((q) => { q.u.a.value = q.u.b.value = 0; }); return; }
    let e = 0; const s = calm ? 1 : 1 - Math.exp(-dt * 8);
    this.t.forEach((q, i) => {
      const d = days[i], go = Math.min(1, Math.max(0, k * 2.2 - i * 0.2)), o = go * go * (3 - 2 * go); const to = (v: { value: number }, x: number) => { const w = (x - v.value) * s; v.value += w; e += Math.abs(w); };
      to(q.u.a, d.from * o); to(q.u.b, d.to * o); to(q.u.p, d.plug ? 1 : 0); q.u.o.value = o; q.u.c.value.copy(acc);
      q.g.position.set((i - 3) * gap, 0, 0); q.g.scale.setScalar(size); q.day.opacity = o * 0.92; q.bolt.opacity = o * q.u.p.value; q.bolt.color.copy(acc).multiplyScalar(1.5); q.bs.scale.setScalar(0.36 * (0.6 + 0.4 * q.u.p.value));
    });
    this.busy = e > 0.0005;
  }
}
