import type { Renderer } from '../render/renderer';

export interface InputHost {
  view(): Renderer;
  /** ¿Hay una herramienta en la mano? */ armed(): boolean;
  hover(sx: number, sy: number, on: boolean): void;
  stroke(sx: number, sy: number, first: boolean): void;
  tap(sx: number, sy: number): void;
  /** Terminó un trazo con la herramienta. */ release(): void;
  panned(): void;
  key(k: string): boolean;
  /** Rumbo del teclado; true si lo toma el personaje en vez de la cámara. */ steer(dx: number, dy: number): boolean;
  /** Dedo apoyado sin mover: ficha rápida. */ hold(sx: number, sy: number): void;
  /** Botón derecho: mirar qué hay ahí. */ look(sx: number, sy: number): void;
}
const PAN_KEYS: Record<string, [number, number]> = { w: [0, 1], a: [1, 0], s: [0, -1], d: [-1, 0], arrowup: [0, 1], arrowleft: [1, 0], arrowdown: [0, -1], arrowright: [-1, 0] };

/** Traduce ratón, tacto y teclado a intenciones; no sabe nada de la simulación. */
export class Input {
  private pts = new Map<number, { x: number; y: number }>(); /** Hay un trazo en curso. */ get painting(): boolean { return this.mode === 'paint'; } private mode: '' | 'pan' | 'paint' | 'pinch' = ''; private moved = 0; private keys = new Set<string>(); private wait = 0;
  constructor(c: HTMLCanvasElement, private h: InputHost) {
    const at = (e: { clientX: number; clientY: number }) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      (document.activeElement as HTMLElement | null)?.blur?.(); const p = at(e); try { c.setPointerCapture(e.pointerId); } catch { /* puntero ya liberado */ } this.pts.set(e.pointerId, p); this.moved = 0; clearTimeout(this.wait);
      if (this.pts.size === 1 && e.pointerType === 'touch' && !h.armed()) this.wait = window.setTimeout(() => { if (this.pts.size === 1 && this.moved <= 8) { h.hold(p.x, p.y); this.moved = 99; } }, 420);
      if (this.pts.size === 2) { if (this.mode === 'paint') h.release(); this.mode = 'pinch'; return; }
      if (h.armed() && e.button === 0) { this.mode = 'paint'; if (e.pointerType === 'mouse') h.stroke(p.x, p.y, true); else h.hover(p.x, p.y, true); } else this.mode = 'pan';
    });
    c.addEventListener('pointermove', (e) => {
      const p = at(e), q = this.pts.get(e.pointerId); if (!q) { h.hover(p.x, p.y, true); return; }
      const dx = p.x - q.x, dy = p.y - q.y; this.moved += Math.abs(dx) + Math.abs(dy);
      if (this.mode === 'pinch' && this.pts.size === 2) {
        const o = [...this.pts].find(([id]) => id !== e.pointerId)![1], d0 = Math.hypot(q.x - o.x, q.y - o.y), d1 = Math.hypot(p.x - o.x, p.y - o.y), cam = h.view().cam;
        cam.zoomAt(d1 / Math.max(1, d0), (p.x + o.x) / 2, (p.y + o.y) / 2); cam.pan(dx / 2, dy / 2); h.panned();
      } else if (this.mode === 'pan') { if (this.moved > 5) { h.view().cam.pan(dx, dy); h.panned(); } } else if (this.mode === 'paint') { h.hover(p.x, p.y, true); if (e.pointerType === 'mouse' || this.moved > 8) h.stroke(p.x, p.y, false); }
      this.pts.set(e.pointerId, p);
    });
    const up = (e: PointerEvent) => {
      const p = this.pts.get(e.pointerId); if (!p) return; clearTimeout(this.wait); this.pts.delete(e.pointerId);
      if (e.type === 'pointerup' && this.moved <= 8) { if (e.button === 2) h.look(p.x, p.y); else if (this.mode === 'pan' && e.button === 0) h.tap(p.x, p.y); else if (this.mode === 'paint' && e.pointerType !== 'mouse') h.stroke(p.x, p.y, true); }
      if (this.mode === 'paint') h.release();
      if (!this.pts.size) this.mode = ''; else { this.mode = 'pan'; this.moved = 99; }
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', () => h.hover(0, 0, false));
    c.addEventListener('wheel', (e) => { e.preventDefault(); const p = at(e); h.view().cam.zoomAt(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0022), p.x, p.y); }, { passive: false });
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input,select,textarea,dialog')) return; const k = e.key.toLowerCase();
      if (PAN_KEYS[k]) { this.keys.add(k); e.preventDefault(); return; }
      if (k === ' ' && (e.target as HTMLElement).closest?.('button')) (e.target as HTMLElement).blur();
      if (h.key(k)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => this.keys.clear());
  }
  update(dt: number): void { let x = 0, y = 0; for (const k of this.keys) { x += PAN_KEYS[k][0]; y += PAN_KEYS[k][1]; } if (this.h.steer(Math.sign(-x), Math.sign(-y)) || !this.keys.size) return; this.h.view().cam.pan(x * dt * 620, y * dt * 620); this.h.panned(); }
}
