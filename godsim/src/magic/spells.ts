import { practice, sk } from '../entities/practice';
import { resistMagic } from '../combat/duel';
import { bless, injure, maxLife } from '../entities/body';
import { take } from '../economy/storage';
import { M } from '../myth/bestiary';
import { spawnCreature } from '../myth/creatures';
import { A } from '../entities/gear';
import { fullName, hurt } from '../entities/life';
import { SPECIES } from '../entities/species';
import { buildingsOf, burnBuilding, maxHp, nearestBuilding } from '../economy/buildings';
import { has } from '../law/legal';
import type { Sim } from '../sim/sim';
import { P, R, S, type Kingdom, type Person, type Settlement } from '../sim/state';
import { manual } from '../player/me';
import { ignite } from '../world/environment';

export interface School { id: string; name: string; mage: [string, string]; dark?: boolean; /** Color de sus conjuros. */ color: string; /** En la guerra. */ war: string; /** En la ciudad, una vez por mes. */ peace: string; fit: (p: Person) => number }
export const MAGIC: School[] = [
  { id: 'fuego', name: 'Fuego', mage: ['Piromante', 'Piromante'], color: '#ff7a2e', war: 'Bola de fuego: quema a varios enemigos a la vez.', peace: 'Alimenta las fraguas sin gastar carbón y salen lingotes de más.', fit: (p) => p.pers[P.AGR] + p.pers[P.COU] },
  { id: 'hielo', name: 'Escarcha', mage: ['Mago de la escarcha', 'Maga de la escarcha'], color: '#7fd4ff', war: 'Dardo helado: hiere y deja al enemigo entumecido.', peace: 'Enfría los graneros: el alimento dura más.', fit: (p) => (100 - p.pers[P.AGR]) + p.pers[P.CUR] * 0.8 },
  { id: 'vida', name: 'Vida', mage: ['Sanador', 'Sanadora'], color: '#8df0a0', war: 'Cierra las heridas del compañero más lastimado.', peace: 'Cura enfermos y heridos de la ciudad.', fit: (p) => p.pers[P.PIE] + p.pers[P.SOC] },
  { id: 'cielo', name: 'Cielo', mage: ['Augur', 'Augur'], color: '#ffe26b', war: 'Rayo: un golpe enorme sobre un solo enemigo.', peace: 'Trae lluvia a los campos y los cultivos crecen antes.', fit: (p) => p.pers[P.CUR] * 1.2 + p.pers[P.PIE] * 0.7 },
  { id: 'encanto', name: 'Encantamiento', mage: ['Encantador', 'Encantadora'], color: '#b06bff', war: 'Quiebra armas y escudos del enemigo.', peace: 'Refuerza edificios y templa las armas de la guarnición.', fit: (p) => p.pers[P.CUR] + p.pers[P.LOY] * 0.9 },
  { id: 'sombra', name: 'Sombra', mage: ['Nigromante', 'Nigromante'], dark: true, color: '#7b3fbf', war: 'Roba la vida del enemigo para sí.', peace: 'Se alimenta de la vida de sus vecinos. Si se descubre, hay escándalo.', fit: (p) => (p.pers[P.AMB] + p.pers[P.AGR] > 132 && p.pers[P.LOY] < 52 ? 230 : 0) },
];
export const SCHOOL: Record<string, School> = Object.fromEntries(MAGIC.map((m) => [m.id, m]));
export const mageName = (p: Person): string => (p.magic ? SCHOOL[p.magic].mage[p.sex ? 0 : 1] : '');
export const magicOn = (sim: Sim): boolean => !sim.st.off.includes('magia');
const COST = 14;

/** Alguien con don aprende una escuela y toma el bastón. `id` la fija el jugador. */
/** Cada raza tiene una magia que le sale sola; no le cierra las otras. */
const bent = (p: Person, id: string): number => (SPECIES[p.sp].school === id ? 45 : 0);
export function awaken(sim: Sim, p: Person, id = ''): void {
  if (!p.gift) p.gift = 40 + sim.rng.int(45); if (!p.traits.includes('don arcano')) p.traits.push('don arcano');
  const m = SCHOOL[id] ?? MAGIC.reduce((a, b) => (b.fit(p) + bent(p, b.id) > a.fit(p) + bent(p, a.id) ? b : a)); p.magic = m.id; p.mana = p.gift; p.arm = A.baston; p.weapon = 0; p.shield = 0;
  sim.bio(p, `Despertó su don y sigue la escuela de ${m.name.toLowerCase()}.`); if (p.gift > 75) sim.log('magia', `${fullName(p)} despierta un don arcano poderoso: ${mageName(p).toLowerCase()} de ${sim.sett(p.set)?.name ?? 'ningún lado'}.`, 2, { who: [p.id], set: p.set });
}
/** Lanza un conjuro de guerra si le alcanza el maná. Devuelve a los caídos, o null si no pudo lanzar. `foe` dice quién es enemigo. */
export function battleCast(sim: Sim, p: Person, f: { x: number; y: number }, foe: (q: Person) => boolean, hitBeast?: (dmg: number) => void): Person[] | null {
  if (!p.magic || p.mana < COST || !magicOn(sim)) return null; const out: Person[] = [], g = p.gift * (0.85 + sk(p, 'magia') / 260), { rng } = sim, T = f as Person, man = !hitBeast; p.mana -= COST; p.cd = 4; if (p.gift < 100 && rng.chance(0.06)) p.gift++;
  const shot = (k: 'fuego' | 'hielo' | 'arcano') => sim.fx.push({ k, x: p.x, y: p.y, x2: f.x, y2: f.y }), why = `un conjuro de ${SCHOOL[p.magic].name.toLowerCase()}`, one = (d: number) => { practice(sim, p, 'magia', 0.4); if (man) { d *= 1 - resistMagic(T); hurt(sim, T, d, why, p.id); if (!T.dead) injure(sim, T, d, p.magic === 'fuego' ? 'quemadura' : 'golpe', why); if (T.dead) out.push(T); } else hitBeast(d); };
  switch (p.magic) {
    case 'fuego': shot('fuego'); if (man) { const l: Person[] = []; sim.pgrid.near(f.x, f.y, 1.6, (q) => { if (!q.dead && l.length < 4 && foe(q)) l.push(q); }); for (const q of l) { hurt(sim, q, 12 + g * 0.22, why, p.id); if (q.dead) out.push(q); } } else one(24 + g * 0.35); break;
    case 'hielo': shot('hielo'); if (man) { T.cd += 5; bless(sim, T, 'lento', 12); } one(13 + g * 0.2); break;
    case 'cielo': sim.fx.push({ k: 'rayo', x: f.x, y: f.y }); one(26 + g * 0.4); break;
    case 'encanto': shot('arcano'); if (man) { bless(sim, T, 'confuso', 10); T.shield = 0; if (T.weapon && rng.chance(0.6)) { T.weapon = 0; T.arm = 0; } if (T.armor > 1) T.armor--; } one(8 + g * 0.1); break;
    case 'sombra': shot('arcano'); if (man) bless(sim, T, 'veneno', 12, 1.2); one(16 + g * 0.25); p.hp = Math.min(maxLife(p), p.hp + 12); break;
    default: { let w: Person | undefined; sim.pgrid.near(p.x, p.y, 7, (q) => { if (!q.dead && !foe(q) && (q.army === p.army || q.party === p.party) && q.hp < maxLife(q) * 0.7 && (!w || q.hp < w.hp)) w = q; }); if (!w) { p.mana += COST - 3; shot('arcano'); one(6 + g * 0.08); } else { w.hp = Math.min(maxLife(w), w.hp + 22 + g * 0.3); sim.fx.push({ k: 'cura', x: w.x, y: w.y }); } }
  }
  return out;
}

/** Vida arcana de una ciudad en un mes: dones que despiertan, conjuros útiles, abusos, accidentes y persecuciones. */
export function magicMonth(sim: Sim, s: Settlement, k: Kingdom, adults: Person[]): void {
  if (!magicOn(sim)) return; const { rng, w } = sim, tower = nearestBuilding(sim, s, 'torre_arcana', s.x, s.y), school = nearestBuilding(sim, s, 'esc_magia', s.x, s.y), ban = has(k, 'magia_prohib'), lic = has(k, 'magia_licencia');
  // La escuela encuentra dones escondidos entre los jóvenes: pocos, y nunca muy fuertes al principio.
  if (school && !ban && rng.chance(0.1)) { const l = adults.filter((p) => !p.gift && !p.master && !p.army && !p.office && p.job !== 'gobernante' && sim.age(p) < SPECIES[p.sp].life * 0.35); if (l.length) { const p = rng.pick(l); p.gift = 20 + rng.int(25); sim.bio(p, `La escuela de magia de ${s.name} descubrió su don.`); } }
  for (const p of adults) {
    if (!p.gift || p.army || p.party || p.dead) continue;
    if (!p.magic) { if (!p.master && !ban && p.job !== 'gobernante' && p.office !== 'juez' && sim.age(p) < SPECIES[p.sp].life * 0.6 && rng.chance(school ? 0.28 : 0.06)) awaken(sim, p); continue; }
    p.mana = Math.min(p.gift, p.mana + (tower ? 32 : 14) * (lic ? 1.25 : 1)); if (p.gift < 100 && rng.chance((tower ? 0.03 : 0) + (school && p.gift < 60 ? 0.08 : 0))) p.gift++;
    if (ban && !SCHOOL[p.magic].dark) { if (rng.chance(0.02)) { p.loyal = Math.max(0, p.loyal - 14); sim.bio(p, 'Lo persiguen por su don y esconde lo que sabe.'); } continue; }
    if (manual(sim, p.id) || p.mana < 24 || !rng.chance(0.7)) continue; const g = p.gift / 100; p.mana -= 20; let say = '';
    switch (p.magic) {
      case 'fuego': if (nearestBuilding(sim, s, 'herreria', s.x, s.y) && s.stock[R.IRON] >= 1) { s.stock[R.IRON]--; s.stock[R.INGOTS] += 1.5 + g * 2; say = 'fragua'; } break;
      case 'hielo': s.stock[R.FOOD] += Math.min(s.pop * 0.05, s.stock[R.FOOD] * 0.02 * (0.5 + g)); say = 'granero'; break;
      case 'vida': { let n = 1 + Math.round(g * 3); for (const q of sim.mem(s.id)) { if (!n) break; if (q.dead || (!q.sick && q.hp > maxLife(q) * 0.6)) continue; q.hp = Math.min(maxLife(q), q.hp + 30 * g + 10); if (q.sick && rng.chance(0.3 + g * 0.5)) { q.immune.push(q.sick); q.sick = 0; q.sickT = 0; } sim.fx.push({ k: 'cura', x: q.x, y: q.y }); q.loyal = Math.min(100, q.loyal + 2); n--; say = 'cura'; } break; }
      case 'cielo': { let n = 0; for (let y = s.y - 7; y <= s.y + 7; y++) for (let x = s.x - 7; x <= s.x + 7; x++) if (x >= 0 && y >= 0 && x < w.w && y < w.h) { const i = sim.idx(x, y); if (w.crop[i] > 1 && w.crop[i] < 90) { w.crop[i] = Math.min(95, w.crop[i] + 4 + Math.round(g * 9)); n++; } if (w.fire[i]) w.fire[i] = 0; } if (n) say = 'lluvia'; break; }
      case 'encanto': { const b = buildingsOf(sim, s).filter((q) => q.lvl && q.hp < maxHp(q)).sort((x, y) => x.hp / maxHp(x) - y.hp / maxHp(y) || x.id - y.id)[0]; if (b) b.hp = Math.min(maxHp(b), b.hp + maxHp(b) * 0.3 * (0.5 + g)); if (g > 0.6 && s.stock[R.STONE] > 30 && !sim.st.off.includes('criaturas') && rng.chance(0.03) && !sim.st.creatures.some((c) => c.set === s.id)) { take(s, R.STONE, 20); spawnCreature(sim, M.golem, s.x, s.y + 1, { set: s.id, quiet: true }); sim.log('magia', `${fullName(p)} da vida a un gólem de piedra que cuida ${s.name}.`, 2, { who: [p.id], set: s.id, k: [k.id] }); } const q = adults.find((o) => (o.job === 'soldado' || o.job === 'guardia') && o.weapon === 1); if (q) q.weapon = 2; say = 'encanto'; break; }
      case 'sombra': shadow(sim, p, s, k, adults, ban); break;
    }
    if (say) { p.fame += 0.4; p.xp.hechicero = (p.xp.hechicero ?? 0) + 10; }
    // Un conjuro mal medido. Con licencia, las torres se vigilan y pasa la mitad de las veces.
    if (rng.chance(0.004 * (lic ? 0.5 : 1) * (1.4 - g))) { const b = tower ?? sim.buildings.get(p.home); if (b) { sim.fx.push({ k: 'explosion', x: b.x, y: b.y, r: 2 }); ignite(sim, sim.idx(b.x, b.y)); burnBuilding(sim, b.id, 45, 'un conjuro fallido'); hurt(sim, p, 30, 'un conjuro fallido'); sim.log('magia', `Un conjuro de ${fullName(p)} sale mal y estalla en ${s.name}.`, 2, { who: [p.id], set: s.id, k: [k.id] }); for (const q of adults) if (rng.chance(0.3)) q.happy = Math.max(0, q.happy - 4); } }
  }
}
/** La magia de sombra: envejece y enferma a un vecino. Cuanta más gente mira, antes se descubre. */
function shadow(sim: Sim, p: Person, s: Settlement, k: Kingdom, adults: Person[], ban: boolean): void {
  const { rng } = sim, foes = p.rel.filter((r) => r.v < -20).map((r) => sim.person(r.id)).filter((q): q is Person => !!q && !q.dead && q.set === s.id), v = foes.length ? rng.pick(foes) : rng.pick(adults); if (!v || v === p || v.dead) return;
  hurt(sim, v, 20 + p.gift * 0.3, 'una maldición', p.id); sim.fx.push({ k: 'golpe', x: v.x, y: v.y }); p.hp = maxLife(p); p.gift = Math.min(100, p.gift + 1); if (!v.dead) sim.bio(v, 'Cayó enfermo sin que nadie supiera por qué: se habla de brujería.'.replace('enfermo', v.sex ? 'enfermo' : 'enferma'));
  if (!rng.chance((ban ? 0.2 : 0.08) + (v.dead ? 0.15 : 0))) return;
  sim.log('magia', `Descubren a ${fullName(p)} practicando magia de sombra en ${s.name}: ${v.dead ? 'mató' : 'maldijo'} a ${fullName(v)}.`, 3, { who: [p.id, v.id], set: s.id, k: [k.id] }); p.fame += 20; p.loyal = 0; p.happy = 20;
  // Huye a las tierras salvajes: deja su pueblo y queda como hechicero errante.
  sim.bio(p, `Huyó de ${s.name}, donde pedían su cabeza.`); p.party = -1; p.set = 0; p.home = 0; p.job = 'ninguno'; p.task = null; p.path = null; p.master = 0;
}
export const loreOf = (p: Person): number => p.gift + p.skills[S.LORE] * 0.4;
