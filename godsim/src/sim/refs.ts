import { hasIn } from '../law/legal';
import type { Person } from './state';
import type { Sim } from './sim';

/** Un lugar del mundo que todavía nombra a alguien que ya no está. */
export interface Loose { where: string; holder: string; id: number }
/**
 * Todo lo que guarda el id de una persona viva, en un solo lugar. Con `fix`, quien murió deja su puesto libre y cada sistema elige reemplazo como siempre;
 * sin `fix` sólo se informa, para las pruebas y la auditoría. Lo que es memoria (biografías, crónica, parentescos, quién gobernó, quién firmó una ley, causas cerradas) puede nombrar muertos y no entra.
 * Si un sistema nuevo guarda a alguien, se agrega acá.
 */
export function sweep(sim: Sim, fix: boolean): Loose[] {
  const st = sim.st, out: Loose[] = [], gone = (id: number | undefined): boolean => { if (!id || id < 0) return false; const p = sim.people.get(id); return !p || p.dead > 0; };
  const one = <T, K extends keyof T>(o: T, key: K, where: string, holder: string, to: T[K] = 0 as T[K]): void => { const id = o[key] as number | undefined; if (!gone(id)) return; out.push({ where, holder, id: id! }); if (fix) o[key] = to; };
  const many = <T, K extends keyof T>(o: T, key: K, where: string, holder: string): void => { const l = o[key] as number[] | undefined; if (!l || !l.some(gone)) return; for (const id of l) if (gone(id)) out.push({ where, holder, id }); if (fix) (o[key] as number[]) = l.filter((id) => !gone(id)); };
  for (const p of st.people) {
    if (p.dead) continue; const h = p.name;
    if (p.master > 0 && gone(p.master)) { out.push({ where: 'dueño', holder: h, id: p.master }); if (fix) orphan(sim, p); }
    one(p, 'tutor', 'tutor', h); one(p, 'guide', 'maestro de oficio', h, undefined); one(p, 'boss', 'superior', h); one(p, 'spouse', 'cónyuge', h); many(p, 'wives', 'esposas', h); if (p.fight && gone(p.fight.foe)) { out.push({ where: 'pelea', holder: h, id: p.fight.foe }); if (fix) p.fight = undefined; }
    if (p.jur) one(p.jur, 'master', 'maestro de derecho', h);
    if (p.set && !sim.sett(p.set)) { out.push({ where: 'ciudad desaparecida', holder: h, id: p.set }); if (fix) resettle(sim, p); }
  }
  for (const s of st.settlements) {
    if (s.dead) continue; const c = s.city, h = s.name; one(s, 'mayor', 'alcalde', h); many(s, 'judges', 'jueces', h); many(c, 'council', 'concejo', h); one(c, 'clerk', 'tesorero', h); one(c, 'chief', 'alguacil', h);
    for (const q of s.parcels) if (q.o > 0) one(q, 'o', 'dueño de tierra', h);
    if (s.riot) { many(s.riot, 'in', 'revuelta', h); one(s.riot, 'lead', 'cabecilla', h); one(s.riot, 'who', 'señalado', h); }
  }
  for (const b of st.buildings) if (b.own) one(b, 'own', 'dueño de casa', String(b.id));
  for (const k of st.kingdoms) {
    if (k.dead) continue; const h = k.name, l = k.legal; if (gone(k.ruler)) out.push({ where: 'gobernante', holder: h, id: k.ruler }); /* La sucesión la resuelve politics/kingdom.ts en el acto. */
    one(l, 'heir', 'sucesor', h); for (const q of l.inst) { many(q, 'members', 'institución', h); one(q, 'head', 'cabeza de institución', h); } for (const f of l.fac) one(f, 'leader', 'cabeza de bando', h);
    if (k.claims.some((q) => gone(q.p))) { for (const q of k.claims) if (gone(q.p)) out.push({ where: 'pretendiente', holder: h, id: q.p }); if (fix) k.claims = k.claims.filter((q) => !gone(q.p)); }
  }
  for (const u of st.units) { if (u.dead) continue; const h = u.name; many(u, 'men', 'unidad', h); many(u, 'subs', 'unidad mixta', h); many(u, 'staff', 'plana mayor', h); if (u.army) continue; /* En campaña el relevo se resuelve ese día y se cuenta. */ one(u, 'aide', 'segundo', h); one(u, 'sign', 'portaestandarte', h); const d = u.lead ? sim.anyone(u.lead)?.dead ?? 1 : 0; if (d && sim.tick - d > 10) one(u, 'lead', 'mando', h); /* El relevo es mensual y nombra a quien murió. */ }
  for (const a of st.armies) many(a, 'men', 'hueste', String(a.id));
  for (const o of st.orgs) { if (o.dead) continue; many(o, 'men', `organización (${o.kind})`, o.name); one(o, 'head', `cabeza (${o.kind})`, o.name); }
  for (const b of st.bands) if (!b.dead) { many(b, 'men', 'compañía', b.name); one(b, 'lead', 'mando de compañía', b.name); }
  for (const h of st.houses) if (!h.dead) one(h, 'head', 'cabeza de casa', h.name);
  for (const m of st.machines) many(m, 'crew', 'máquina', String(m.id)); for (const s of st.ships) many(s, 'men', 'a bordo', s.name); for (const e of st.expeditions) many(e, 'men', 'expedición', String(e.id));
  return out;
}
/** El dueño murió y nadie lo reclamó en la herencia: lo que sigue depende de la ley del lugar donde vive. */
export function orphan(sim: Sim, p: Person): void {
  const s = sim.sett(p.set); if (s && hasIn(sim, s, 'esclav_hered') && !hasIn(sim, s, 'manumision')) { p.master = -1; sim.bio(p, 'Quien era su dueño murió sin herederos: quedó en manos del Estado.'); return; }
  p.master = 0; p.civ = 3; p.loyal = Math.min(100, p.loyal + 15); sim.bio(p, 'Quien era su dueño murió sin herederos y nadie heredaba personas por ley: quedó libre.');
}
/** Su ciudad ya no existe: vuelve a la más cercana de su reino o queda sin pueblo. */
function resettle(sim: Sim, p: Person): void {
  const old = sim.setts.get(p.set), far = (s: { x: number; y: number }) => Math.max(Math.abs(s.x - p.x), Math.abs(s.y - p.y)), to = old && sim.livingSetts(old.kingdom).sort((a, b) => far(a) - far(b) || a.id - b.id)[0];
  p.home = 0; p.office = ''; p.set = to?.id ?? 0; if (to) { sim.bio(p, `${old!.name} ya no existe: tiene ahora su lugar en ${to.name}.`); if (!p.army && !p.exp && p.party <= 0) { p.job = 'ninguno'; p.path = null; p.task = { k: 'migrar', x: to.x, y: to.y, ph: 0, t: 0, id: to.id, a: 0, b: 0 }; } }
}
