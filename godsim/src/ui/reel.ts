import { $ } from './html';

/**
 * El movimiento de la bandeja: una sola fila que se desplaza con flechas, rueda o dedo, y avisa de qué lado sigue.
 * Sólo reparto en pantalla: no sabe qué hay en cada casillero.
 */
const REELS = '.reel, .subs';
/** Marca de qué lados queda algo sin ver, y esconde las flechas si entra todo. */
function edge(r: HTMLElement): void {
  const room = r.scrollWidth - r.clientWidth, more = room > 2, l = more && r.scrollLeft > 2, d = more && r.scrollLeft < room - 2, row = r.parentElement!;
  r.classList.toggle('mas-izq', l); r.classList.toggle('mas-der', d); if (!r.classList.contains('reel')) return;
  row.querySelectorAll<HTMLButtonElement>('.roll').forEach((b) => { b.hidden = !more; b.disabled = !(b.dataset.roll === '-1' ? l : d); });
}
export function edges(bar: HTMLElement): void { bar.querySelectorAll<HTMLElement>(REELS).forEach(edge); }
/** Mueve la fila casi una pantalla. */
export function roll(b: HTMLElement): void { const r = $('.reel', b.parentElement!); r.scrollBy({ left: +b.dataset.roll! * Math.max(120, r.clientWidth * 0.8), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
/** Si los nombres de las pestañas no entran, sólo la abierta muestra el suyo. */
export function shorten(tabs: HTMLElement, room: number): void { tabs.classList.remove('cortas'); tabs.classList.toggle('cortas', tabs.scrollWidth > room); }

/** Con qué se reconoce un botón después de volver a dibujar la barra, para no perder el foco del teclado. */
export function mark(el: Element | null): string { const d = el instanceof HTMLElement && el.matches('button, select') ? [...el.attributes].filter((a) => a.name.startsWith('data-') && !['data-tip', 'data-name'].includes(a.name)) : []; return d.map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join(''); }

export function bindReel(bar: HTMLElement): void {
  bar.addEventListener('scroll', (e) => { const r = e.target as HTMLElement; if (r.matches?.(REELS)) edge(r); }, { capture: true, passive: true });
  bar.addEventListener('wheel', (e) => { const el = e.target as HTMLElement, r = el.closest<HTMLElement>('.subs') ?? (el.closest('#tray') ? bar.querySelector<HTMLElement>('.reel') : null); if (!r || r.scrollWidth <= r.clientWidth + 2) return; r.scrollLeft += (e.deltaMode ? 30 : 1) * (e.deltaY + e.deltaX); e.preventDefault(); }, { passive: false });
  bar.addEventListener('focusin', (e) => (e.target as HTMLElement).closest('.reel, .subs, #groups') && (e.target as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'nearest' }));
}
