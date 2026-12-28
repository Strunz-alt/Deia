import type { Renderer } from '../render/renderer';
import type { Sim } from '../sim/sim';
import { glance, glanceHtml, refAt, type Ref } from './glance';
import { prefs } from './prefs';

/** Cuánto hace que el cursor está sobre lo mismo, y si ya toca mostrarlo. */
export interface Dwell { key: string; since: number; still: number; shown: boolean; deep: boolean; /** Última vez que hubo una ficha a la vista. */ last: number }
export const rest = (): Dwell => ({ key: '', since: 0, still: 0, shown: false, deep: false, last: -1e9 });
/** Pasar de una cosa a otra con la ficha abierta no vuelve a esperar todo. */
const AGAIN = 90;
export function dwell(d: Dwell, key: string, now: number, moved: boolean, delay: number, more: number, shift = false): Dwell {
  if (!key) return { ...rest(), last: d.shown ? now : d.last }; const same = key === d.key, since = same ? d.since : now, still = moved || !same ? now : d.still, warm = now - (d.shown ? now : d.last) < 400, shown = (same && d.shown) || now - since >= (warm ? Math.min(AGAIN, delay) : delay);
  return { key, since, still, shown, deep: shown && (shift || (same && d.deep) || (now - since >= delay + more && now - still >= more)), last: shown ? now : d.last };
}
/** Dónde va la ficha: junto al cursor sin taparlo, y siempre entera dentro del hueco libre. */
export function place(x: number, y: number, w: number, h: number, box: { l: number; t: number; r: number; b: number }, gap = 20): [number, number] {
  const right = x + gap + w <= box.r, left = x - gap - w >= box.l; let X = right ? x + gap : left ? x - gap - w : Math.max(box.l, Math.min(box.r - w, x - w / 2)), Y = right || left ? y + 10 : y + gap;
  if (Y + h > box.b) Y = right || left ? box.b - h : y - gap - h; X = Math.max(box.l, Math.min(X, box.r - w)); Y = Math.max(box.t, Y); return [Math.round(X), Math.round(Y)];
}

export interface HoverHost { sim(): Sim; view(): Renderer; /** Ahora no corresponde mostrar nada. */ off(): boolean; /** Hueco del mapa sin barras ni ventanas, en píxeles de pantalla. */ box(): { l: number; t: number; r: number; b: number } }
/** Sigue al cursor sobre el mapa. Un solo recuadro, que se rellena; sólo se calcula lo que se está mirando. */
export class Hover {
  private d = rest(); private x = 0; private y = 0; private on = false; private moved = false; private at = 0; private drawn = 0; private html = ''; private ref: Ref | null = null; private tag = ''; shift = false; private hold = false; private mute = '';
  constructor(private el: HTMLElement, private h: HoverHost) {}
  move(x: number, y: number, on: boolean): void { if (Math.abs(x - this.x) + Math.abs(y - this.y) > 2) { this.moved = true; if (this.hold) this.clear(); } this.x = x; this.y = y; this.on = on; if (!on) this.clear(); }
  /** Ya se abrió su ficha completa: no se repite hasta mirar otra cosa. */ quiet(): void { this.mute = this.d.key; this.clear(); }
  clear(): void { this.d = { ...rest(), last: this.d.shown ? performance.now() : this.d.last }; this.hold = false; this.ref = null; if (!this.tag) this.hide(); }
  private hide(): void { this.el.hidden = true; this.html = ''; }
  /** Rótulo corto de una herramienta; vacío lo saca. */
  label(html: string, bad = false): void { if (html === this.tag) { if (html) this.put(); return; } this.tag = html; this.el.classList.toggle('no', bad); if (!html) { this.hide(); return; } this.d = rest(); this.el.classList.add('aim'); this.html = ''; this.el.innerHTML = html; this.el.hidden = false; this.put(); }
  /** Pulsación larga con el dedo: la ficha entera, sin esperar. */
  touch(x: number, y: number): void { this.x = x; this.y = y; const r = this.h.view(), ref = refAt(this.h.sim(), r.pick(x, y), r.cam.z, r.layer !== 'ninguna' && r.layer !== 'politica'); if (!ref) return; this.ref = ref; this.d = { key: `${ref.kind}:${ref.id}`, since: 0, still: 0, shown: true, deep: true, last: performance.now() }; this.hold = true; this.draw(performance.now()); }
  /** Qué se está mirando, para resaltarlo. */
  get seen(): Ref | null { return this.d.shown ? this.ref : null; }
  tick(now: number): void {
    if (this.tag) return; if (this.hold) { if (now - this.drawn > 600) this.draw(now); return; } if (!this.on || !prefs.hover || this.h.off()) { if (this.d.key) this.clear(); return; }
    // Buscar qué hay debajo cuesta: al moverse, a lo sumo quince veces por segundo; quieto, cuatro.
    if (now - this.at < (this.moved ? 66 : 250)) { if (this.d.key) this.step(this.d.key, now, false); return; } this.at = now; const r = this.h.view(); this.ref = refAt(this.h.sim(), r.pick(this.x, this.y), r.cam.z, r.layer !== 'ninguna' && r.layer !== 'politica'); this.step(this.ref ? `${this.ref.kind}:${this.ref.id}` : '', now, this.moved); this.moved = false;
  }
  private step(key: string, now: number, moved: boolean): void { if (key !== this.mute) this.mute = ''; else if (key) key = ''; const was = this.d; this.d = dwell(was, key, now, moved, prefs.delay, prefs.more, this.shift); if (!this.d.shown) { if (!this.el.hidden) this.hide(); return; } if (!was.shown || was.key !== key || was.deep !== this.d.deep || now - this.drawn > 600) this.draw(now); else if (moved) this.put(); }
  private draw(now: number): void { this.drawn = now; const g = this.ref && glance(this.h.sim(), this.ref); if (!g) { this.clear(); this.hide(); return; } const html = glanceHtml(g, this.d.deep); this.el.classList.remove('aim', 'no'); if (html !== this.html) { this.html = html; this.el.innerHTML = html; } this.el.hidden = false; this.put(); }
  private put(): void { const s = prefs.scale, w = this.el.offsetWidth * s, h = this.el.offsetHeight * s, [x, y] = place(this.x, this.y, w, h, this.h.box(), this.ref?.kind === 'asentamiento' ? 34 : 20); this.el.style.left = `${x / s}px`; this.el.style.top = `${y / s}px`; }
}
