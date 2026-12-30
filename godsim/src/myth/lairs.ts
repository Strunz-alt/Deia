import { prose } from '../history/prose';
import { TPY, yearOf } from '../core/calendar';
import { take } from '../economy/storage';
import { hoard } from '../entities/items';
import { fullName } from '../entities/life';
import type { Sim } from '../sim/sim';
import { R, type Creature, type Lair, type Person, type Settlement } from '../sim/state';
import { B } from '../world/biomes';
import { M, MYTHS, can, type Harm } from './bestiary';
import { fits, maxHpOf, mythCall, mythName, near, spawnCreature } from './creatures';

/**
 * Guaridas y jefes de zona. Toda criatura maligna que se instala ocupa un lugar del mapa: come, cría, junta tesoro
 * y envejece ahí. Cuando una se vuelve temible manda en la zona; cuando cae, otra ocupa su puesto o el lugar queda vacío.
 */
const cheb = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
export const KIND: Record<Lair['kind'], string> = { cueva: 'Cueva', nido: 'Nido', cripta: 'Cripta', ruina: 'Ruinas', torre: 'Torre', laberinto: 'Laberinto', fosa: 'Fosa', campamento: 'Campamento' };
const FEM = new Set<Lair['kind']>(['cueva', 'cripta', 'torre', 'fosa', 'ruina']);
const TAIL = ['del Eco', 'de los Huesos', 'del Último Grito', 'de la Bruma', 'del Hambre', 'de las Cenizas', 'del Olvido', 'de la Sal', 'del Colmillo', 'de los Perdidos', 'de la Luna Ciega', 'del Hierro Viejo'];
const TRAITS = ['barre a varios de un golpe', 'convoca a los suyos cuando sangra', 'no suelta una presa', 'guarda cada moneda que roba'], FLAWS: Harm[] = ['corte', 'punta', 'golpe', 'fuego', 'magia'];
const TITLES: Record<string, string[]> = { alada: ['Azote del Cielo', 'Sombra Alada'], 'acuática': ['Terror de los Puertos', 'Dueño de lo Hondo'], 'no muerto': ['Señor de los Huesos', 'Corona de la Cripta'], humanoide: ['Caudillo del Páramo', 'Rompehuesos'], terrestre: ['Boca del Pantano', 'Dueño del Paso'], encantada: ['Llama sin Dueño', 'Voz del Abismo'] };
export const HARMS: Record<Harm, string> = { corte: 'el corte', punta: 'la punta', golpe: 'los golpes', fuego: 'el fuego', magia: 'la magia' };

export const lairOf = (sim: Sim, c: Creature): Lair | undefined => (c.lair ? sim.st.lairs.find((l) => l.id === c.lair) : undefined);
export const dwellers = (sim: Sim, l: Lair): Creature[] => sim.st.creatures.filter((c) => c.lair === l.id && c.hp > 0);
export const lairName = (l: Lair): string => `${KIND[l.kind]} ${l.name}`;
export const theLair = (l: Lair): string => `${l.kind === 'ruina' ? 'las' : FEM.has(l.kind) ? 'la' : 'el'} ${KIND[l.kind].toLowerCase()} ${l.name}`;
/** Peligro 0-10 de meterse ahí hoy. */
export const danger = (sim: Sim, l: Lair): number => Math.min(10, dwellers(sim, l).reduce((a, c) => a + MYTHS[c.sp].rank * (c.lord ? 1.5 : MYTHS[c.sp].pack[1] > 2 ? 0.35 : 0.9), 0));
const note = (sim: Sim, l: Lair, s: string) => { l.log.push({ t: sim.tick, s: prose(s) }); if (l.log.length > 24) l.log.splice(1, 1); };

function kindFor(sim: Sim, sp: number, x: number, y: number): Lair['kind'] {
  const d = MYTHS[sp], b = sim.w.biome[sim.idx(x, y)]; if (can(sp, 'mar')) return 'fosa'; if (sp === M.minotauro) return 'laberinto'; if (sp === M.liche || sp === M.demonio) return 'torre'; if (sim.st.ruins.some((r) => cheb(r.x, r.y, x, y) < 4)) return 'ruina';
  return d.cls === 'no muerto' ? 'cripta' : d.fly ? 'nido' : sp === M.orco || sp === M.trasgo ? 'campamento' : b === B.HILLS || b === B.MOUNTAIN || d.rank > 2 ? 'cueva' : 'nido';
}
/** Una criatura toma posesión de un lugar: reocupa uno vacío que tenga cerca o abre uno nuevo. */
export function settle(sim: Sim, c: Creature): Lair {
  const st = sim.st, d = MYTHS[c.sp]; let l = st.lairs.find((q) => cheb(q.x, q.y, c.hx, c.hy) < 12 && (q.sp === c.sp || !dwellers(sim, q).length) && can(q.sp, 'mar') === can(c.sp, 'mar'));
  if (l) { if (l.state !== 'habitada') { note(sim, l, `${d.fem ? 'Una' : 'Un'} ${d.name.toLowerCase()} vuelve a ocuparla.`); l.state = 'habitada'; l.sp = c.sp; } }
  else {
    const kind = kindFor(sim, c.sp, c.hx, c.hy); let name = ''; for (let i = 0; i < 10; i++) { name = sim.rng.pick(TAIL); if (!st.lairs.some((q) => q.name === name)) break; }
    l = { id: sim.id(), kind, name, x: c.hx, y: c.hy, born: sim.tick, sp: c.sp, lord: 0, state: 'habitada', gold: d.gold * 0.4, items: hoard(sim, Math.max(1, d.rank - 1), `Tesoro de ${KIND[kind].toLowerCase()} ${name}`), victims: 0, known: [], tribute: [], log: [], cleared: 0 }; st.lairs.push(l); note(sim, l, `${d.fem ? 'Una' : 'Un'} ${d.name.toLowerCase()} se instala acá.`);
    if (st.lairs.length > 48) { const i = st.lairs.findIndex((q) => q.state !== 'habitada'); if (i >= 0) st.lairs.splice(i, 1); }
  }
  c.lair = l.id; c.hx = l.x; c.hy = l.y; if (d.rank >= 4 && !l.lord) crown(sim, l, c); return l;
}
/** Se vuelve jefe de zona. */
export function crown(sim: Sim, l: Lair, c: Creature): void {
  if (c.lord) return; const { rng } = sim, d = MYTHS[c.sp]; if (!c.name) c.name = mythCall(sim);
  c.lord = { title: rng.pick(TITLES[d.cls ?? 'terrestre'] ?? TITLES.terrestre), since: sim.tick, trait: rng.pick(TRAITS), flaw: rng.pick(FLAWS.filter((f) => (d.vs?.[f] ?? 1) >= 0.7)), trophies: 0 }; c.hp = maxHpOf(c); l.lord = c.id; note(sim, l, `${c.name}, ${c.lord.title}, manda desde acá.`);
  const s = near(sim, l.x, l.y, 50); sim.log('criatura', `${c.name}, ${c.lord.title}, domina ${theLair(l)}${s ? `, cerca de ${s.name}` : ''}.`, 3, { x: l.x, y: l.y, set: s?.id });
}
/** Muere una criatura: si mandaba, los suyos pelean por el puesto o se desbandan. */
export function lordFalls(sim: Sim, c: Creature, p?: Person): void {
  const l = lairOf(sim, c); if (!l) return; const rest = dwellers(sim, l).filter((q) => q !== c); if (p) note(sim, l, `${fullName(p)} mata a ${mythName(c)}.`); l.gold += p ? 0 : c.gold;
  if (l.lord === c.id) {
    l.lord = 0; l.tribute = []; const { rng } = sim;
    if (rest.length > 1 && rng.chance(0.6)) { const n = rest.reduce((a, b) => (b.kills * 20 + b.hp > a.kills * 20 + a.hp ? b : a)); for (const q of rest) if (q !== n) q.hp *= 0.8; crown(sim, l, n); note(sim, l, `Los suyos se pelean por el puesto y gana ${n.name}.`); }
    else if (rest.length) { for (const q of rest) if (rng.chance(0.6)) { q.goal = 'huida'; q.until = sim.tick + 60; q.lair = 0; const a = rng.float(0, Math.PI * 2), x = Math.round(l.x + Math.cos(a) * 22), y = Math.round(l.y + Math.sin(a) * 22); if (x >= 0 && y >= 0 && x < sim.w.w && y < sim.w.h && fits(sim, q.sp, sim.idx(x, y)) && !near(sim, x, y, 9)) { q.hx = x; q.hy = y; } } note(sim, l, 'Sin jefe, buena parte de los suyos se dispersa.'); }
  }
  if (!rest.some((q) => q.lair === l.id)) { l.state = 'sola'; note(sim, l, 'No queda nadie vivo adentro.'); }
}
/** Ya no hay quien la defienda: se llevan el tesoro. */
export function plunder(sim: Sim, l: Lair, who: string): { gold: number; items: Lair['items'] } { const out = { gold: l.gold, items: l.items }; l.gold = 0; l.items = []; l.state = 'limpia'; l.cleared = sim.tick; l.tribute = []; note(sim, l, `${who} se lleva su tesoro.`); return out; }

/** Reinos que se enteraron de que existe. */
export function reveal(sim: Sim, l: Lair, k: number): void { if (!k || l.known.includes(k)) return; l.known.push(k); note(sim, l, `Llega la noticia a ${sim.king(k)?.name ?? 'un reino'}.`); }

/** Un mes en las guaridas: comen, crían, envejecen, mudan de lugar y engordan su tesoro. */
export function lairMonth(sim: Sim): void {
  const st = sim.st, { rng } = sim; if (!st.creatures.length && !st.lairs.length) return; const herd = new Map<number, Creature[]>();
  for (const c of [...st.creatures]) {
    const d = MYTHS[c.sp]; if (c.hp <= 0 || c.set || c.boss) continue; if (!d.good && d.rank > 1 && !lairOf(sim, c) && c.goal !== 'huida') settle(sim, c);
    // Edad: las longevas casi nunca mueren solas, un trasgo sí.
    if (d.life && !c.saga && (sim.tick - c.born) / TPY > d.life * 0.8 && rng.chance(0.04)) { const l = lairOf(sim, c); c.hp = 0; if (l) { note(sim, l, `${mythName(c)} muere de vejez.`); lordFalls(sim, c); } if (c.name) sim.log('criatura', `${mythName(c)}, muere de vejez en su guarida.`.replace(/^./, (q) => q.toUpperCase()), 2, { x: c.x, y: c.y }); continue; }
    // Hambre: caza animales de verdad; si no hay, se muda o termina atacando.
    if (d.cls !== 'no muerto' && !d.good) { c.hunger = Math.min(100, (c.hunger ?? 20) + (c.saga && !c.saga.awake ? 1.1 : 3 + d.rank * 0.6) - (c.goal === 'ronda' ? 4 : 1)); c.hunger = Math.max(0, c.hunger); if (c.hunger > 25 && c.goal === 'ronda' && !can(c.sp, 'mar')) { let ate = 0; sim.agrid.near(c.x, c.y, 13, (a) => { if (a.hp > 0 && ate < d.rank) { a.hp = 0; ate++; } return ate >= d.rank; }); c.hunger = Math.max(0, c.hunger - ate * 26); } if (can(c.sp, 'mar')) c.hunger = Math.max(0, c.hunger - 6);
      if (c.hunger >= 100) { c.hp -= d.hp * 0.05; if (c.hp <= 0) { c.hp = 0; lordFalls(sim, c); continue; } if (rng.chance(0.12) && !c.lord) { const l = lairOf(sim, c); if (l) note(sim, l, `El hambre empuja a ${mythName(c)} a otra parte.`); for (let t = 0; t < 30; t++) { const x = c.x + rng.range(-34, 34), y = c.y + rng.range(-34, 34); if (x < 0 || y < 0 || x >= sim.w.w || y >= sim.w.h || !fits(sim, c.sp, sim.idx(x, y)) || near(sim, x, y, 10)) continue; c.lair = 0; c.hx = x; c.hy = y; c.goal = 'huida'; c.until = sim.tick + 80; if (l && !dwellers(sim, l).length) l.state = 'sola'; break; } } } }
    if (c.lair) { const g = herd.get(c.lair); if (g) g.push(c); else herd.set(c.lair, [c]); }
  }
  // Un lugar vacío y sin tesoro se derrumba con los años.
  if (st.lairs.some((l) => l.state !== 'habitada')) st.lairs = st.lairs.filter((l) => l.state === 'habitada' || st.contracts.some((c) => c.kind === 'guarida' && c.aim === l.id && c.state === 'tomado') || !((l.log.at(-1)?.t ?? 0) < sim.tick - TPY * (l.gold > 8 || l.victims > 4 ? 25 : 4)));
  for (const l of st.lairs) {
    const own = (herd.get(l.id) ?? []).filter((c) => c.hp > 0), d = MYTHS[l.sp]; if (!own.length) { if (l.state === 'habitada') { l.state = 'sola'; l.lord = 0; l.tribute = []; } continue; } l.state = 'habitada'; l.sp = own[0].sp;
    if (l.lord && !own.some((c) => c.id === l.lord)) { l.lord = 0; l.tribute = []; }
    for (const c of own) if (cheb(c.x, c.y, l.x, l.y) < 5 && c.gold > d.gold) { l.gold += c.gold - d.gold; c.gold = d.gold; }
    // Cría: pide compañía y comida.
    if (d.breed && own.length > 1 && own.length < d.pack[1] * 2 + 1 && own.every((c) => (c.hunger ?? 0) < 60) && rng.chance(0.05)) { const m = own[0], c = spawnCreature(sim, l.sp, m.x, m.y, { quiet: true }); c.hx = l.x; c.hy = l.y; c.lair = l.id; c.hp = d.hp * 0.5; note(sim, l, `Nace una cría. Ya son ${own.length + 1}.`); }
    // Fama: quien mató bastante se impone sobre los demás.
    const top = own.reduce((a, b) => (b.kills > a.kills ? b : a)); if (!l.lord && (top.kills >= 5 || (own.length >= 5 && d.rank >= 2 && rng.chance(0.08)))) crown(sim, l, top);
    const boss = own.find((c) => c.id === l.lord);
    if (boss) {
      if (can(boss.sp, 'manda') && rng.chance(0.12)) { const sp = MYTHS[boss.sp].cls === 'no muerto' ? M.esqueleto : boss.sp === M.orco ? M.orco : M.trasgo; if (st.creatures.filter((c) => c.lair === l.id).length < 7) { const c = spawnCreature(sim, sp, l.x, l.y, { quiet: true }); c.lair = l.id; note(sim, l, `${boss.name} suma ${MYTHS[sp].fem ? 'una' : 'un'} ${MYTHS[sp].name.toLowerCase()} a los suyos.`); } }
      tribute(sim, l, boss);
    }
    // Se sabe de ella por los pueblos cercanos.
    for (const s of st.settlements) if (!s.dead && s.kingdom && cheb(s.x, s.y, l.x, l.y) < 30 && !l.known.includes(s.kingdom) && rng.chance(cheb(s.x, s.y, l.x, l.y) < 18 ? 0.3 : 0.1)) reveal(sim, l, s.kingdom);
  }
}
/** Un pueblo aterrado puede pagar para que el jefe lo deje en paz. Sale caro y amarga a la gente. */
function tribute(sim: Sim, l: Lair, boss: Creature): void {
  const { rng } = sim; l.tribute = l.tribute.filter((id) => sim.sett(id));
  for (const id of [...l.tribute]) { const s = sim.sett(id)!, need = Math.max(4, s.pop * 0.05), got = take(s, R.FOOD, need), g = Math.min(s.stock[R.GOLD], 0.6); s.stock[R.GOLD] -= g; l.gold += g; boss.hunger = Math.max(0, (boss.hunger ?? 0) - got * 4); if (boss.lord) boss.lord.trophies++; for (const p of sim.mem(id)) if (rng.chance(0.3)) p.happy = Math.max(0, p.happy - 1); if (got < need * 0.6) { l.tribute = l.tribute.filter((q) => q !== id); note(sim, l, `${s.name} no puede seguir pagando.`); sim.log('criatura', `${s.name} deja de pagarle a ${boss.name}. Nadie duerme tranquilo.`, 2, { set: id }); } }
  const s = victim(sim, l, boss); if (s && rng.chance(0.2)) { l.tribute.push(s.id); boss.goal = 'ronda'; boss.aim = 0; note(sim, l, `${s.name} empieza a pagarle tributo.`); sim.log('criatura', `${s.name} acuerda entregarle comida y oro a ${boss.name}, ${boss.lord!.title}, para que no vuelva.`, 3, { set: s.id, k: [s.kingdom], x: s.x, y: s.y }); }
}
const victim = (sim: Sim, l: Lair, boss: Creature): Settlement | undefined => sim.st.settlements.find((s) => !s.dead && !l.tribute.includes(s.id) && s.pop < MYTHS[boss.sp].rank * 60 && cheb(s.x, s.y, l.x, l.y) < 45 && boss.goal === 'huida' && sim.tick - s.alarm < 40 && s.walls < s.wallsMax * 0.5 + 1);
export const lairAge = (l: Lair): number => yearOf(l.born);
