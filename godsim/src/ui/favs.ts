import { yearOf } from '../core/calendar';
import { ANIMALS } from '../entities/species';
import { MYTHS } from '../myth/bestiary';
import { FAV_KINDS, favOf, yearsWith } from '../news/favs';
import type { Sim } from '../sim/sim';
import type { Fav } from '../sim/state';
import { esc, sec } from './html';
import { beast, crest, ico, myth, portrait, townPic } from './icons';
import { doing } from './inspector';

/** El botón con la estrella que va en cada ficha. */
export function favButton(sim: Sim, k: string, id: number): string { const on = !!favOf(sim, k, id); return `<button class="fav" data-act="fav-it" data-id="${k}:${id}" aria-pressed="${on}" title="${on ? 'Quitar de favoritos' : 'Seguir de cerca: queda en Favoritos, con una estrella en el mapa'}" aria-label="Favorito">${on ? '★' : '☆'}</button>`; }

function face(sim: Sim, f: Fav): string {
  if (f.k === 'persona') { const p = sim.anyone(f.id); return p ? portrait(sim, p) : ico('poblacion', 'big'); } if (f.k === 'animal') { const a = sim.animals.get(f.id); return a ? beast(a.sp, 'face') : ico('animal', 'big'); }
  if (f.k === 'criatura') { const c = sim.st.creatures.find((q) => q.id === f.id); return c ? myth(MYTHS[c.sp].id, 'face') : ico('criaturas', 'big'); }
  if (f.k === 'reino') { const k = sim.king(f.id); return k ? crest(k) : ico('reinos', 'big'); } const s = sim.setts.get(f.id); return s ? townPic(sim, s) : ico('ciudades', 'big');
}
function state(sim: Sim, f: Fav): string {
  if (f.end) return `Hasta el año ${yearOf(f.end)}${f.how ? `: ${f.how}` : ''}`;
  if (f.k === 'persona') { const p = sim.person(f.id)!; return `${p.title || p.job}, ${sim.age(p) | 0} años${sim.sett(p.set) ? `, de ${sim.sett(p.set)!.name}` : ''}. ${doing(sim, p)}`; }
  if (f.k === 'animal') { const a = sim.animals.get(f.id)!; return `${a.sex ? 'macho' : 'hembra'}, salud ${Math.round((a.hp / ANIMALS[a.sp].hp) * 100)} de 100`; }
  if (f.k === 'criatura') { const c = sim.st.creatures.find((q) => q.id === f.id)!; return `${MYTHS[c.sp].name}, ${c.kills} muertes, ${c.goal === 'ataque' ? 'va a atacar' : c.goal === 'visita' ? 'visita a la gente' : 'en lo suyo'}`; }
  if (f.k === 'reino') { const k = sim.king(f.id)!; return `${k.pop} habitantes, ${sim.livingSetts(k.id).length} ciudades`; } const s = sim.sett(f.id)!; return `${s.pop} habitantes, ${sim.king(s.kingdom)?.name ?? 'sin reino'}`;
}
/** La ventana de favoritos: por clase, primero los que siguen vivos. */
export function favPanel(sim: Sim): string {
  const l = sim.st.favs; if (!l.length) return '<p class="mute">Todavía no seguís a nadie. Abrí la ficha de una persona, un animal, una criatura, una ciudad o un reino y tocá la estrella, o apretá la tecla de favorito con la ficha abierta.</p>';
  return FAV_KINDS.map(([k, n]) => { const q = l.filter((f) => f.k === k).sort((a, b) => +!!a.end - +!!b.end || b.t - a.t); return q.length ? sec(`${n} (${q.filter((f) => !f.end).length})`, `<div class="favs">${q.map((f) => { const y = yearsWith(sim, f), lost = f.end && !(k === 'persona' ? sim.anyone(f.id) : k === 'reino' ? sim.king(f.id) : k === 'asentamiento' ? sim.setts.get(f.id) : undefined);
    return `<article class="fav-row${f.end ? ' gone' : ''}">${face(sim, f)}<div><b>${lost ? esc(f.name) : `<button class="lk" data-go="${k}:${f.id}">${esc(f.name)}</button>`}${f.end ? ' †' : ''}</b><small>${esc(state(sim, f))}${y ? `. Lo seguís hace ${y} ${y === 1 ? 'año' : 'años'}`.replace('Lo seguís hace', f.end ? 'Lo seguiste' : 'Lo seguís hace') : ''}</small></div><button data-act="fav-spot" data-id="${k}:${f.id}">Ver</button><button data-act="fav-it" data-id="${k}:${f.id}" title="Quitar de favoritos" aria-label="Quitar de favoritos">★</button></article>`; }).join('')}</div>`) : ''; }).join('');
}
