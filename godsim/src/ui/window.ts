import { bindCharts } from './charts';
import { $ } from './html';
import type { InspectTarget, View } from './app';
import { newLawUi } from './law';
import type { PersonTab } from './person';
import { prefs, type Dock } from './prefs';
import type { TownTab } from './town';

/** Un paso del historial: qué se veía, en qué solapa, con qué secciones abiertas y a qué altura. */
interface Step { v: View; tab: TownTab; ptab: PersonTab; law: string; top: number; folds: Map<string, boolean> }
const FRAME = (id: string) => `<div id="${id}-head"><button id="${id}-back" data-act="back" title="Volver a lo anterior" hidden>Volver</button><b id="${id}-title"></b><div id="${id}-controls"></div><button id="${id}-spot" data-act="spot" title="Ver en el mapa" hidden>Ir al lugar</button><button id="${id}-edit" data-act="edit" aria-pressed="false" hidden>Editar</button><button data-act="pin" class="x pin" aria-pressed="false" aria-label="Fijar la ventana" title="Fijar: lo próximo que abras va a otra ventana">◉</button><button data-act="fold-win" class="x" aria-label="Achicar la ventana" title="Achicar o agrandar">–</button><button data-act="close-side" aria-label="Cerrar ventana" class="x">×</button></div><div id="${id}-body" tabindex="-1"></div>`;

/** Una ventana: qué muestra, en qué sección está y dónde se apoya. Hay dos, para poder fijar una y seguir mirando con la otra. */
export class Win {
  view: View | null = null; stack: Step[] = []; html = ''; tab: TownTab = 'resumen'; ptab: PersonTab = 'resumen'; /** Secciones que se abrieron o cerraron a mano. */ folds = new Map<string, boolean>(); /** Menú Intervenir abierto. */ inter = false; law = newLawUi(); editing = false; pin = false; min = false; /** Se pidió ver todas las secciones en modo básico. */ all = false; dock: Dock = 'derecha'; kings = '';
  readonly el: HTMLElement; readonly body: HTMLElement;
  constructor(readonly id: string) { this.el = $(`#${id}`); this.el.innerHTML = FRAME(id); this.body = this.part('body'); bindCharts(this.body); }
  part<T extends HTMLElement = HTMLElement>(k: 'body' | 'head' | 'back' | 'title' | 'controls' | 'spot' | 'edit'): T { return $<T>(`#${this.id}-${k}`); }
  step(): Step { return { v: this.view!, tab: this.tab, ptab: this.ptab, law: this.law.tab, top: this.body.scrollTop, folds: new Map(this.folds) }; }
  push(): void { this.stack.push(this.step()); if (this.stack.length > 40) this.stack.shift(); }
  /** Vuelve al paso anterior con su sección; devuelve la altura en que se estaba. */
  pop(): number | null { const s = this.stack.pop(); if (!s) return null; this.view = s.v; this.tab = s.tab; this.ptab = s.ptab; this.folds = s.folds; this.inter = false; this.law.tab = s.law as typeof this.law.tab; this.html = ''; return s.top; }
  get target(): InspectTarget | null { return this.view && 'target' in this.view ? this.view.target : null; }
  settle(): void { this.el.hidden = !this.view; this.el.dataset.dock = this.dock; this.el.classList.toggle('min', this.min); this.el.classList.toggle('pinned', this.pin); const p = $('.pin', this.el); p.setAttribute('aria-pressed', String(this.pin)); p.setAttribute('aria-label', this.pin ? 'Soltar la ventana' : 'Fijar la ventana'); }
}
/** Lado que prefiere cada contenido: las fichas a un costado, los paneles grandes donde se haya elegido. */
export const homeDock = (v: View): Dock => ('panel' in v ? prefs.board : prefs.sheet);
/** Elige un lado libre, empezando por el preferido. `x` es dónde se tocó, de 0 a 1: si la ventana lo taparía, va del otro lado. */
export function freeDock(want: Dock, taken: Dock | null, x = -1): Dock { const over = (d: Dock) => (d === 'derecha' ? x > 0.62 : d === 'izquierda' ? x >= 0 && x < 0.38 : false), l: Dock[] = want === 'centro' ? ['centro', 'derecha', 'izquierda'] : want === 'derecha' ? ['derecha', 'izquierda', 'centro'] : ['izquierda', 'derecha', 'centro']; return l.find((d) => d !== taken && !over(d)) ?? l.find((d) => d !== taken) ?? want; }

/** Arrastrar la cabecera apoya la ventana a la izquierda, al centro o a la derecha. */
export function bindDrag(w: Win, done: (d: Dock) => void): void {
  const h = w.part('head'); let x0 = 0, y0 = 0, on = false, id = -1;
  h.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).closest('button, input, select, label') || e.button) return; x0 = e.clientX; y0 = e.clientY; id = e.pointerId; on = false; try { h.setPointerCapture(id); } catch { /* el puntero ya se soltó */ } });
  h.addEventListener('dragstart', (e) => e.preventDefault());
  h.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0; if (!on && Math.abs(dx) + Math.abs(dy) < 6) return; if (!on) { on = true; w.el.classList.add('moving'); } w.el.style.translate = `${dx / prefs.scale}px ${Math.max(-20, dy / prefs.scale)}px`; });
  const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; if (!on) return; on = false; const r = w.el.getBoundingClientRect(), c = (r.left + r.width / 2) / innerWidth; w.el.style.translate = ''; w.el.classList.remove('moving'); if (e.type === 'pointerup') done(c < 0.36 ? 'izquierda' : c > 0.64 ? 'derecha' : 'centro'); };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
}
