import { hashSeed } from '../core/rng';
import { FEATURED, FEATURED_SP, isFeatured } from '../entities/featured';
import { CLANS, SPECIES, type Clan } from '../entities/races';
import { seedName } from '../faith/awe';
import { CASES } from '../sim/cases';
import { BANDS, FREQ, SPREADS, uncanny, type Peopling, type Spread } from '../sim/peopling';
import { B, BIOMES } from '../world/biomes';
import type { BiomeMix } from '../world/provinces';
import { SHAPES, type Shape } from '../world/worldgen';
import { esc } from './html';
import { GROUND } from '../render/palette';
import { racePic } from './icons';

/** Ventana de Mundo nuevo: crear con lo justo, todo lo demás en Avanzado, y los escenarios armados aparte. */
export interface NewWorld { name: string; seed: number; w: number; h: number; shape: Shape; land: number; warmth: number; variety: number; mix: BiomeMix; popCap: number; species: number[]; how: Peopling; /** Cada reino con un solo pueblo: nace con la fundación de aldeas apagada. */ lone: boolean; /** Nombre divino de quien juega. */ god: string }
const A = ['Ald', 'Bre', 'Cor', 'Dru', 'Esk', 'Fal', 'Gor', 'Hel', 'Il', 'Kar', 'Lor', 'Mor', 'Nar', 'Or', 'Per', 'Quel', 'Rav', 'Sel', 'Tor', 'Ul', 'Var', 'Zer'], Z = ['adia', 'andar', 'aria', 'enor', 'eth', 'imar', 'ion', 'odia', 'orn', 'una', 'uvia', 'ystra'];
const any = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];
export const randomName = () => any(A) + any(Z);
export const randomGod = () => seedName(Math.floor(Math.random() * 2 ** 32));
export const randomSeed = () => `${any(A)}${any(Z)}-${Math.floor(Math.random() * 900 + 100)}`.toLowerCase();
export const SIZES: [string, number, number][] = [['Pequeño', 128, 96], ['Mediano', 192, 144], ['Grande', 256, 192], ['Enorme', 320, 224]];

/** Provincias más grandes o más chicas, y cuántos biomas distintos se buscan. */
const VARIETY = [['Poca', 'Pocos biomas, muy extensos.'], ['Normal', 'Una docena de biomas, en manchas grandes.'], ['Mucha', 'Más biomas, en manchas medianas.']];
/** Biomas que se pueden apagar o reforzar al crear el mundo. */
export const MIXED = [B.PLAINS, B.FOREST, B.STEPPE, B.SAVANNA, B.DESERT, B.JUNGLE, B.SWAMP, B.TAIGA, B.TUNDRA, B.COLD, B.SNOW, B.HILLS, B.MOUNTAIN, B.VOLCANO, B.MAGIC, B.OASIS, B.WASTE, B.REEF, B.BEACH, B.CLIFF];

export type NewTab = 'crear' | 'avanzado' | 'escenarios';
export const NEW_TABS: [NewTab, string][] = [['crear', 'Crear'], ['avanzado', 'Avanzado'], ['escenarios', 'Escenarios']];
/** Botones que prenden o apagan un grupo de razas de una vez. */
export type Pack = 'destacadas' | 'todas' | 'ninguna' | 'azar' | 'raras';
const PACKS: [Pack, string, string][] = [['destacadas', 'Las diez', 'Sólo las diez destacadas.'], ['todas', 'Todas', 'Las 45 razas.'], ['ninguna', 'Ninguna', 'Apaga todas.'], ['azar', 'Ocho al azar', 'Ocho cualquiera de las 45.'], ['raras', 'Sobrenaturales', 'Prende o apaga juntas a las que no nacen de lo natural: muertos que vuelven, seres construidos, hadas, linajes de otros planos.']];
const ALL = SPECIES.map((_, i) => i);
/** Qué razas quedan prendidas después de tocar uno de esos botones. */
export function packed(p: Pack, on: number[], rnd: () => number = Math.random): number[] {
  if (p === 'destacadas') return [...FEATURED_SP]; if (p === 'todas') return ALL; if (p === 'ninguna') return []; if (p === 'azar') return ALL.map((i) => [i, rnd()]).sort((a, b) => a[1] - b[1]).slice(0, 8).map(([i]) => i);
  const odd = ALL.filter(uncanny); return odd.every((i) => on.includes(i)) ? on.filter((i) => !uncanny(i)) : [...new Set([...on, ...odd])];
}

/** Lo que va a pasar con lo que está elegido, en una línea. */
export function forecastText(on: number[], civs: number): string {
  if (!civs) return 'El mundo nace vacío: soltás a la gente a mano, desde Vida.'; if (!on.length) return 'Sin ninguna raza prendida, el mundo nace vacío.'; const n = on.length, extra = on.filter((i) => !isFeatured(i)).map((i) => SPECIES[i].plural.toLowerCase());
  const base = n === 1 ? `Todos los pueblos son de ${SPECIES[on[0]].plural.toLowerCase()}.` : n > civs ? `Entran ${civs} de las ${n} razas prendidas, por sorteo.` : n === civs ? 'Un pueblo de cada raza prendida.' : `Uno de cada una de las ${n} razas prendidas; los otros ${civs - n} salen por sorteo.`;
  return extra.length && n > 1 ? `${base} Desde Avanzado sumaste ${extra.length > 4 ? `${extra.slice(0, 3).join(', ')} y ${extra.length - 3} más` : extra.join(', ')}.` : base;
}

const card = (i: number, n: number): string => `<label class="rcard"><input type="checkbox" name="sp" value="${i}" checked><span>${racePic(i, 'face')}<b>${esc(SPECIES[i].plural)}</b><em>${esc(FEATURED[n].mark)}</em><small>${esc(FEATURED[n].line)}</small></span></label>`;
/** En Avanzado las destacadas son un espejo de su tarjeta (`data-twin`, sin `name`): se prenden en cualquiera de los dos lados y se cuentan una vez. */
const line = (i: number, c: Clan): string => `<div class="race"><label title="${esc(SPECIES[i].desc)}"><input type="checkbox" ${isFeatured(i) ? `data-twin="${i}" checked` : `name="sp" value="${i}"`} data-c="${c}"> ${SPECIES[i].plural}</label><select name="f${i}" aria-label="Frecuencia de ${esc(SPECIES[i].plural)}">${FREQ.map(([v, t]) => `<option value="${v}"${v === 1 ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`;

const create = (): string => `<fieldset><legend>Tamaño</legend><div class="seg">${SIZES.map(([n, w, h], i) => `<label><input type="radio" name="size" value="${i}"${i === 1 ? ' checked' : ''}><span>${n}<small>${w}×${h}</small></span></label>`).join('')}</div></fieldset>
<label>Pueblos al empezar <output>6</output><input type="range" name="civs" min="0" max="24" value="6" data-unit=""></label>
<fieldset><legend>Razas</legend><div class="rcards">${FEATURED_SP.map(card).join('')}</div><p class="mute" id="new-say" role="status">${forecastText([...FEATURED_SP], 6)}</p></fieldset>`;
const advanced = (): string => `<div class="two"><label>Nombre<input name="name" maxlength="28" value="${randomName()}"></label>
<label>Semilla<span class="inline"><input name="seed" maxlength="40" value="${randomSeed()}"><button type="button" data-act="reseed">Otra</button></span></label></div>
<label>Tu nombre divino<span class="inline"><input name="god" maxlength="24" value="${randomGod()}"><button type="button" data-act="regod">Otro</button></span></label>
<fieldset><legend>Forma</legend><div class="seg">${Object.entries(SHAPES).map(([v, n], i) => `<label><input type="radio" name="shape" value="${v}"${i ? '' : ' checked'}><span>${n}</span></label>`).join('')}</div></fieldset>
<div class="two"><label>Tierra emergida <output>45 %</output><input type="range" name="land" min="20" max="75" value="45" data-unit=" %"></label>
<label>Clima <output>0 °C</output><input type="range" name="warmth" min="-12" max="12" value="0" data-unit=" °C"></label></div>
<fieldset><legend>Variedad de biomas</legend><div class="seg">${VARIETY.map(([n, d], i) => `<label title="${d}"><input type="radio" name="variety" value="${i}"${i === 1 ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div>
<details><summary>Elegir bioma por bioma</summary><div class="rg bio">${MIXED.map((b) => `<div class="race"><i class="ground" style="--c:${GROUND[b][0]}"></i><span>${BIOMES[b].name}</span><select name="b${b}" aria-label="Cuánto hay de ${esc(BIOMES[b].name.toLowerCase())}"><option value="0">Apagado</option><option value="1" selected>Normal</option><option value="2">Reforzado</option></select></div>`).join('')}</div><small>Apagado: no se genera. Reforzado: aparece siempre que el clima lo permita, y ocupa más.</small></details></fieldset>
<label>Población máxima aproximada <output>2200 hab.</output><input type="range" name="cap" min="600" max="10000" step="200" value="2200" data-unit=" hab."></label>
<fieldset class="races"><legend>Las 45 razas</legend><div class="acts">${PACKS.map(([v, n, d]) => `<button type="button" data-act="races" data-id="${v}" title="${esc(d)}"${v === 'raras' ? ' aria-pressed="false"' : ''}>${n}</button>`).join('')}</div>
${(Object.keys(CLANS) as Clan[]).map((c) => `<details><summary>${CLANS[c]}<span data-clan="${c}"></span></summary><div class="rg">${SPECIES.map((s, i) => (s.clan === c ? line(i, c) : '')).join('')}</div></details>`).join('')}
<small>Con menos pueblos que razas prendidas, las abundantes tienen más chance de entrar que las raras.</small></fieldset>
<fieldset><legend>Cercanía</legend><div class="seg">${SPREADS.map(([v, n, d], i) => `<label title="${d}"><input type="radio" name="spread" value="${v}"${i ? '' : ' checked'}><span>${n}</span></label>`).join('')}</div></fieldset>
<fieldset><legend>Gente de cada pueblo</legend><div class="seg">${BANDS.map(([v, n, d]) => `<label title="${d}"><input type="radio" name="band" value="${v}"${v === 40 ? ' checked' : ''}><span>${n}<small>${v} personas</small></span></label>`).join('')}</div></fieldset>
<label class="line"><input type="checkbox" name="lone"> Un solo pueblo por reino <small>nadie funda aldeas nuevas; se cambia cuando quieras en Ajustes</small></label>`;
const ready = (): string => `<fieldset><legend>El valle de prueba</legend><div class="seg">${[100, 500, 2000, 10000].map((n) => `<button type="button" data-act="valley" data-id="${n}">${n.toLocaleString('es-AR')} hab.</button>`).join('')}</div><small>Un toque lo abre. Un pueblo ya formado entre un bosque, una mina, una cantera, un río y tierra fértil, para mirar la economía de cerca. Con 10.000 habitantes el tiempo corre más lento.</small></fieldset>
<fieldset><legend>Un reino con sus leyes</legend><div class="scenes">${CASES.map((c) => `<button type="button" data-act="case" data-id="${c.id}"><b>${c.name}</b><small>${esc(c.desc)}</small><small>${c.pop.toLocaleString('es-AR')} hab.</small></button>`).join('')}</div><small>Cada uno arranca con su gobierno, sus impuestos y sus problemas. Lo que pase después lo deciden ellos.</small></fieldset>`;

export const newWorldHtml = (cancel: boolean): string => `<form id="new-form"><header><h2>Mundo nuevo</h2>${cancel ? '<button type="button" data-act="close">Cancelar</button>' : ''}<button class="go" autofocus>Crear mundo</button>
<nav class="ptabs three" aria-label="Mundo nuevo">${NEW_TABS.map(([id, n], i) => `<button type="button" data-act="newtab" data-id="${id}" aria-pressed="${!i}"><span>${n}</span></button>`).join('')}</nav></header>
${NEW_TABS.map(([id], i) => `<div data-pane="${id}"${i ? ' hidden' : ''}>${{ crear: create, avanzado: advanced, escenarios: ready }[id]()}</div>`).join('\n')}</form>`;

// ------------------------------------------------------------------ lo que pasa al tocarla
const boxes = () => [...document.querySelectorAll<HTMLInputElement>('#new-form [name=sp]')];
const chosen = (): number[] => boxes().filter((q) => q.checked).map((q) => +q.value);
/** Iguala las tarjetas con su espejo, cuenta por familia y dice qué va a pasar. `from`: la casilla que se acaba de tocar. */
export function raceSync(from?: HTMLInputElement): void {
  const f = document.querySelector<HTMLFormElement>('#new-form'); if (!f) return; const l = boxes(); if (from?.dataset.twin) l.find((q) => q.value === from.dataset.twin)!.checked = from.checked;
  for (const t of f.querySelectorAll<HTMLInputElement>('[data-twin]')) t.checked = l.find((q) => q.value === t.dataset.twin)!.checked;
  for (const e of f.querySelectorAll<HTMLElement>('[data-clan]')) { const q = [...f.querySelectorAll<HTMLInputElement>(`[data-c=${e.dataset.clan}]`)]; e.textContent = `${q.filter((x) => x.checked).length} de ${q.length}`; }
  const on = chosen(), odd = ALL.filter(uncanny); f.querySelector('#new-say')!.textContent = forecastText(on, +f.querySelector<HTMLInputElement>('[name=civs]')!.value); f.querySelector('[data-id=raras]')!.setAttribute('aria-pressed', String(odd.every((i) => on.includes(i))));
}
export function racePack(p: Pack): void { const on = packed(p, chosen()); for (const q of boxes()) q.checked = on.includes(+q.value); raceSync(); }
export function newTab(id: string): void {
  for (const b of document.querySelectorAll<HTMLElement>('#new-form [data-act=newtab]')) b.setAttribute('aria-pressed', String(b.dataset.id === id)); for (const e of document.querySelectorAll<HTMLElement>('#new-form [data-pane]')) e.hidden = e.dataset.pane !== id; document.querySelector('#dlg')!.scrollTop = 0;
}

function peopling(d: FormData): { species: number[]; how: Peopling } {
  const species = d.getAll('sp').map(Number).sort((a, b) => a - b), civs = Number(d.get('civs')), weight: Record<number, number> = {}; for (const i of species) weight[i] = Number(d.get('f' + i) ?? 1);
  return { species: civs ? species : [], how: { civs, weight, spread: (d.get('spread') as Spread) ?? 'apartadas', band: +(d.get('band') ?? 40) } };
}
export function readNewWorld(d: FormData): NewWorld {
  const s = (k: string) => String(d.get(k) ?? ''), [, w, h] = SIZES[+s('size')], seed = s('seed').trim() || randomSeed();
  return { name: s('name').trim() || randomName(), seed: /^\d{1,10}$/.test(seed) ? +seed >>> 0 : hashSeed(seed), w, h, shape: s('shape') as Shape, land: +s('land') / 100, warmth: +s('warmth'), variety: +(d.get('variety') ?? 1), mix: Object.fromEntries(MIXED.map((b) => [b, +(d.get('b' + b) ?? 1)]).filter(([, v]) => v !== 1)), popCap: +s('cap'), ...peopling(d), lone: !!d.get('lone'), god: s('god').trim() || randomGod() };
}
