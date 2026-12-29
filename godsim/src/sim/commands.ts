import { taleOrder } from '../tales/index';
import { after, before } from '../faith/deeds';
import { rename } from '../faith/creeds';
import { setFav } from '../news/favs';
import { loreCommand, type LoreCommand } from '../lore/orders';
import { fortCommand, type FortCommand } from '../siege/fortify';
import { econCommand, type EconCommand } from '../econ/orders';
import { mindCommand, type MindCommand } from '../mind/orders';
import { breakOrnaments } from '../culture/ornaments';
import { CONCEPT } from '../juris/concepts';
import { centralise, forget, learn, note as mindNote } from '../juris/mind';
import { drop as dropWork, recover, workById } from '../juris/works';
import { pressOrder, type PressCommand } from '../news/orders';
import { workCommand, type WorkCommand } from '../divine/works';
import { houseCommand, type HouseCommand } from '../society/orders';
import { entrench } from '../law/ranks';
import { CAUSES, calm, ignite, type Cause } from '../politics/revolt';
import { recode } from '../law/codes';
import { setPrinciple } from '../law/principles';
import { SEAT_NAMES, setSeat } from '../law/seats';
import type { Branch, Seat } from '../law/types';
import { setUsage, usable } from '../law/usage';
import { M, MYTHS } from '../myth/bestiary';
import { mythName, near, spawnCreature, wound } from '../myth/creatures';
import { formParty } from '../myth/parties';
import { awaken, mageName } from '../magic/spells';
import { castPower, type PowerId } from '../divine/powers';
import { roams, spawnAnimal } from '../ai/animals';
import { createPerson, fullName, infect, startEpidemic } from '../entities/life';
import { familyName } from '../entities/names';
import { SPECIES } from '../entities/species';
import { armsCommand, type ArmsCommand } from '../military/orders';
import { orderArmy } from '../politics/war';
import { destroyBuilding } from '../economy/buildings';
import { ASSIGNABLE, assignJobs } from '../economy/labor';
import { LAW } from '../law/catalog';
import { refreshInstitutions } from '../law/institutions';
import { possible, amend, enact, repeal, suspend } from '../law/legal';
import { propose } from '../law/reform';
import type { BillOp, FactionKind } from '../law/types';
import { setGov } from '../politics/kingdom';
import { foundGuild } from '../orgs/guilds';
import { bid, post } from '../orgs/contracts';
import { danger, reveal } from '../myth/lairs';
import { SHIPS, orderLock, pier } from '../sea/ships';
import { enlarge, growLock } from '../sea/demand';
import { goHome, lurk, sortie } from '../sea/fleets';
import type { Government, Job, ShipKind } from './state';
import { makePeace } from '../politics/diplomacy';
import { wear } from '../world/ecology';
import { Rng } from '../core/rng';
import { RDEF, type RegionKind } from '../regions/data';
import { carve, regionLock } from '../regions/place';
import { climatic, B, BIOMES, SEA_LEVEL, isWater, walkable } from '../world/biomes';
import { classify, inMap, settleTile } from '../world/world';
import type { Sim } from './sim';
import { carry, era, norm, preach, relocate, townDeed, treaty, wed, type RealmCommand } from '../divine/realm';
import { appoint, command, edit, fuero, ordinance, type EditCommand } from './edit';
import { playerCommand } from '../player/control';
import type { PlayerCommand } from '../player/types';

/**
 * Toda intervención del jugador es una orden serializable. La interfaz no toca el estado:
 * encola órdenes y la simulación las aplica al comienzo del siguiente día.
 */
export type Command =
  /** Qué cuenta el narrador (tales/). No cambia nada del mundo. */ | { k: 'relato'; op: import('../tales/index').TaleOp; id: number }
  /** Seguir de cerca a alguien. No cambia nada del mundo. */ | { k: 'favorito'; f: import('./state').FavKind; id: number; on: boolean }
  /** El nombre con que se conoce a quien juega. */ | { k: 'dios'; v: string }
  | { k: 'region'; x: number; y: number; kind: RegionKind }
  | { k: 'terreno'; x: number; y: number; r: number; op: 'subir' | 'bajar' | 'bioma' | 'bosque' | 'fertil' | 'talar' | 'calor' | 'frio' | 'mena' | 'borrar'; b?: number }
  | { k: 'gente'; x: number; y: number; sp: number; n: number }
  | { k: 'criatura'; x: number; y: number; sp: number }
  | { k: 'bestia'; id: number; op: 'curar' | 'calmar' | 'azuzar' | 'abatir' }
  /** Despierta el don arcano de alguien. */ | { k: 'arcano'; id: number }
  /** Un pueblo reúne una partida de aventureros. */ | { k: 'partida'; s: number }
  | { k: 'animal'; x: number; y: number; sp: number; n: number }
  | { k: 'poder'; p: PowerId; x: number; y: number; r: number; id?: number }
  /** Cupo de un oficio en un pueblo: n < 0 lo devuelve al criterio de sus autoridades. */
  | { k: 'oficio'; s: number; job: Job; n: number }
  | { k: 'ejercito'; id: number; op: 'retirar' | 'objetivo'; set?: number }
  /** Cambia una ley del reino `r`: como proyecto que se vota o, con `now`, por imposición. */
  | { k: 'ley'; r: number; op: BillOp; law: string; p?: number; ex?: FactionKind[]; now: boolean }
  | { k: 'regimen'; r: number; gov: Government }
  /** Quién dicta una rama del derecho; rehacer su código; imponer o sacar un principio; dar o borrar una costumbre. */
  | { k: 'competencia'; r: number; b: Branch; seat: Seat } | { k: 'codigo'; r: number; b: Branch } | { k: 'principio'; r: number; id: string; on: boolean } | { k: 'concepto'; r: number; id: string; v: number } | { k: 'obra'; id: number; op: 'perder' | 'hallar'; s: number } | { k: 'fueros'; r: number } | { k: 'costumbre'; s: number; id: string; v: number }
  /** Guardar una ley en la constitución o sacarla; aplacar una revuelta; encenderla por un motivo. */ | { k: 'rango'; r: number; id: string; on: boolean } | { k: 'calmar'; s: number; id: string } | { k: 'agitar'; s: number; cause: string } /** Reforzar la defensa de una ciudad, o de todas las de un reino. */ | { k: 'defensa'; s: number; r: number; on: boolean } /** Fundar un gremio; publicar un encargo contra una guarida o una criatura. */ | { k: 'gremio'; s: number } | { k: 'encargo'; s: number; aim: number } /** Encargar un barco al astillero; mandar o llamar una flota. */ | { k: 'barco'; s: number; kind: ShipKind } /** Ampliar el puerto con los materiales de la ciudad. */ | { k: 'puerto'; s: number } | { k: 'flota'; s: number; op: 'bloqueo' | 'emboscada' | 'monstruo' | 'volver'; aim: number }
  | { k: 'guerra'; a: number; b: number } | { k: 'paz'; a: number; b: number }
  /** Organización militar, mandos, campaña y batalla (military/orders.ts). */ | ArmsCommand
  /** Casas, jefaturas y reclamos al trono (society/orders.ts). */ | HouseCommand
  /** Recuerdos y metas de una persona (mind/orders.ts). */ | MindCommand
  /** Deuda pública y recargos de arancel (econ/orders.ts). */ | EconCommand
  /** Enseñanza, secretos y libros de oficio (lore/orders.ts). */ | LoreCommand
  | FortCommand | PressCommand | EditCommand | RealmCommand | WorkCommand | PlayerCommand;

export function disc(sim: Sim, x: number, y: number, r: number, fn: (i: number, d: number, x: number, y: number) => void): void {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d = Math.sqrt(dx * dx + dy * dy); if (d <= r + 0.4 && inMap(sim.w, x + dx, y + dy)) fn(sim.idx(x + dx, y + dy), d, x + dx, y + dy); }
}

/** Tras alterar el suelo: quita campos, caminos y edificios que ya no tienen dónde estar. */
export function reconcile(sim: Sim, i: number): void {
  const w = sim.w;
  if (isWater(w.biome[i]) || !walkable(w.biome[i])) {
    w.crop[i] = 0; w.trees[i] = 0; w.grass[i] = 0; w.fire[i] = 0; w.ore[i] = 0; if (w.biome[i] !== B.RIVER) w.road[i] = 0;
    w.berry[i] = 0; const b = w.bld[i] ? sim.buildings.get(w.bld[i]) : undefined; if (b) destroyBuilding(sim, b);
  }
  sim.touch(i);
}

/** Aplica una orden. Lo que la gente puede ver queda como acto divino (faith/deeds.ts). */
export function runCommand(sim: Sim, c: Command): void { const d = before(sim, c); apply(sim, c); if (d) after(sim, d); }
function apply(sim: Sim, c: Command): void {
  const { w, rng } = sim;
  switch (c.k) {
    case 'region': { if (regionLock(sim, c.kind, c.x, c.y)) break; const g = carve(sim, RDEF[c.kind], c.x, c.y, RDEF[c.kind].r[0] + 1, new Rng((sim.rng.int(1 << 30)) >>> 0)); sim.st.regions.push(g); sim.invalidateRegions(); for (const i of g.t) sim.touch(i); sim.log('criatura', `Aparece una región única: ${g.name}. ${g.legend}`, 4, { x: g.x, y: g.y }); break; }
    case 'terreno':
      disc(sim, c.x, c.y, c.r, (i, d) => {
        if (c.op === 'subir' || c.op === 'bajar') {
          const step = Math.round(9 * (1 - d / (c.r + 1.5)) + 2); w.elev[i] = Math.max(20, Math.min(252, w.elev[i] + (c.op === 'subir' ? step : -step)));
          const fresh = w.biome[i] === B.LAKE || w.biome[i] === B.RIVER; if (fresh && c.op === 'bajar') { if (w.elev[i] >= SEA_LEVEL - 14) return; }
          const nb = classify(w, i); if (nb !== w.biome[i] && !(fresh && w.elev[i] < SEA_LEVEL + 12)) sim.setBiome(i, nb);
        } else if (c.op === 'bioma' && c.b !== undefined) {
          const b = c.b; w.elev[i] = b === B.DEEP ? 60 : b === B.SEA || b === B.REEF ? 92 : b === B.PEAK || b === B.VOLCANO ? 235 : b === B.MOUNTAIN ? 205 : b === B.HILLS ? 178 : isWater(b) ? SEA_LEVEL + 3 : Math.max(SEA_LEVEL + 6, Math.min(160, w.elev[i]));
          const T: Record<number, [number, number]> = { [B.DESERT]: [28, 25], [B.SAVANNA]: [25, 110], [B.JUNGLE]: [26, 190], [B.TUNDRA]: [-4, 80], [B.TAIGA]: [0, 160], [B.SNOW]: [-14, 100], [B.SWAMP]: [18, 235], [B.PLAINS]: [14, 105], [B.FOREST]: [13, 165], [B.STEPPE]: [11, 66], [B.COLD]: [0, 30], [B.REEF]: [26, 180], [B.OASIS]: [28, 200] };
          if (T[b]) [w.temp[i], w.moist[i]] = T[b];
          sim.setBiome(i, b); settleTile(w, i); if (BIOMES[b].grass) w.grass[i] = BIOMES[b].grass * 0.7; w.trees[i] = BIOMES[b].trees >= 100 && rng.chance(0.75) ? BIOMES[b].trees * rng.float(0.6, 1) : 0;
        } else if (c.op === 'bosque') { if (BIOMES[w.biome[i]].trees > 30 && !w.crop[i] && !w.bld[i] && !w.road[i]) w.trees[i] = Math.max(w.trees[i], BIOMES[w.biome[i]].trees * rng.float(0.6, 1)); }
        else if (c.op === 'talar') { if (w.trees[i] > 60) wear(sim, i, 60); w.trees[i] = 0; }
        else if (c.op === 'calor' || c.op === 'frio') { w.temp[i] = Math.max(-40, Math.min(50, w.temp[i] + (c.op === 'calor' ? 3 : -3))); if (climatic(w.biome[i])) { const nb = classify(w, i); if (nb !== w.biome[i] && !isWater(nb)) sim.setBiome(i, nb); } }
        else if (c.op === 'mena') { if (isWater(w.biome[i]) || w.bld[i] || !rng.chance(c.r ? 0.45 : 1)) return; w.ore[i] = c.b ?? 0; w.oreN[i] = c.b ? 90 + rng.int(120) : 0; w.crop[i] = 0; w.trees[i] = 0; const s = sim.sett(w.owner[i]); if (s && c.b && !s.ores.includes(i)) s.ores.push(i); }
        else if (c.op === 'borrar') { w.crop[i] = 0; w.road[i] = 0; const b = w.bld[i] ? sim.buildings.get(w.bld[i]) : undefined; if (b) destroyBuilding(sim, b); breakOrnaments(sim, i % w.w, (i / w.w) | 0, 0); }
        else if (c.op === 'fertil') { w.fert[i] = Math.min(100, w.fert[i] + 12); w.grass[i] = Math.max(w.grass[i], BIOMES[w.biome[i]].grass * 0.8); w.rad[i] = w.rad[i] > 60 ? w.rad[i] - 60 : 0; w.corr[i] = w.corr[i] > 60 ? w.corr[i] - 60 : 0; }
        reconcile(sim, i);
      });
      sim.invalidateRegions(); break;
    case 'gente': {
      // Un grupo fundador creíble: parejas de distintas familias y algunos niños.
      const d = SPECIES[c.sp], spots: [number, number][] = []; disc(sim, c.x, c.y, 3, (i, _d, x, y) => { if (walkable(w.biome[i])) spots.push([x, y]); }); if (!spots.length) return;
      const fams = Array.from({ length: 6 }, () => familyName(rng, c.sp));
      for (let n = 0; n < c.n; n++) {
        const [x, y] = rng.pick(spots), sex = (n % 2) as 0 | 1;
        const p = createPerson(sim, { sp: c.sp, x, y, sex, fam: rng.pick(fams), ageYears: d.adult + rng.next() * (d.fertEnd - d.adult) * 0.4 }); sim.bio(p, 'Llegó al mundo por voluntad divina, sin padres ni pasado.');
      }
      sim.log('milagro', `Un grupo de ${d.plural.toLowerCase()} aparece en la tierra, sin memoria de dónde viene.`, 4, { x: c.x, y: c.y }); sim.fx.push({ k: 'milagro', x: c.x, y: c.y, r: 4 }); break;
    }
    case 'criatura': { const d = MYTHS[c.sp]; if (!d || !inMap(w, c.x, c.y)) break; const n = d.pack[1] > 2 ? d.pack[0] : 1; for (let i = 0; i < n; i++) { const x = c.x + (i % 3) - (n > 1 ? 1 : 0), y = c.y + ((i / 3) | 0); if (inMap(w, x, y) && (d.fly || walkable(w.biome[sim.idx(x, y)]))) spawnCreature(sim, c.sp, x, y, { quiet: i > 0, set: c.sp === M.golem ? near(sim, x, y, 12)?.id ?? 0 : 0 }); } break; }
    case 'dios': rename(sim, c.v); break;
    case 'relato': taleOrder(sim, c.op, c.id); break;
    case 'favorito': setFav(sim, c.f, c.id, c.on); break;
    case 'bestia': { const b = sim.st.creatures.find((q) => q.id === c.id); if (!b) break; const d = MYTHS[b.sp]; if (c.op === 'curar') { b.hp = d.hp; sim.fx.push({ k: 'cura', x: b.x, y: b.y }); } else if (c.op === 'abatir') { sim.fx.push({ k: 'rayo', x: b.x, y: b.y }); wound(sim, b, 1e9); sim.log('criatura', `Un rayo sin nubes fulmina a ${mythName(b)}.`, 2, { x: b.x, y: b.y }); } else if (c.op === 'calmar') { b.goal = 'huida'; b.aim = 0; b.until = sim.tick + 120; } else if (!d.good) { const t = near(sim, b.x, b.y, 200); if (t) { b.goal = 'ataque'; b.aim = t.id; b.until = sim.tick + 160; sim.log('criatura', `${mythName(b).replace(/^./, (q) => q.toUpperCase())}, fuera de sí, va hacia ${t.name}.`, 2, { x: b.x, y: b.y, set: t.id }); } } break; }
    case 'arcano': { const p = sim.person(c.id); if (p && !p.dead) { if (sim.adult(p) && !p.magic) awaken(sim, p); else { p.gift = Math.min(100, Math.max(50, p.gift + 20)); if (!p.traits.includes('don arcano')) p.traits.push('don arcano'); } sim.fx.push({ k: 'milagro', x: p.x, y: p.y, r: 2 }); sim.log('magia', `Una luz se posa sobre ${fullName(p)}: ${p.magic ? `ahora es ${mageName(p).toLowerCase()}` : 'crecerá con un don arcano'}.`, 2, { who: [p.id], set: p.set }); } break; }
    case 'partida': { const s = sim.sett(c.s); if (s) formParty(sim, s); break; }
    case 'animal': for (let n = 0; n < c.n; n++) { const x = c.x + rng.range(-2, 2), y = c.y + rng.range(-2, 2); if (inMap(w, x, y) && roams(c.sp, w.biome[sim.idx(x, y)])) spawnAnimal(sim, c.sp, x, y); } break;
    case 'poder': castPower(sim, c.p, c.x, c.y, c.r, c.id); break;
    case 'oficio': {
      const s = sim.sett(c.s); if (!s || !ASSIGNABLE.includes(c.job)) return; if (c.n < 0) delete s.quota[c.job]; else s.quota[c.job] = Math.min(s.adults, Math.round(c.n));
      assignJobs(sim, s, sim.mem(s.id).filter((p) => !p.dead && sim.adult(p))); break;
    }
    case 'deuda': case 'recargo': econCommand(sim, c); break; case 'casa': houseCommand(sim, c); break; case 'mente': mindCommand(sim, c); break;
    case 'tropa': armsCommand(sim, c); break; case 'prensa': case 'aviso': pressOrder(sim, c); break;
    case 'ejercito': { const a = sim.st.armies.find((q) => q.id === c.id); if (a) orderArmy(sim, a, c.op, c.set); break; }
    case 'ley': {
      const k = sim.king(c.r), d = LAW[c.law]; if (!k || k.dead || !d) break; const o = { p: c.p, ex: c.ex, by: k.ruler, auth: 'voluntad divina', why: 'una voluntad que nadie discute' };
      if (!c.now) { propose(sim, k, { law: c.law, op: c.op, p: c.p, ex: c.ex, by: k.ruler, fac: 'gobernantes', why: 'una inspiración que nadie sabe explicar' }); break; }
      if (c.op === 'sancion') { if (possible(sim, k, d)) enact(sim, k, c.law, o); } else if (c.op === 'derogacion') repeal(sim, k, c.law, 'por voluntad divina'); else if (c.op === 'reforma') amend(sim, k, c.law, o); else suspend(sim, k, c.law, c.op === 'suspension', o);
      refreshInstitutions(sim, k); break;
    }
    case 'regimen': { const k = sim.king(c.r); if (k && !k.dead && k.gov !== c.gov) { setGov(sim, k, c.gov, 'así lo quiso una voluntad superior'); refreshInstitutions(sim, k); } break; }
    case 'competencia': { const k = sim.king(c.r); if (k && !k.dead && c.seat in SEAT_NAMES) setSeat(sim, k, c.b, c.seat, 'divina'); break; }
    case 'codigo': { const k = sim.king(c.r); if (k && !k.dead) recode(sim, k, c.b, true); break; }
    case 'principio': { const k = sim.king(c.r); if (k && !k.dead) setPrinciple(sim, k, c.id, c.on, 'divina'); break; }
    case 'concepto': { const k = sim.king(c.r); if (!k || k.dead || !CONCEPT[c.id]) break; const v = Math.max(0, Math.min(100, Number(c.v) || 0)); if (!v) { forget(sim, k, c.id, 'una voluntad superior lo borró'); break; } const had = k.legal.mind.con.find((q) => q.id === c.id); if (had) had.v = v; else { learn(sim, k, c.id, v, 'divina'); mindNote(sim, k, 'concepto', `Los juristas de ${k.name} despiertan sabiendo qué es «${CONCEPT[c.id].name}».`, 1); } break; }
    case 'saber': loreCommand(sim, c); break;
    case 'obra': { const w = workById(sim, c.id), s = sim.sett(c.s); if (!w) break; if (c.op === 'perder') { for (const id of [...w.at]) dropWork(sim, w, id, 'nadie sabe cómo desapareció'); } else if (w.lost && s && !s.dead) { const k = sim.king(s.kingdom); if (k) recover(sim, w, k, s, `Aparece en ${s.name} una copia de «${w.t}», de ${w.name}`); } break; }
    case 'fueros': { const k = sim.king(c.r); if (k && !k.dead) centralise(sim, k); break; }
    case 'costumbre': { const s = sim.sett(c.s); if (s && !s.dead && usable().includes(c.id)) setUsage(sim, s, c.id, Math.max(0, Math.min(100, c.v || 0))); break; }
    case 'gremio': { const s = sim.sett(c.s); if (s) foundGuild(sim, s); break; }
    case 'encargo': { const s = sim.sett(c.s), l = sim.st.lairs.find((q) => q.id === c.aim), b = sim.st.creatures.find((q) => q.id === c.aim && q.hp > 0); if (!s) break; if (l) { reveal(sim, l, s.kingdom); const d = danger(sim, l); post(sim, s, { kind: 'guarida', aim: l.id, x: l.x, y: l.y, why: 'Así lo pide quien todo lo ve.' }, bid(s, 2 + d * 1.8), d); } else if (b) { const d = MYTHS[b.sp].rank; post(sim, s, { kind: 'bestia', aim: b.id, x: b.x, y: b.y, why: 'Así lo pide quien todo lo ve.' }, bid(s, 1.5 + d * 1.7), d); } break; }
    case 'puerto': { const s = sim.sett(c.s), k = s && sim.king(s.kingdom); if (s && k && !growLock(sim, s, k)) enlarge(sim, s, k); break; }
    case 'barco': { const s = sim.sett(c.s); if (s && c.kind in SHIPS && !orderLock(sim, s, c.kind)) s.sea.want = s.sea.want === c.kind ? '' : c.kind; break; }
    case 'flota': { const s = sim.sett(c.s); if (!s) break; if (c.op === 'volver') { const f = sim.st.fleets.find((q) => q.id === c.aim && q.from === s.id); if (f) goHome(sim, f); break; } if (c.op === 'monstruo') { const b = sim.st.creatures.find((q) => q.id === c.aim && q.hp > 0); if (b) sortie(sim, s, 'monstruo', b.id, b.x, b.y); break; } const t = sim.sett(c.aim), p = t && sim.atWar(t.kingdom, s.kingdom) && pier(sim, t); if (t && p) { const q = c.op === 'emboscada' ? lurk(sim, s, t) : p; if (q) sortie(sim, s, c.op === 'emboscada' ? 'emboscada' : 'bloqueo', t.id, q.x, q.y); } break; }
    case 'defensa': for (const s of c.r ? sim.livingSetts(c.r) : [sim.sett(c.s)]) if (s && !s.dead) s.fort = c.on; break;
    case 'rango': { const k = sim.king(c.r); if (k && !k.dead) entrench(sim, k, c.id, c.on, 'Por una voluntad que nadie discute,'); break; }
    case 'calmar': { const s = sim.sett(c.s); if (s && !s.dead) calm(sim, s, c.id); break; }
    case 'agitar': { const s = sim.sett(c.s), k = s && sim.king(s.kingdom); if (s && !s.dead && k && c.cause in CAUSES) { s.unrest = Math.max(s.unrest, 62); for (const p of sim.mem(s.id)) p.loyal = Math.max(0, p.loyal - 22); ignite(sim, s, k, c.cause as Cause); } break; }
    case 'editar': edit(sim, c); break; case 'cargo': appoint(sim, c); break; case 'mando': command(sim, c); break; case 'ordenanza': ordinance(sim, c); break; case 'fuero': fuero(sim, c); break;
    case 'trato': treaty(sim, c.op, c.a, c.b); break; case 'villa': townDeed(sim, c.op, c.s, c.r); break; case 'mover': carry(sim, c.ids, c.beasts, c.x, c.y); break; case 'mudar': relocate(sim, c.id, c.s); break;
    case 'casar': wed(sim, c.a, c.b); break; case 'predicar': preach(sim, c.rel, c.s); break; case 'norma': norm(sim, c.id, c.on); break; case 'era': era(sim, c.v); break;
    case 'muro': fortCommand(sim, c); break;
    case 'alzar': case 'reformar': case 'lindes': case 'colonia': case 'transmitir': case 'surtir': case 'gentes': case 'copiar': case 'adornar': workCommand(sim, c); break;
    case 'guerra': treaty(sim, 'guerra', c.a, c.b); break;
    case 'jugar': case 'andar': case 'tocar': case 'actuar': case 'votar': case 'piloto': playerCommand(sim, c); break;
    case 'paz': for (const q of sim.st.wars) if (!q.end && ((q.a.includes(c.a) && q.d.includes(c.b)) || (q.a.includes(c.b) && q.d.includes(c.a)))) makePeace(sim, q); break;
  }
}
export { infect, startEpidemic };
