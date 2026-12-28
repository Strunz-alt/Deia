import { remember } from '../mind/memory';
import { ARMS, suitOf } from './arsenal';
import { AT } from './attrs';
import { practiceMonth } from './practice';
import { SPECIES } from './species';
import { bonus } from './items';
import { hasBuilding } from '../economy/buildings';
import type { Sim } from '../sim/sim';
import { P, S, bodyShape, type Body, type Person, type Settlement, type Wound, type WoundKind } from '../sim/state';

/**
 * El cuerpo de cada persona: atributos, rasgos con efecto, carácter, heridas por zona y estados pasajeros.
 * Los atributos y el carácter se calculan; sólo se guarda lo que no se puede deducir (herencia, heridas, práctica).
 */
const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));
/** Azar fijo por persona, 0-1: no consume el azar del mundo. */
export const luckOf = (id: number, k: number): number => { let t = Math.imul(id ^ (k * 7919 + 13), 0x9e3779b1); t = Math.imul(t ^ (t >>> 15), 0x85ebca6b); t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

// ------------------------------------------------------------------ atributos
export const ATTRS = [
  { id: 'fuerza', name: 'Fuerza', does: 'daño cuerpo a cuerpo y carga que soporta' }, { id: 'destreza', name: 'Destreza', does: 'puntería y esquiva' }, { id: 'constitucion', name: 'Constitución', does: 'salud máxima, curación y resistencia a las pestes' },
  { id: 'inteligencia', name: 'Inteligencia', does: 'rapidez para aprender y techo de lo que se puede aprender' }, { id: 'sabiduria', name: 'Sabiduría', does: 'recuperación del maná y prudencia al pelear' }, { id: 'carisma', name: 'Carisma', does: 'elecciones, sucesiones y trato' },
  { id: 'percepcion', name: 'Percepción', does: 'puntería a distancia y reacción ante un golpe cargado' }, { id: 'voluntad', name: 'Voluntad', does: 'seguir en pie malherido y no huir' }, { id: 'suerte', name: 'Suerte', does: 'golpes críticos y botín' },
] as const;
export { AT };
/** Inclinación de cada especie. La salud y la fuerza bruta ya vienen en species.ts. */
const KIND = [[0, 0, 0, 2, 0, 5, 0, 0, 4], [-6, 10, -8, 6, 6, 2, 10, 0, 0], [8, -6, 10, 0, 2, -4, 0, 6, 0], [12, -2, 10, -8, -6, -5, 2, 2, 0]];
/** Se nace con ellos: mitad de los padres, mitad azar propio. */
export function genes(id: number, sp: number, ma?: Person, pa?: Person): number[] { return ATTRS.map((_, k) => { const own = 50 + (luckOf(id, k) + luckOf(id, k + 40) - 1) * 30; return Math.round(clamp(ma && pa && ma.sp === sp && pa.sp === sp ? (gene(ma, k) + gene(pa, k)) * 0.3 + own * 0.4 : own, 5, 95)); }); }
/** Los atributos de nacimiento completos, listos para guardar. */
export const autoGenes = (p: Person): number[] => ATTRS.map((_, k) => Math.round(gene(p, k)));
const gene = (p: Person, k: number): number => p.gen?.[k] ?? 50 + (luckOf(p.id, k) + luckOf(p.id, k + 40) - 1) * 30;

export interface TraitFx { at?: Partial<Record<keyof typeof AT, number>>; no?: string[]; d: string; /** Nace con él: probabilidad. */ born?: number; /** Cómo se adquiere en vida. */ how?: string }
/** Rasgos con efecto en el juego. `no`: los que desplaza. */
export const TRAITS: Record<string, TraitFx> = {
  genio: { at: { INT: 22 }, no: ['torpe'], d: 'aprende mucho más rápido y suma 35 de Erudición al recibirlo' }, 'fortachón': { at: { FUE: 20 }, no: ['enfermizo', 'débil'], d: 'carga más, pega más fuerte y suma 15 de Combate' }, 'débil': { at: { FUE: -18 }, no: ['fortachón'], d: 'pega y carga menos', born: 0.03 },
  'ágil': { at: { DES: 12 }, no: ['lento'], d: 'camina más rápido y esquiva mejor' }, lento: { at: { DES: -8 }, no: ['ágil'], d: 'camina más despacio', born: 0.025 }, resistente: { at: { CON: 18 }, no: ['frágil', 'enfermizo'], d: 'tiene más salud y cicatriza antes', born: 0.03 }, 'frágil': { at: { CON: -18 }, no: ['resistente'], d: 'tiene menos salud y las heridas le calan más', born: 0.025 },
  talentoso: { d: 'todo lo que practica le rinde un tercio más', no: ['torpe'], born: 0.02 }, torpe: { at: { DES: -14 }, no: ['ágil', 'talentoso', 'genio'], d: 'erra más golpes y le cuesta aprender', born: 0.03 },
  valiente: { at: { VOL: 14 }, no: ['cobarde'], d: 'no abandona una pelea hasta el final', how: 'sobreviviendo a muchas peleas' }, cobarde: { at: { VOL: -16 }, no: ['valiente'], d: 'huye en cuanto lo hieren', how: 'huyendo una y otra vez' }, 'carismático': { at: { CAR: 20 }, d: 'suma 25 de Mando al recibirlo y da legitimidad si gobierna' }, intimidante: { d: 'sus rivales se rinden o huyen antes', how: 'con ocho muertes a cuestas' },
  sanador: { d: 'las heridas que venda cierran el doble de rápido', how: 'con medicina 70' }, regenerativo: { d: 'recupera salud y cierra heridas tres veces más rápido', born: 0.004 }, inmune: { no: ['enfermizo'], d: 'ninguna peste ni infección lo toca', born: 0.008 },
  'vampírico': { at: { FUE: 14, CON: 8 }, no: ['bendito'], d: 'se cura con el daño que hace, envejece a la mitad y vive con menos ánimo', how: 'sobreviviendo a la mordida de un vampiro' }, 'licántropo': { at: { FUE: 8 }, no: ['bendito'], d: 'cicatriza el doble; en invierno pega un 40 % más y pelea hasta matar', how: 'sobreviviendo a la mordida de un licántropo' },
  longevo: { d: 'vive un cuarto más' }, enfermizo: { at: { CON: -10 }, no: ['fortachón', 'bendito', 'resistente', 'inmune'], d: 'las enfermedades lo matan más' }, 'estéril': { d: 'no puede tener hijos' }, 'don arcano': { d: 'puede aprender magia' }, loco: { d: 'ataca a quien tenga cerca' },
  bendito: { no: ['maldito', 'enfermizo', 'vampírico', 'licántropo'], d: 'recibe la mitad del daño, no se enferma y vive más' }, maldito: { no: ['bendito', 'inmortal'], d: 'vive menos' }, inmortal: { no: ['maldito'], d: 'no envejece ni muere' },
};
/** Rasgos de nacimiento que no gastan el azar del mundo. */
export function bornTraits(id: number, own: string[], ma?: Person, pa?: Person): void { let n = 200; for (const [t, d] of Object.entries(TRAITS)) { n++; if (!d.born || d.no?.some((q) => own.includes(q))) continue; if (luckOf(id, n) < d.born * (ma?.traits.includes(t) || pa?.traits.includes(t) ? 6 : 1)) own.push(t); } }
export const has = (p: Person, t: string): boolean => p.traits.length > 0 && p.traits.includes(t);
/** Suma un rasgo si no choca con otro. */
export function gain(sim: Sim, p: Person, t: string, why: string): boolean { if (p.traits.includes(t) || TRAITS[t].no?.some((q) => p.traits.includes(q))) return false; p.traits.push(t); sim.bio(p, why); return true; }

const AT_KEYS = Object.keys(AT) as (keyof typeof AT)[];
/** Atributo de base, sin edad ni heridas, 1-100. */
export function attrBase(p: Person, k: number): number {
  let v = gene(p, k) + (KIND[p.sp]?.[k] ?? 0); if (p.traits.length) { const id = AT_KEYS[k]; for (const t of p.traits) v += TRAITS[t]?.at?.[id] ?? 0; }
  if (p.sk) { if (k === AT.FUE) v += (p.sk.fuerza ?? 0) * 0.2; else if (k === AT.CON) v += (p.sk.resistencia ?? 0) * 0.15; else if (k === AT.DES) v += (p.sk.velocidad ?? 0) * 0.12; } return clamp(v, 1, 100);
}
/** Lo que se aparta de lo normal en su especie, -0,5 a 0,5: así se usa en los cálculos. */
export const edge = (p: Person, k: number): number => (attrBase(p, k) - 50 - (KIND[p.sp]?.[k] ?? 0)) / 100;
/** Cuánto pesan los años en el cuerpo, 0-0,35. */
export const frailty = (sim: Sim, p: Person): number => { const f = sim.age(p) / (SPECIES[p.sp].life * (has(p, 'vampírico') ? 2 : 1)); return f < 0.62 ? 0 : Math.min(0.35, (f - 0.62) * 0.9); };
/** Atributo vigente: con la edad y las heridas encima. */
export function attr(sim: Sim, p: Person, k: number): number { let v = attrBase(p, k); if (k <= AT.CON) v *= 1 - frailty(sim, p); if (p.body) { if (k === AT.FUE) v *= grip(p); else if (k === AT.DES) v *= 0.5 + mobility(p) * 0.5; else if (k === AT.PER || k === AT.INT) v *= wits(p); } return clamp(v, 1, 100); }
/** Salud máxima: la de su especie, su constitución y lo que lleva puesto. */
export const maxLife = (p: Person): number => SPECIES[p.sp].hp * (1 + edge(p, AT.CON) * 0.45) + (p.items ? bonus(p, 'vida') : 0);

// ------------------------------------------------------------------ carácter
export interface PsyDef { id: string; name: string; does: string; f: (p: Person) => number }
const q = (p: Person, k: number, w: number) => (p.pers[k] - 50) * w, a = (p: Person, k: number, w: number) => (attrBase(p, k) - 50) * w;
/** Rasgos psicológicos: salen de la personalidad heredada, de los atributos y de un matiz propio. */
export const PSY: PsyDef[] = [
  { id: 'ambicion', name: 'Ambición', does: 'busca cargos', f: (p) => p.pers[P.AMB] }, { id: 'valentia', name: 'Valentía', does: 'sostiene una pelea', f: (p) => p.pers[P.COU] + (has(p, 'valiente') ? 20 : has(p, 'cobarde') ? -25 : 0) }, { id: 'lealtad', name: 'Lealtad', does: 'no conspira', f: (p) => p.pers[P.LOY] },
  { id: 'honestidad', name: 'Honestidad', does: 'delinque menos', f: (p) => 50 + q(p, P.LOY, 0.5) + q(p, P.PIE, 0.3) - q(p, P.AGR, 0.2) }, { id: 'emocional', name: 'Inteligencia emocional', does: 'se lleva mejor con la gente', f: (p) => 50 + a(p, AT.CAR, 0.5) + a(p, AT.SAB, 0.5) + q(p, P.SOC, 0.3) }, { id: 'curiosidad', name: 'Curiosidad', does: 'investiga y explora', f: (p) => p.pers[P.CUR] },
  { id: 'paciencia', name: 'Paciencia', does: 'en combate espera y se cubre', f: (p) => 50 - q(p, P.AGR, 0.5) + a(p, AT.SAB, 0.4) }, { id: 'crueldad', name: 'Crueldad', does: 'remata a los caídos', f: (p) => 50 + q(p, P.AGR, 0.7) - q(p, P.PIE, 0.3) }, { id: 'generosidad', name: 'Generosidad', does: 'ayuda a sus amigos con hambre', f: (p) => 50 - q(p, P.AMB, 0.4) + q(p, P.SOC, 0.3) + q(p, P.PIE, 0.2) },
  { id: 'disciplina', name: 'Disciplina', does: 'le rinde más entrenar', f: (p) => 50 + a(p, AT.VOL, 0.5) + q(p, P.LOY, 0.4) }, { id: 'sociabilidad', name: 'Sociabilidad', does: 'conversa más', f: (p) => p.pers[P.SOC] }, { id: 'impulsividad', name: 'Impulsividad', does: 'se arriesga con golpes cargados', f: (p) => 50 + q(p, P.AGR, 0.4) - a(p, AT.SAB, 0.5) },
  { id: 'prudencia', name: 'Prudencia', does: 'se retira a tiempo', f: (p) => 50 - q(p, P.COU, 0.4) + a(p, AT.SAB, 0.5) }, { id: 'orgullo', name: 'Orgullo', does: 'no se rinde ante nadie', f: (p) => 50 + q(p, P.AMB, 0.5) + q(p, P.COU, 0.2) }, { id: 'codicia', name: 'Codicia', does: 'se tienta con lo ajeno', f: (p) => 50 + q(p, P.AMB, 0.5) - q(p, P.PIE, 0.3) },
  { id: 'compasion', name: 'Compasión', does: 'perdona y venda al vencido', f: (p) => 50 + q(p, P.PIE, 0.4) - q(p, P.AGR, 0.5) + q(p, P.SOC, 0.2) }, { id: 'desconfianza', name: 'Desconfianza', does: 'tarda en hacer amigos', f: (p) => 50 - q(p, P.SOC, 0.5) + q(p, P.AGR, 0.2) }, { id: 'determinacion', name: 'Determinación', does: 'tarda más en caer sin sentido', f: (p) => 50 + a(p, AT.VOL, 0.5) + q(p, P.AMB, 0.3) },
];
const PSY_AT = Object.fromEntries(PSY.map((d, i) => [d.id, i])) as Record<string, number>;
/** Los que ya existen como personalidad heredada: se editan ahí. */
export const PSY_BASE = new Set(['ambicion', 'valentia', 'lealtad', 'curiosidad', 'sociabilidad']);
export function psy(p: Person, id: string): number { const i = PSY_AT[id], base = PSY_BASE.has(id); return clamp(PSY[i].f(p) + (base ? 0 : (luckOf(p.id, 80 + i) - 0.5) * 32 + (p.bent?.[id] ?? 0))); }

// ------------------------------------------------------------------ zonas y heridas
export const ZONES = [
  { name: 'cabeza', aim: 0.62, dmg: 1.5, w: 9 }, { name: 'torso', aim: 1, dmg: 1, w: 40 }, { name: 'brazo derecho', aim: 0.82, dmg: 0.7, w: 12 }, { name: 'brazo izquierdo', aim: 0.82, dmg: 0.7, w: 12 }, { name: 'manos', aim: 0.66, dmg: 0.5, w: 5 }, { name: 'pierna derecha', aim: 0.85, dmg: 0.75, w: 10 }, { name: 'pierna izquierda', aim: 0.85, dmg: 0.75, w: 10 }, { name: 'pies', aim: 0.7, dmg: 0.5, w: 2 },
];
export const Z = { HEAD: 0, TORSO: 1, ARM_R: 2, ARM_L: 3, HANDS: 4, LEG_R: 5, LEG_L: 6, FEET: 7 } as const;
/** Zona al azar según lo expuesta que está. */
export const rollZone = (sim: Sim): number => { let r = sim.rng.next() * 100; for (let i = 0; i < ZONES.length; i++) if ((r -= ZONES[i].w) < 0) return i; return 1; };
export const bodyOf = (p: Person): Body => (p.body ??= bodyShape({ w: [] }));
const hurtAt = (p: Person, l: number[]): number => { let n = 0; if (p.body) for (const w of p.body.w) if (l.includes(w.z)) n += w.lost ? 0.9 : (w.sev + w.perm) / 100; return n; };
const LEGS = [Z.LEG_R, Z.LEG_L, Z.FEET], ARMS_ = [Z.ARM_R, Z.HANDS], HEAD = [Z.HEAD];
/** Cuánto le queda de andar, de manejar un arma y de lucidez, 0-1. */
export const mobility = (p: Person): number => (p.body?.w.length ? Math.max(0.3, 1 - hurtAt(p, LEGS) * 0.55) : 1);
export const grip = (p: Person): number => (p.body?.w.length ? Math.max(0.35, 1 - hurtAt(p, ARMS_) * 0.5) : 1);
export const offhand = (p: Person): number => (p.body?.w.length ? Math.max(0.2, 1 - hurtAt(p, [Z.ARM_L]) * 0.7) : 1);
export const wits = (p: Person): number => (p.body?.w.length ? Math.max(0.4, 1 - hurtAt(p, HEAD) * 0.45) : 1);
export const pain = (p: Person): number => (p.body ? Math.min(100, p.body.w.reduce((n, w) => n + w.sev * (w.tr ? 0.6 : 1), 0) * 0.7) : 0);
export const WOUND: Record<WoundKind, string> = { corte: 'corte', golpe: 'contusión', punzada: 'herida punzante', quemadura: 'quemadura', mordida: 'mordida' };
export const woundText = (w: Wound): string => (w.lost ? `Perdió ${['', '', 'el brazo derecho', 'el brazo izquierdo', 'una mano', 'la pierna derecha', 'la pierna izquierda', 'un pie'][w.z]}` : w.sev < 1 ? `Cicatriz de ${WOUND[w.k]} en ${where(w.z)}` : `${w.sev > 70 ? 'Grave' : w.sev > 35 ? 'Seria' : 'Leve'}: ${WOUND[w.k]} en ${where(w.z)}`);
export const where = (z: number): string => (z === Z.HANDS ? 'las manos' : z === Z.FEET ? 'los pies' : z >= Z.LEG_R || z === Z.HEAD ? `la ${ZONES[z].name}` : `el ${ZONES[z].name}`);

/** Deja una herida si el golpe fue serio. Devuelve la herida o null. */
export function injure(sim: Sim, p: Person, dmg: number, k: WoundKind, by: string, z = rollZone(sim)): Wound | null {
  if (p.dead) return null; const f = (dmg / maxLife(p)) * (has(p, 'frágil') ? 1.25 : 1); if (f < 0.13) return null; const b = bodyOf(p), sev = clamp(f * 165, 12, 100), old = b.w.find((w) => w.z === z && w.sev > 0 && !w.lost), { rng } = sim;
  let w: Wound; if (old) { old.sev = clamp(old.sev + sev * 0.6); old.top = Math.max(old.top, old.sev); old.t = sim.tick; old.tr = 0; old.by = by; old.k = k; w = old; } else { w = { z, k, sev, top: sev, perm: 0, t: sim.tick, tr: 0, by }; b.w.push(w); }
  if (sev > 42 && k !== 'golpe' && k !== 'quemadura' && rng.chance(0.55)) p.bleed = Math.max(p.bleed ?? 0, Math.round(3 + sev / 14));
  if (w.sev > 88 && k === 'corte' && z >= Z.ARM_R && rng.chance(0.12)) { w.lost = 1; w.perm = 90; sim.bio(p, `${woundText(w)} (${by}).`); disarm(sim, p); }
  if (b.w.length > 14) { const i = b.w.reduce((m, q, n) => (q.lost ? m : b.w[m].lost || q.sev + q.perm < b.w[m].sev + b.w[m].perm ? n : m), 0); b.w.splice(i, 1); }
  // Un golpe en la cabeza o quedar al borde de la muerte puede dejar sin sentido.
  if (p.hp > 0 && ((z === Z.HEAD && sev > 45) || p.hp < maxLife(p) * 0.14) && !has(p, 'inmortal') && rng.chance(0.62 - edge(p, AT.VOL) * 0.8 - (psy(p, 'determinacion') - 50) / 250)) { b.ko = sim.tick + 7 + rng.int(12); p.path = null; }
  return w;
}
/** Se le cae lo que empuña: si tiene otra arma a mano, la saca. */
export function disarm(sim: Sim, p: Person): boolean { if (!p.weapon && !p.arm) return false; void sim; const s = p.alt; p.weapon = s?.weapon ?? 0; p.arm = s?.arm ?? 0; p.wear = s?.wear; p.ench = s?.ench; p.alt = undefined; return true; }
export const out = (sim: Sim, p: Person): boolean => (p.body?.ko ?? 0) > sim.tick;
export const down = (sim: Sim, p: Person): boolean => (p.body?.down ?? 0) > sim.tick;

/** Venda heridas: cortan la hemorragia, sanan antes y dejan menos secuela. */
export function treat(sim: Sim, doc: Person, p: Person, skill: number): number {
  let n = 0; p.bleed = 0; for (const w of p.body?.w ?? []) if (w.sev > 0 && !w.tr) { w.tr = has(doc, 'sanador') ? 2 : 1; w.sev = Math.max(1, w.sev - 4 - skill * 0.16); n++; } if (n) sim.fx.push({ k: 'cura', x: p.x, y: p.y }); return n;
}
/** Peor herida abierta sin atender, 0 si no hay. */
export const needsCare = (p: Person): number => { let n = p.bleed ? 40 : 0; if (p.body) for (const w of p.body.w) if (!w.tr && w.sev > n) n = w.sev; return n; };

// ------------------------------------------------------------------ estados pasajeros
export type Aura = NonNullable<Body['fx']>[number]['k'];
export const AURAS: Record<Aura, string> = { amparo: 'Amparado: recibe un 40 % menos de daño', vigor: 'Con vigor: pega un 30 % más', debil: 'Debilitado: pega un 30 % menos', confuso: 'Confundido: erra mucho más', veneno: 'Envenenado: pierde salud cada día', lento: 'Entumecido: se mueve a la mitad' };
export function bless(sim: Sim, p: Person, k: Aura, days: number, n = 1): void { const b = bodyOf(p); b.fx = (b.fx ?? []).filter((f) => f.k !== k && f.until > sim.tick); b.fx.push({ k, until: sim.tick + days, n }); }
export const under = (sim: Sim, p: Person, k: Aura): number => { if (p.body?.fx) for (const f of p.body.fx) if (f.k === k && f.until > sim.tick) return f.n; return 0; };

// ------------------------------------------------------------------ paso del tiempo
/** Un día de un cuerpo con algo encima. Devuelve false si no puede actuar. */
export function bodyDay(sim: Sim, p: Person): boolean {
  const b = p.body!, t = sim.tick; if (b.sta !== undefined) { b.sta += 2.2 + edge(p, AT.CON) * 2 + (p.sk?.resistencia ?? 0) / 45; if (b.sta >= 100) b.sta = undefined; }
  if (b.fx) { if (b.fx.some((f) => f.until <= t)) { b.fx = b.fx.filter((f) => f.until > t); if (!b.fx.length) b.fx = undefined; } if (b.fx && t % 2 === 0) { const v = under(sim, p, 'veneno'); if (v) p.hp = Math.max(1, p.hp - v); } }
  if (b.w.length && (t + p.id) % 5 === 0) mend(sim, p, b); if (b.ko && b.ko <= t) b.ko = undefined; if (b.down && b.down <= t) b.down = undefined;
  if (!b.w.length && b.sta === undefined && !b.fx && !b.ko && !b.down && !b.won && !b.lost && !b.fled) p.body = undefined; return !((b.ko ?? 0) > t || (b.down ?? 0) > t);
}
function mend(sim: Sim, p: Person, b: Body): void {
  const { rng } = sim, k = (1 + edge(p, AT.CON)) * (1 - frailty(sim, p)) * (has(p, 'regenerativo') ? 3 : has(p, 'licántropo') ? 2 : 1) * (p.hunger > 80 ? 0.4 : 1) * (p.army || p.party > 0 ? 0.7 : 1); let done = false;
  for (const w of b.w) {
    if (w.sev <= 0 || w.lost) { if (w.lost) w.sev = Math.max(0, w.sev - 2 * k); continue; } w.sev -= (w.tr ? (w.tr > 1 ? 3 : 2) : 1.1) * k;
    if (!w.tr && w.sev > 40 && k < 2 && !has(p, 'inmune') && rng.chance(0.012)) { w.sev = Math.min(100, w.sev + 14); p.bleed = Math.max(p.bleed ?? 0, 6); }
    if (w.sev <= 0) { done = true; w.sev = 0; w.perm = w.top > 55 ? Math.round((w.top - 50) * (w.tr ? 0.25 : 0.5)) : 0; if (w.perm >= 8) sim.bio(p, `Le quedó una secuela en ${where(w.z)}: ${w.by}.`); }
  }
  // Las marcas leves se borran; las serias quedan para siempre.
  if (done) b.w = b.w.filter((w) => w.sev > 0 || w.lost || w.top > 40);
}
/** Mes de una persona adulta: práctica del oficio, rasgos que da la vida y generosidad. */
export function bodyMonth(sim: Sim, p: Person, s: Settlement): void {
  practiceMonth(sim, p, s, !!(hasBuilding(sim, s, 'cuartel') || hasBuilding(sim, s, 'esc_militar'))); const b = p.body;
  if (p.kills >= 8) gain(sim, p, 'intimidante', 'Su nombre alcanza para que otros bajen la mirada.'); if (b) { if ((b.won ?? 0) >= 6 && p.pers[P.COU] > 45) gain(sim, p, 'valiente', 'Tantas peleas ganadas le quitaron el miedo.'); if ((b.fled ?? 0) >= 4 && p.pers[P.COU] < 55) gain(sim, p, 'cobarde', 'Huyó tantas veces que ya nadie espera que se plante.'); }
  if ((p.sk?.medicina ?? 0) >= 70) gain(sim, p, 'sanador', 'Dicen que sus manos cierran lo que tocan.');
  if (p.gold > 2 && psy(p, 'generosidad') > 68) for (const r of p.rel) if (r.v > 35) { const o = sim.person(r.id); if (o && !o.dead && o.set === p.set && o.grain < 1 && o.gold < 0.2 && o.hunger > 45) { p.gold -= 0.5; o.gold += 0.5; remember(sim, o, 'favor', { a: p, s: 'ayuda cuando no tenía qué comer', f: s.hungry > 20 ? 1.3 : 1 }); r.v = Math.min(100, r.v + 1); const back = o.rel.find((z) => z.id === p.id); if (back) back.v = Math.min(100, back.v + 8); break; } }
}
/** Peso que lleva encima frente a lo que soporta: las piezas de metal cansan y frenan. */
export const loadOf = (p: Person): number => suitOf(p).wt + (p.shield ? 4 : 0) + (p.helm ? 2 : 0) + (p.limb ? 3 : 0) + (p.weapon ? ARMS[p.arm].wt : 1) + (p.alt ? 2 : 0) + (p.items?.reduce((n, i) => n + i.w, 0) ?? 0) + p.gold * 0.02 + (p.carry >= 0 ? p.carryN * 1.2 : 0);
export const loadMax = (p: Person): number => 24 + attrBase(p, AT.FUE) * 0.45;
/** Freno por peso, 0,6-1. */
export const burden = (p: Person): number => { if (!p.armor && !p.items) return 1; const f = loadOf(p) / loadMax(p); return f <= 0.75 ? 1 : Math.max(0.6, 1 - (f - 0.75) * 0.8); };
/** Factor de paso: heridas, peso y rasgos. */
export const gait = (sim: Sim, p: Person): number => (p.traits.length ? (p.traits.includes('ágil') ? 1.15 : p.traits.includes('lento') ? 0.86 : 1) : 1) * (p.body ? mobility(p) * (under(sim, p, 'lento') ? 0.5 : 1) : 1) * (p.sk?.velocidad ? 1 + p.sk.velocidad / 700 : 1) * burden(p);
export const isLeader = (p: Person): number => p.skills[S.LEAD];
