import { esc } from './html';
import { ico } from './icons';

/** Secciones plegables de una ficha. Si quien juega abrió o cerró una, la ventana lo recuerda por su clave (`Win.folds`); si no, manda `open`. */
export interface Part { id: string; title: string; icon: string; body: string; open?: boolean; /** Lo que se lee sin desplegarla. */ note?: string }
export const keyOf = (id: string): string => `p-${id}`;
/** Lo vacío no se muestra: sin contenido no hay sección. */
export const part = ({ id, title, icon, body, open, note }: Part): string => (body ? `<details class="fold part" data-key="${keyOf(id)}" data-part="${id}"${open ? ' open' : ''}><summary><h3>${ico(icon)}${esc(title)}</h3>${note ? `<span>${note}</span>` : ''}</summary><div>${body}</div></details>` : '');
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
