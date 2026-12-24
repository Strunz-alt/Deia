import { bonus, wear } from './items';
import { AT, edge, grip } from './body';
import { mastery, sk } from './practice';
import { take } from '../economy/storage';
import { formFx } from '../military/battle';
import { COSMO, RIPE } from '../culture/cosmos';
import { hasTech } from '../politics/tech';
import type { Sim } from '../sim/sim';
import { P, R, S, type Army, type Kingdom, type Person, type Settlement } from '../sim/state';

export interface ArmDef {
  id: string; name: string; fem?: boolean; dmg: number; reach: number; /** Pasos de espera extra entre golpes. */ slow: number; /** No deja mano para el escudo. */ two?: boolean;
  /** Daño extra contra jinetes, contra armadura (parte que ignora) y probabilidad de romper el escudo. */ cav: number; pierce: number; split: number;
  tech?: string; /** Cosmovisión que la inventó: sólo la usa su gente. */ cult?: string; desc: string;
}
/** Armas. El orden es el índice que guarda `Person.arm`; `Person.weapon` dice el material (0 madera, 1 hierro, 2 acero). */
export const ARMS: ArmDef[] = [
  { id: 'garrote', name: 'Garrote', dmg: 1, reach: 1, slow: 0, cav: 0, pierce: 0, split: 0, desc: 'Lo que hay a mano cuando el pueblo no tiene armas en su depósito.' },
  { id: 'lanza', name: 'Lanza', fem: true, dmg: 0.98, reach: 1, slow: 0, cav: 0.35, pierce: 0.05, split: 0, desc: 'Barata y fácil de usar. Frena a los jinetes.' },
  { id: 'espada', name: 'Espada', fem: true, dmg: 1.1, reach: 1, slow: 0, cav: 0, pierce: 0, split: 0, tech: 'metalurgia', desc: 'Equilibrada: el arma de quien ya sabe pelear.' },
  { id: 'hacha', name: 'Hacha de guerra', fem: true, dmg: 1.16, reach: 1, slow: 0, cav: 0, pierce: 0.1, split: 0.22, desc: 'Parte escudos.' },
  { id: 'maza', name: 'Maza', fem: true, dmg: 0.98, reach: 1, slow: 0, cav: 0, pierce: 0.6, split: 0.05, tech: 'metalurgia', desc: 'Abolla la armadura: más de la mitad de su protección no sirve contra ella.' },
  { id: 'daga', name: 'Daga', fem: true, dmg: 0.78, reach: 1, slow: -1, cav: -0.2, pierce: 0.2, split: 0, desc: 'Rápida y fácil de esconder. Duplica el daño por sorpresa.' },
  { id: 'pica', name: 'Pica', fem: true, dmg: 1, reach: 2, slow: 1, two: true, cav: 0.9, pierce: 0.1, split: 0, tech: 'estrategia', desc: 'Larga: golpea desde la segunda fila y detiene una carga.' },
  { id: 'alabarda', name: 'Alabarda', fem: true, dmg: 1.34, reach: 2, slow: 1, two: true, cav: 0.45, pierce: 0.3, split: 0.12, tech: 'acero', desc: 'Hacha y pica en un mismo mango. Pide las dos manos.' },
  { id: 'arco', name: 'Arco', dmg: 0.75, reach: 6, slow: 0, two: true, cav: 0, pierce: 0, split: 0, tech: 'arqueria', desc: 'Hiere de lejos. Los escudos lo detienen.' },
  { id: 'ballesta', name: 'Ballesta', fem: true, dmg: 1.2, reach: 7, slow: 3, two: true, cav: 0.1, pierce: 0.55, split: 0, tech: 'ingenieria', desc: 'Atraviesa la armadura, pero tarda en cargarse.' },
  { id: 'lanza_cab', name: 'Lanza de caballería', fem: true, dmg: 1.05, reach: 1, slow: 0, cav: 0.1, pierce: 0.25, split: 0.05, tech: 'equitacion', desc: 'Demoledora en la carga: el primer golpe de cada combate vale el doble.' },
  { id: 'baston', name: 'Bastón arcano', dmg: 0.7, reach: 1, slow: 0, two: true, cav: 0, pierce: 0, split: 0, desc: 'Poca cosa como garrote. En manos de un hechicero encauza el maná.' },
  { id: 'hacha_pico', name: 'Hacha de pico', fem: true, dmg: 1.08, reach: 1, slow: 0, cav: 0, pierce: 0.45, split: 0.08, cult: 'mesopotamia', desc: 'Hoja angosta con tubo para el mango: atraviesa cascos y corazas.' },
  { id: 'jopesh', name: 'Jopesh', dmg: 1.12, reach: 1, slow: 0, cav: 0, pierce: 0, split: 0.28, cult: 'egipto', desc: 'Espada curva como una hoz. Engancha el escudo y lo arranca.' },
  { id: 'dori', name: 'Dori', dmg: 0.94, reach: 2, slow: 1, cav: 0.55, pierce: 0.1, split: 0, cult: 'atenas', desc: 'Lanza larga de una mano: golpea desde la segunda fila sin soltar el escudo.' },
  { id: 'xifos', name: 'Xifos', dmg: 0.94, reach: 1, slow: -1, cav: 0, pierce: 0.12, split: 0, cult: 'esparta', desc: 'Hoja muy corta para pelear pegado al enemigo. Golpea más seguido que nadie.' },
  { id: 'gladio', name: 'Gladio', dmg: 1.08, reach: 1, slow: 0, cav: 0, pierce: 0.32, split: 0.05, cult: 'roma', desc: 'Espada corta de estocada: entra por los huecos de la armadura.' },
  { id: 'gada', name: 'Gada', fem: true, dmg: 1.4, reach: 1, slow: 1, cav: 0, pierce: 0.6, split: 0.12, cult: 'india', desc: 'Maza de cabeza esférica, pesada y lenta. Casi ninguna armadura la detiene.' },
  { id: 'ge', name: 'Ge', dmg: 1.22, reach: 2, slow: 1, two: true, cav: 0.75, pierce: 0.15, split: 0, cult: 'china', desc: 'Hoja en ángulo sobre un asta larga: descabalga jinetes desde la segunda fila.' },
  { id: 'honda', name: 'Honda', fem: true, dmg: 0.72, reach: 6, slow: 0, cav: 0, pierce: 0.4, split: 0, cult: 'hebrea', desc: 'Lanza piedras que aturden a través del casco y deja una mano para el escudo.' },
  { id: 'arco_recurvo', name: 'Arco recurvo', dmg: 0.84, reach: 8, slow: 0, two: true, cav: 0.1, pierce: 0.1, split: 0, cult: 'persia', desc: 'De cuerno y tendón: tira más lejos y más fuerte que cualquier otro arco.' },
  { id: 'francisca', name: 'Francisca', fem: true, dmg: 1.12, reach: 1, slow: 0, cav: 0, pierce: 0.05, split: 0.45, cult: 'germania', desc: 'Hacha de cabeza curva. Destroza escudos casi golpe por medio.' },
  { id: 'macuahuitl', name: 'Macuahuitl', dmg: 1.42, reach: 1, slow: 0, cav: 0.3, pierce: -0.3, split: 0.05, cult: 'mexica', desc: 'Madera con filos de obsidiana. Corta como nada la carne y se quiebra contra el metal.' },
  { id: 'chaska', name: 'Maza estrellada', fem: true, dmg: 1.1, reach: 1, slow: 0, cav: 0.1, pierce: 0.5, split: 0.15, cult: 'andina', desc: 'Cabeza de puntas en estrella sobre un mango corto. Abolla y parte.' },
  { id: 'tachi', name: 'Tachi', dmg: 1.34, reach: 1, slow: 0, cav: 0.15, pierce: -0.1, split: 0, cult: 'japon', desc: 'Sable largo y curvo, forjado capa sobre capa. El corte más limpio que existe.' },
  { id: 'yatagan', name: 'Yatagán', dmg: 1.06, reach: 1, slow: -1, cav: 0, pierce: 0.05, split: 0, cult: 'otomana', desc: 'Hoja corta de doble curva, sin guarda: pega primero y vuelve a pegar.' },
  { id: 'mandoble', name: 'Espada larga', fem: true, dmg: 1.38, reach: 1, slow: 1, two: true, cav: 0.1, pierce: 0.12, split: 0.08, tech: 'acero', desc: 'Hoja de metro y medio a dos manos. Barre y mantiene lejos.' },
  { id: 'martillo', name: 'Martillo de guerra', dmg: 1.3, reach: 1, slow: 1, two: true, cav: 0.1, pierce: 0.7, split: 0.18, tech: 'acero', desc: 'Pico de un lado y cabeza del otro: la armadura no alcanza.' },
];
export const A = Object.fromEntries(ARMS.map((a, i) => [a.id, i])) as Record<string, number>;
export const METAL = ['madera', 'hierro', 'acero'];
/** Armaduras: `keep` es la parte del golpe que llega al cuerpo; `slow` el freno al perseguir. */
export const ARMORS = [
  { name: 'Sin armadura', keep: 1, slow: 1, desc: '' },
  { name: 'Cuero', keep: 0.86, slow: 1, desc: 'Se corta del cuero de los rebaños. Ligera.' },
  { name: 'Cota de malla', keep: 0.72, slow: 0.97, desc: 'Sale de la herrería. Pide metalurgia.' },
  { name: 'Placas de acero', keep: 0.58, slow: 0.88, desc: 'Para la élite, los oficiales y los ricos. Pide acero y gasta dos armaduras del depósito.' },
];
export const armName = (p: Person): string => (p.weapon ? `${ARMS[p.arm].name.toLowerCase()}${p.arm === A.honda || p.arm === A.macuahuitl ? (p.weapon > 1 ? ' de gran factura' : '') : ` de ${METAL[p.weapon]}`}` : p.arm === A.baston ? 'bastón arcano' : '');
export const gearList = (p: Person): string[] => [armName(p), p.armor ? ARMORS[p.armor].name.toLowerCase() : '', p.shield ? 'escudo' : ''].filter(Boolean);
export const ranged = (p: Person): boolean => ARMS[p.arm].reach > 2;
export const cavalry = (p: Person): boolean => p.unit === 2 && !!p.army;

/** Cuánto vale alguien en una pelea. Lo usan los golpes de Estado, las rebeliones, los duelos y las cacerías. */
export const force = (p: Person): number => 8 + p.skills[S.COMBAT] * 0.5 + (p.weapon ? p.weapon * 10 * ARMS[p.arm].dmg : 0) + p.armor * 4 + p.shield * 3 + Math.min(10, p.kills * 0.6) + p.hp * 0.1;

/** Qué arma le conviene, según su puesto, su raza, su maña y lo que el reino sabe hacer. */
export function chooseArm(sim: Sim, p: Person, k: Kingdom | undefined): number {
  const ok = (id: string) => !ARMS[A[id]].tech || hasTech(k, ARMS[A[id]].tech!), c = p.skills[S.COMBAT], n = p.id % 10;
  // Un pueblo que ya maduró pelea con lo suyo: la infantería, la élite y la guardia, o sus tiradores si su arma es de tiro.
  if (p.alt && ARMS[p.alt.arm].reach > 2 && p.unit === 1) return p.arm; const cu = sim.culture(p.culture), own = cu && cu.ripe >= RIPE.arma ? A[COSMO[cu.cosmos].arm] : 0;
  if (own && (ARMS[own].reach > 2 ? p.unit === 1 : (p.army || p.job === 'soldado' || p.job === 'guardia') && p.unit !== 1 && p.unit !== 2 && n < 7)) return own;
  if (p.unit === 1 || (!p.army && (p.sp === 1 || p.job === 'cazador') && ok('arco'))) return ok('ballesta') && p.sp !== 1 && n < 4 ? A.ballesta : A.arco;
  if (p.unit === 2) return ok('lanza_cab') && c > 26 ? A.lanza_cab : A.lanza;
  if (p.unit === 3) return ok('alabarda') && n < 4 ? A.alabarda : p.sp > 1 ? (n < 5 ? A.hacha : n < 8 && ok('martillo') ? A.martillo : A.maza) : n < 6 && ok('mandoble') ? A.mandoble : ok('espada') ? A.espada : A.hacha;
  if (p.job === 'guardia') return n < 4 && ok('maza') ? A.maza : A.lanza;
  if (!p.army && p.job !== 'soldado') return n < 4 ? A.daga : n < 7 ? A.hacha : A.lanza;
  if (ok('pica') && n < 3) return A.pica;
  if (p.sp > 1) return n < 7 ? A.hacha : ok('maza') ? A.maza : A.lanza;
  return c > 30 && ok('espada') ? A.espada : n < 7 ? A.lanza : ok('maza') && n === 7 ? A.maza : A.hacha;
}

/** Arma a alguien con lo que haya en `stock`: armas y armaduras de la herrería, cuero de los rebaños y tablas para el escudo. */
export function arm(sim: Sim, p: Person, s: Settlement, lvl: 'todo' | 'arma' = 'todo', stock: number[] = s.stock): void {
  const k = sim.king(s.kingdom), steel = hasTech(k, 'acero'), use = (r: number, n: number) => { if (stock[r] < n) return false; if (stock === s.stock) take(s, r, n); else stock[r] -= n; return true; };
  const best = p.arm === A.baston ? A.baston : chooseArm(sim, p, k);
  if (!p.weapon && best !== A.baston) { if (use(R.WEAPONS, 1)) { p.weapon = steel ? 2 : 1; p.arm = best; } else p.arm = p.unit === 1 ? A.arco : A.garrote; }
  else if (p.weapon && p.arm !== best && p.army) p.arm = best; // Al formar se cambia el arma por la que pide el puesto.
  else if (p.weapon === 1 && steel && stock[R.WEAPONS] >= 4 && use(R.WEAPONS, 1)) p.weapon = 2;
  if (lvl === 'arma') return;
  if (p.armor < 2) { const plate = steel && (p.unit === 3 || p.rank >= 2 || p.fame > 60); if (plate && use(R.ARMOR, 2)) p.armor = 3; else if (hasTech(k, 'metalurgia') && use(R.ARMOR, 1)) p.armor = 2; else if (!p.armor && stock[R.LEATHER] >= 2 && use(R.LEATHER, 1.5)) p.armor = 1; }
  if (p.armor >= 2 && !p.helm && (p.unit === 3 || p.rank > 0 || p.fame > 30 || p.job === 'guardia') && use(R.ARMOR, 0.4)) p.helm = 1; if (p.armor >= 2 && !p.limb && (p.unit === 3 || p.rank > 1) && use(R.ARMOR, 0.4)) p.limb = 1; if ((p.wear ?? 0) > 45 && (use(R.INGOTS, 0.15) || use(R.IRON, 0.25))) p.wear = undefined;
  if (ARMS[p.arm].two) p.shield = 0; else if (!p.shield && stock[R.PLANKS] > 6 && use(R.PLANKS, 0.6)) p.shield = 1;
}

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
  const w = ARMS[p.arm], far = w.reach > 2, cp = cavalry(p), cf = cavalry(f); let hit = 0, dmg = (1 + p.weapon * 0.35) * w.dmg * (1 + Math.min(0.15, p.kills * 0.01));
  if (f.shield) { hit -= far ? 0.14 : 0.06; if (w.split && sim.rng.chance(w.split)) f.shield = 0; }
  if (cf) dmg *= 1 + w.cav;
  if (cp) dmg *= p.charge ? 1 : p.arm === A.lanza_cab ? 2 : 1.35; if (cp) p.charge = 1;
  dmg *= 1 - (1 - ARMORS[f.armor].keep) * (1 - w.pierce); if (f.helm) dmg *= 0.95; if (f.limb) dmg *= 0.96; dmg *= 1 + edge(p, far ? AT.PER : AT.FUE) * 0.8; hit += edge(p, far ? AT.PER : AT.DES) * 0.25 - edge(f, AT.DES) * 0.2 + (mastery(p) - p.skills[S.COMBAT] * 0.5) / 400 - (sk(f, 'esquiva') - f.skills[S.COMBAT] * 0.4) / 420; if (p.body) { const g = grip(p); dmg *= g; hit -= (1 - g) * 0.2; } if (p.items) { dmg *= 1 + bonus(p, 'atk'); wear(p); } if (f.items) { dmg *= 1 - Math.min(0.4, bonus(f, 'def')); wear(f); }
  // Una formación rinde según el orden que conserva: `op` la de quien pega, `of` la de quien recibe.
  const mix = (v: number, o: number) => 1 + (v - 1) * o; if (fp === 1) dmg *= 0.88; else if (fp === 2) dmg *= mix(cp ? 1.4 : 1.2, op); else if (fp === 3 && far) dmg *= 1.12; else if (fp === 4 && w.reach === 2) dmg *= mix(1.25, op);
  if (ff === 1 && f.shield) dmg *= mix(far ? 0.5 : 0.7, of); else if (ff === 2) dmg *= 1.1; else if (ff === 3) { if (far) hit -= 0.2; if (cp) dmg *= 1.3; } else if (ff === 4) { if (cp) dmg *= mix(0.5, of); if (far) hit += 0.08; }
  if (fp > 4 || ff > 4) { const m = formFx(fp, ff, w.reach, cp, !!f.shield, op, of); hit += m.hit; dmg *= m.dmg; }
  return { hit, dmg };
}
/** Quien vence se queda con lo mejor del caído. */
export function loot(p: Person, f: Person): boolean {
  let got = false; if (f.weapon > p.weapon && p.arm !== A.baston) { p.weapon = f.weapon; p.wear = f.wear; p.ench = f.ench; f.ench = undefined; if (!p.army || ranged(p) === ranged(f)) p.arm = f.arm; f.weapon = 0; got = true; }
  if (f.helm && !p.helm) { p.helm = 1; f.helm = 0; } if (f.limb && !p.limb) { p.limb = 1; f.limb = 0; } if (f.armor > p.armor) { p.armor = f.armor; f.armor = 0; got = true; } if (f.shield && !p.shield && !ARMS[p.arm].two) { p.shield = 1; f.shield = 0; }
  if (ARMS[p.arm].two) p.shield = 0; return got;
}

/** Máquinas de asedio: tablas que cuestan, daño por asediante y paso, y si tiran desde lejos. */
export const ENGINES = [
  { name: '', planks: 0, wall: 0.15, far: 0 },
  { name: 'Ariete', planks: 12, wall: 0.36, far: 0, tech: 'ingenieria', desc: 'Golpea la puerta. Hay que llegar hasta ella.' },
  { name: 'Catapulta', planks: 20, wall: 0.44, far: 0.05, tech: 'matematicas', desc: 'Además de la muralla, alguna piedra cae dentro.' },
  { name: 'Trabuquete', planks: 34, wall: 0.6, far: 0.1, tech: 'acero', desc: 'El contrapeso arroja rocas enormes sobre murallas y casas.' },
];
export function buildEngine(k: Kingdom, s: Settlement): number {
  for (let i = 3; i > 0; i--) if (hasTech(k, 'ingenieria') && hasTech(k, ENGINES[i].tech!) && s.stock[R.PLANKS] >= ENGINES[i].planks) { take(s, R.PLANKS, ENGINES[i].planks); return i; }
  return 0;
}

/** Campos nuevos de cada persona: equipo, don arcano y partida de aventureros. */
export const blankGear = () => ({ arm: 0, shield: 0, /** Ya cargó en este combate. */ charge: 0, /** Don arcano innato, 0 a 100. */ gift: 0, /** Escuela de magia, vacío si no la estudia. */ magic: '', mana: 0, /** Partida de aventureros. */ party: 0 });
