import { esc } from './html';
import { ico } from './icons';

/** Secciones plegables de una ficha. Si quien juega abrió o cerró una, la ventana lo recuerda por su clave (`Win.folds`); si no, manda `open`. */
export interface Part { id: string; title: string; icon: string; body: string; open?: boolean; /** Lo que se lee sin desplegarla. */ note?: string; /** Ocupa todo el ancho: tablas y organigramas. */ wide?: boolean }
export const keyOf = (id: string): string => `p-${id}`;
/** Lo vacío no se muestra: sin contenido no hay sección. */
export const part = ({ id, title, icon, body, open, note, wide }: Part): string => (body ? `<details class="fold part${wide ? ' wide' : ''}" data-key="${keyOf(id)}" data-part="${id}"${open ? ' open' : ''}><summary><h3>${ico(icon)}${esc(title)}</h3>${note ? `<span>${note}</span>` : ''}</summary><div>${body}</div></details>` : '');
/** Las secciones de una solapa. `brief`: en modo básico se despliega sólo `first` o, si no está, la primera que tenga algo. */
export const sheetBody = (l: Part[], first: string, brief = false): string => { const q = l.filter((p) => p.body.trim()), one = q.some((p) => p.id === first) ? first : q[0]?.id; return `<div class="psheet cols">${q.map((p) => part({ ...p, open: brief ? p.id === one : p.open })).join('') || '<p class="mute">Todavía no hay nada para contar.</p>'}</div>`; };
/** Las solapas de una ficha: identificador, nombre e ícono. */
export const tabHead = <T extends string>(tabs: readonly (readonly [T, string, string])[], now: T, label: string, act = 'tab', pre = ''): string => `<nav class="ptabs five${tabs.length === 6 ? ' six' : ''}" aria-label="${label}">${tabs.map(([id, n, i]) => `<button data-act="${act}" data-id="${pre}${id}" aria-pressed="${id === now}">${ico(i)}<span>${n}</span></button>`).join('')}</nav>`;
/** El título que ya lleva la sección no se repite adentro. */
export const bare = (html: string): string => html.replace(/^\s*<section><h3>.*?<\/h3>/, '<section>');
/** Lo secundario de una sección, detrás de un renglón. */
export const more = (id: string, text: string, body: string): string => (body ? `<details class="rest" data-key="${keyOf(id)}"><summary>${esc(text)}</summary><div>${body}</div></details>` : '');
/** Enlace a otra sección de la misma ficha: abre la solapa, la despliega y baja hasta ella. */
export const toPart = (id: string, text: string): string => `<button class="lk" data-act="part" data-id="${id}">${esc(text)}</button>`;
/** A dónde fue a parar cada solapa vieja: la nueva y la sección. */
export type Places<T extends string> = Record<string, readonly [T, string]>;
/** Solapa y sección de un identificador: una solapa vieja, una sección o una solapa de ahora. */
export function placeIn<T extends string>(old: Places<T>, parts: Record<T, readonly string[]>, id: string, none: T): readonly [T, string] {
  const o = Object.hasOwn(old, id) ? old[id] : undefined; if (o) return o; for (const t of Object.keys(parts) as T[]) if (parts[t].includes(id)) return [t, id]; return [Object.hasOwn(parts, id) ? (id as T) : none, ''];
}
