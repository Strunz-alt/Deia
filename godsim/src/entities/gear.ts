import { SPECIES } from './species';
import { bonus, wear } from './items';
import { AT, edge, grip } from './body';
import { mastery, sk } from './practice';
import { hasBuilding } from '../economy/buildings';
import { take } from '../economy/storage';
import { formFx } from '../military/battle';
import { RIPE } from '../culture/cosmos';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { A, ARMS, ARMORS, SUITS, armsOf, letsIn, suitOf, suitsOf, type ArmDef, type Cost, type Duty } from './arsenal';
import { P, R, S, type Army, type Kingdom, type Person, type Settlement } from '../sim/state';

export { A, ARMORS, ARMS, SUITS, suitOf, suitsOf, armsOf } from './arsenal';
export type { ArmDef } from './arsenal';
export const METAL = ['madera', 'hierro', 'acero'];
export const armName = (p: Person): string => (p.weapon ? `${ARMS[p.arm].name.toLowerCase()}${ARMS[p.arm].mat ? (p.weapon > 1 ? ' de gran factura' : '') : ` de ${METAL[p.weapon]}`}` : p.arm === A.baston ? 'bastón arcano' : '');
export const gearList = (p: Person): string[] => [armName(p), p.armor ? suitOf(p).name.toLowerCase() : '', p.shield ? 'escudo' : ''].filter(Boolean);
export const ranged = (p: Person): boolean => ARMS[p.arm].reach > 2;
export const cavalry = (p: Person): boolean => p.unit === 2 && !!p.army;

/** Cuánto vale alguien en una pelea. Lo usan los golpes de Estado, las rebeliones, los duelos y las cacerías. */
export const force = (p: Person): number => 8 + p.skills[S.COMBAT] * 0.5 + (p.weapon ? p.weapon * 10 * ARMS[p.arm].dmg : 0) + p.armor * 4 + p.shield * 3 + Math.min(10, p.kills * 0.6) + p.hp * 0.1;

/** Madurez con que una cultura viste y arma a su gente a su manera; el arma que la distingue llega después (RIPE.arma). */
export const CUSTOM = 15;
const knows = (k: Kingdom | undefined, t?: string) => !t || hasTech(k, t);
/** Armas que alguien puede pedir según su pueblo: las de su cultura y las que ésta aprendió de otras. */
export function arsenalOf(sim: Sim, p: Person, k: Kingdom | undefined): number[] {
  const c = sim.culture(p.culture); if (!c || c.ripe < CUSTOM) return []; return [...armsOf(c.cosmos).filter((i, n) => n || c.ripe >= RIPE.arma), ...c.know].filter((i) => knows(k, ARMS[i].tech));
}
export const dutyOf = (p: Person): Duty => (p.unit === 1 ? 'tiro' : p.unit === 2 ? 'jinete' : p.unit === 3 || p.rank >= 2 ? 'elite' : p.id % 10 < 3 ? 'asta' : 'linea');
/** Qué arma le conviene, según su puesto, su pueblo, su raza, su maña y lo que el reino sabe hacer. `can` descarta lo que no hay con qué fabricar. */
export function chooseArm(sim: Sim, p: Person, k: Kingdom | undefined, can: (i: number) => boolean = () => true): number {
  const ok = (id: string) => knows(k, ARMS[A[id]].tech) && can(A[id]), c = p.skills[S.COMBAT], n = p.id % 10, elf = SPECIES[p.sp].line === 'elfo', brute = SPECIES[p.sp].str > 11; if (p.alt && ARMS[p.alt.arm].reach > 2 && p.unit === 1) return p.arm;
  // Un pueblo que maduró pelea con lo suyo: primero con el arma que lo distingue y después con la que su arsenal tiene para cada puesto.
  const mine = arsenalOf(sim, p, k).filter(can), war = !!p.army || p.job === 'soldado' || p.job === 'guardia', duty = dutyOf(p);
  if (mine.length && (war || (p.job === 'cazador' && duty !== 'tiro'))) {
    const cu = sim.culture(p.culture)!, first = armsOf(cu.cosmos)[0], hunter = !war, fit = mine.filter((i) => (hunter ? ARMS[i].reach > 2 : ARMS[i].duty === duty)), own = mine.includes(first) && (ARMS[first].reach > 2) === (duty === 'tiro') && duty !== 'jinete';
    if (own && !hunter && n < (duty === 'elite' ? 4 : 6)) return first; if (fit.length && (duty !== 'jinete' || n < 6 || !ok('lanza_cab'))) return fit[(p.id >> 1) % fit.length];
    if (duty !== 'tiro' && duty !== 'jinete' && !hunter) { const l = mine.filter((i) => ARMS[i].reach < 3 && ARMS[i].duty !== 'cinto'); if (l.length && n < 8) return l[p.id % l.length]; }
  }
  if (p.unit === 1 || (!p.army && (elf || p.job === 'cazador') && ok('arco'))) return ok('ballesta') && !elf && n < 4 ? A.ballesta : A.arco;
  if (p.unit === 2) return ok('lanza_cab') && c > 26 ? A.lanza_cab : A.lanza;
  if (p.unit === 3) return ok('alabarda') && n < 4 ? A.alabarda : brute ? (n < 5 ? A.hacha : n < 8 && ok('martillo') ? A.martillo : A.maza) : n < 6 && ok('mandoble') ? A.mandoble : ok('espada') ? A.espada : A.hacha;
  if (p.job === 'guardia') return n < 4 && ok('maza') ? A.maza : A.lanza;
  if (!p.army && p.job !== 'soldado') return n < 4 ? A.daga : n < 7 ? A.hacha : A.lanza;
  if (ok('pica') && n < 3) return A.pica;
  if (brute) return n < 7 ? A.hacha : ok('maza') ? A.maza : A.lanza;
  return c > 30 && ok('espada') ? A.espada : n < 7 ? A.lanza : ok('maza') && n === 7 ? A.maza : A.hacha;
}
/** Qué clase de armadura pide el puesto: los tiradores, ligera; la fila, intermedia; oficiales, jinetes de fama y élite, pesada. */
export const wantCls = (p: Person): number => (p.unit === 3 || p.rank >= 2 || p.fame > 60 ? 3 : p.unit === 1 && p.rank < 1 ? 1 : 2);
/** La mejor armadura que se le puede hacer hoy, hasta la clase que pide su puesto. Devuelve [clase, índice de SUITS]. */
export function chooseSuit(sim: Sim, p: Person, k: Kingdom | undefined, can: (c: Cost) => boolean): [number, number] {
  const c = sim.culture(p.culture), own = c && c.ripe >= CUSTOM ? suitsOf(c.cosmos) : [];
  for (let v = wantCls(p); v > p.armor; v--) { const i = own.find((q) => SUITS[q].cls === v && knows(k, SUITS[q].tech) && can(SUITS[q].cost)); if (i) return [v, i]; if (knows(k, ARMORS[v].tech) && can(ARMORS[v].cost)) return [v, 0]; } return [p.armor, p.suit];
}
/** ¿Sirve para su puesto lo que ya empuña? */
const fits = (p: Person, w: ArmDef): boolean => { const d = dutyOf(p); return w.id !== 'garrote' && (d === 'tiro' ? w.reach > 2 : d === 'jinete' ? w.reach < 2 || w.duty === 'jinete' : w.reach < 3 || w.duty === 'asta') && w.duty !== 'cinto'; };

/**
 * Arma a alguien con lo que haya en `stock`. Cada pieza gasta sus materiales: metal forjado en la herrería, tablas, cuero, lana, tela o piedra.
 * Si falta el metal, se pasa a lo que el pueblo sabe hacer sin él.
 */
export function arm(sim: Sim, p: Person, s: Settlement, lvl: 'todo' | 'arma' = 'todo', stock: number[] = s.stock): void {
  const k = sim.king(s.kingdom), steel = hasTech(k, 'acero'), use = (r: number, n: number) => { if (stock[r] < n) return false; if (stock === s.stock) take(s, r, n); else stock[r] -= n; return true; }, back = (r: number, n: number) => { stock[r] += n; };
  // De lo que también usa la gente (tela, lana, cuero, tablas) se deja siempre algo.
  const metal = (r: number) => r === R.WEAPONS || r === R.ARMOR, has = (c: Cost) => c.every(([r, n]) => stock[r] >= (metal(r) ? n : n * 1.3)), pay = (c: Cost) => { if (!has(c)) return false; for (const [r, n] of c) use(r, n); return true; };
  const make = (i: number) => has(ARMS[i].cost), fine = (w: ArmDef) => (w.mat ? hasTech(k, 'ingenieria') && !!hasBuilding(sim, s, 'taller') : steel) ? 2 : 1;
  if (p.arm !== A.baston) {
    const cur = ARMS[p.arm]; if (!p.weapon) { const best = chooseArm(sim, p, k, make), w = ARMS[best]; if (w.cost.length && pay(w.cost)) { p.weapon = fine(w); p.arm = best; p.wear = undefined; } else p.arm = p.unit === 1 ? A.arco : A.garrote; }
    else if (p.army && !fits(p, cur)) { const best = chooseArm(sim, p, k, make); if (best !== p.arm && fits(p, ARMS[best]) && pay(ARMS[best].cost)) { for (const [r, n] of cur.cost) if (r === R.WEAPONS) back(r, n * 0.8); p.arm = best; p.weapon = fine(ARMS[best]); p.wear = undefined; } } // Al formar se cambia el arma por la que pide el puesto.
    else if (p.weapon === 1 && fine(cur) > 1 && stock[R.WEAPONS] >= 4 && pay(cur.cost)) p.weapon = 2;
    // Los oficiales y los tiradores llevan además algo corto en el cinto, si su pueblo lo hace.
    if (lvl === 'todo' && p.weapon && !p.alt && (p.unit === 1 || p.unit === 3 || p.rank >= 2)) { const b = arsenalOf(sim, p, k).find((i) => ARMS[i].duty === 'cinto'); if (b && b !== p.arm && stock[R.WEAPONS] >= 3 && pay(ARMS[b].cost)) p.alt = { arm: b, weapon: fine(ARMS[b]) }; }
  }
  if (lvl === 'arma') return;
  if (p.armor < wantCls(p) && (p.armor < 2 || wantCls(p) > 2)) { const [v, i] = chooseSuit(sim, p, k, has); if (v > p.armor) { for (const [r, n] of suitOf(p).cost) if (r === R.ARMOR) back(r, n * 0.7); pay(i ? SUITS[i].cost : ARMORS[v].cost); p.armor = v; p.suit = i; } }
  if (p.armor >= 2 && !p.helm && (p.unit === 3 || p.rank > 0 || p.fame > 30 || p.job === 'guardia') && use(R.ARMOR, 0.4)) p.helm = 1; if (p.armor >= 2 && !p.limb && (p.unit === 3 || p.rank > 1) && use(R.ARMOR, 0.4)) p.limb = 1; if ((p.wear ?? 0) > 45 && (use(R.INGOTS, 0.15) || use(R.IRON, 0.25))) p.wear = undefined;
  if (ARMS[p.arm].two) p.shield = 0; else if (!p.shield && stock[R.PLANKS] > 6 && use(R.PLANKS, 0.6)) p.shield = 1;
}
/** Desgasta el arma: una maza de hierro dura mucho más que un filo de pedernal. Devuelve true si se quebró. */
export function dull(p: Person, n: number): boolean { p.wear = (p.wear ?? 0) + (n * (2.4 - p.weapon * 0.6)) / ARMS[p.arm].dur; return p.wear >= 100; }

/** Formaciones. Las elige quien manda, según a quién tenga delante y cuánto sepa. */
export const FORMS = [
  { id: 'linea', name: 'Línea', desc: 'Sin ventajas ni flancos débiles.' },
  { id: 'muro', name: 'Muro de escudos', desc: 'Quien lleva escudo recibe un 30 % menos, y la mitad si son flechas. Todos pegan un 12 % menos.' },
  { id: 'cuna', name: 'Cuña', desc: 'Pega un 20 % más y recibe un 10 % más. La caballería la aprovecha el doble.' },
  { id: 'abierto', name: 'Orden abierto', desc: 'Las flechas aciertan un 35 % menos y los tiradores propios pegan un 12 % más. Los jinetes la destrozan.' },
  { id: 'erizo', name: 'Erizo de picas', desc: 'Los jinetes enemigos pegan la mitad y los piqueros un 25 % más. Es blanco fácil para las flechas.' },
  { id: 'columna', name: 'Columna', desc: 'La más rápida para marchar. Sorprendida así, pega un 15 % menos y recibe un 15 % más.' },
  { id: 'cuadro', name: 'Cuadro', desc: 'Mira hacia los cuatro lados: no tiene flancos y los jinetes le hacen casi la mitad de daño.' },
  { id: 'falange', name: 'Falange', desc: 'De frente recibe un 40 % menos. De costado o en suelo quebrado se deshace y no puede girar.' },
  { id: 'testudo', name: 'Testudo', desc: 'Escudos por todos lados: las flechas casi no entran. Avanza muy lento y pega poco.' },
  { id: 'escalon', name: 'Orden escalonado', desc: 'Filas corridas hacia un costado: el flanco sufre la mitad.' },
  { id: 'hostigar', name: 'Hostigamiento', desc: 'Sueltos, tirando y corriéndose. Los jinetes la castigan.' },
];
export function chooseForm(sim: Sim, a: Army, gen: Person, men: Person[]): number {
  const know = gen.skills[S.LEAD] * 0.6 + gen.skills[S.COMBAT] * 0.3 + (hasTech(sim.king(a.kingdom), 'estrategia') ? 25 : 0); if (know < 16) return 0;
  let bow = 0, cav = 0, n = 0; sim.pgrid.near(gen.x, gen.y, 14, (q) => { if (q.dead) return; const b = q.army ? sim.st.armies.find((x) => x.id === q.army)?.kingdom : q.task?.k === 'defender' ? sim.sett(q.set)?.kingdom : 0; if (!b || !sim.atWar(b, a.kingdom)) return; n++; if (ranged(q)) bow++; if (cavalry(q)) cav++; });
  if (!n) return a.form;
  const sh = men.filter((p) => p.shield).length / men.length, pk = men.filter((p) => ARMS[p.arm].cav >= 0.35).length / men.length, hs = men.filter(cavalry).length / men.length, ar = men.filter(ranged).length / men.length;
  const sc = [0.12, sh * (0.35 + (bow / n) * 0.8), hs * 0.9 + (men.length > n * 1.25 ? 0.3 : 0) + (gen.pers[P.AGR] - 50) / 250, ar * 0.5 + (bow / n) * 0.45 - (cav / n) * 1.2, (cav / n) * 1.5 * pk + pk * 0.1 - (bow / n) * 0.4];
  return sc.indexOf(Math.max(...sc));
}

/** Todo lo que cambia un golpe: arma, armadura, escudo, carga y formación. `fp` y `ff` son las formaciones de quien pega y de quien recibe. */
export function blow(sim: Sim, p: Person, f: Person, fp: number, ff: number, op = 1, of = 1): { hit: number; dmg: number } {
  const w = ARMS[p.arm], far = w.reach > 2, cp = cavalry(p), cf = cavalry(f); let hit = w.acc, dmg = (1 + p.weapon * 0.35) * w.dmg * (1 + Math.min(0.15, p.kills * 0.01));
  if (f.shield) { hit -= far ? 0.14 : 0.06; if (w.split && sim.rng.chance(w.split)) f.shield = 0; }
  if (cf) dmg *= 1 + w.cav;
  if (cp) dmg *= p.charge ? 1 : p.arm === A.lanza_cab ? 2 : 1.35; if (cp) p.charge = 1;
  const su = suitOf(f); dmg *= 1 - (1 - letsIn(su, w.kind)) * (1 - w.pierce); hit += su.stiff * 0.6; if (f.helm) dmg *= 0.95; if (f.limb) dmg *= 0.96; dmg *= 1 + edge(p, far ? AT.PER : AT.FUE) * 0.8; hit += edge(p, far ? AT.PER : AT.DES) * 0.25 - edge(f, AT.DES) * 0.2 + (mastery(p) - p.skills[S.COMBAT] * 0.5) / 400 - (sk(f, 'esquiva') - f.skills[S.COMBAT] * 0.4) / 420; if (p.body) { const g = grip(p); dmg *= g; hit -= (1 - g) * 0.2; } if (p.items) { dmg *= 1 + bonus(p, 'atk'); wear(p); } if (f.items) { dmg *= 1 - Math.min(0.4, bonus(f, 'def')); wear(f); }
  // Una formación rinde según el orden que conserva: `op` la de quien pega, `of` la de quien recibe.
  const mix = (v: number, o: number) => 1 + (v - 1) * o; if (fp === 1) dmg *= 0.88; else if (fp === 2) dmg *= mix(cp ? 1.4 : 1.2, op); else if (fp === 3 && far) dmg *= 1.12; else if (fp === 4 && w.reach === 2) dmg *= mix(1.25, op);
  if (ff === 1 && f.shield) dmg *= mix(far ? 0.5 : 0.7, of); else if (ff === 2) dmg *= 1.1; else if (ff === 3) { if (far) hit -= 0.2; if (cp) dmg *= 1.3; } else if (ff === 4) { if (cp) dmg *= mix(0.5, of); if (far) hit += 0.08; }
  if (fp > 4 || ff > 4) { const m = formFx(fp, ff, w.reach, cp, !!f.shield, op, of); hit += m.hit; dmg *= m.dmg; }
  return { hit, dmg };
}
/** Quien vence se queda con lo mejor del caído. */
export function loot(p: Person, f: Person): boolean {
  let got = false; if (f.weapon > p.weapon && p.arm !== A.baston) { p.weapon = f.weapon; p.wear = f.wear; p.ench = f.ench; f.ench = undefined; if (!p.army || ranged(p) === ranged(f)) p.arm = f.arm; f.weapon = 0; got = true; }
  if (f.helm && !p.helm) { p.helm = 1; f.helm = 0; } if (f.limb && !p.limb) { p.limb = 1; f.limb = 0; } if (f.armor > p.armor || (f.armor && f.armor === p.armor && suitOf(f).keep < suitOf(p).keep)) { p.armor = f.armor; p.suit = f.suit; f.armor = f.suit = 0; got = true; } if (f.shield && !p.shield && !ARMS[p.arm].two) { p.shield = 1; f.shield = 0; }
  if (ARMS[p.arm].two) p.shield = 0; return got;
}

/** Campos nuevos de cada persona: equipo, don arcano y partida de aventureros. */
export const blankGear = () => ({ arm: 0, /** Hechura de la armadura (SUITS). */ suit: 0, shield: 0, /** Ya cargó en este combate. */ charge: 0, /** Don arcano innato, 0 a 100. */ gift: 0, /** Escuela de magia, vacío si no la estudia. */ magic: '', mana: 0, /** Partida de aventureros. */ party: 0 });
