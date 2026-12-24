import { sta } from '../combat/duel';
import { AURAS, mobility, maxLife, out, woundText } from '../entities/body';
import { ARMS } from '../entities/gear';
import { fighting, foeCard } from '../player/fight';
import type { Pick, Renderer } from '../render/renderer';
import type { Sim } from '../sim/sim';
import type { Person } from '../sim/state';
import { actionsFor, ACTION, lockOf, shelf, type Shelf } from '../player/actions';
import { canSpeak, choices, explain } from '../player/ballots';
import { playLock } from '../player/control';
import { audience, STILL } from '../player/still';
import { wait } from '../player/me';
import type { Action, Args, Hit, Opt, PlayerCommand } from '../player/types';
import { rankName } from '../politics/command';
import { fullName } from '../entities/life';
import { $, esc } from './html';
import { ico, iconUrl, portrait } from './icons';
import { doing } from './inspector';

export interface PlayHost { sim(): Sim; view(): Renderer; toast(s: string): void; dialog(html: string): void; closeDialog(): void; dialogOpen(): boolean; look(p: Pick): void; follow(id: number): void; changed(): void }
const SHELF: [Shelf, string][] = [['pelea', 'Pelea'], ['oficio', 'Oficio'], ['mando', 'Mando'], ['vida', 'Vida']];

/** Panel de quien juega con una persona: estado, acciones, apuntado, votos y teclado. Sólo lee el mundo y manda órdenes. */
export class Play {
  private tab: Shelf = 'oficio'; private html = ''; /** Acción que espera un lugar o un blanco. */ private aim: { a: Action; v: string } | null = null; private pick: Action | null = null; private looking = false;
  private heard = 0; private asked = new Set<number>(); private steerKey = ''; private god = false; private gone = 0; private note = { s: '', ok: true };
  /** ¿Peleaba en el último dibujo? Al empezar una pelea se abre su solapa sola. */ private war = false;
  constructor(private h: PlayHost) {}
  /** Con una pelea encima el tiempo corre más lento, para poder decidir golpe a golpe. */
  get tense(): boolean { return this.on && fighting(this.h.sim(), this.me!); }
  get id(): number { return this.h.sim().st.player?.id ?? 0; }
  get me(): Person | undefined { return this.id ? this.h.sim().person(this.id) : undefined; }
  /** ¿Está al mando ahora? En piloto automático o con los poderes a la vista, el mapa responde como siempre. */
  get on(): boolean { return !!this.me && !this.h.sim().st.player!.auto && !this.god; }
  get aiming(): boolean { return this.on && (!!this.aim || this.looking); }

  /** Al cambiar de partida. */
  reset(): void { const a = this.h.sim().st.player; this.aim = this.pick = null; this.looking = this.god = false; this.html = this.steerKey = ''; this.gone = 0; this.heard = a?.n ?? 0; this.asked = new Set(a?.ballots.map((b) => b.id)); this.note = a?.log.at(-1) ?? { s: '', ok: true }; this.draw(true); }
  take(id: number): void {
    const { sim } = { sim: this.h.sim() }, why = playLock(sim, sim.person(id)); if (why) { this.h.toast(why); return; } this.god = false; this.gone = 0; this.cancel(); this.send({ k: 'jugar', id }); const l = actionsFor(sim, sim.person(id)!); this.tab = SHELF.find(([s]) => l.some((a) => shelf(a) === s))?.[0] ?? 'vida'; this.h.follow(id); this.h.closeDialog(); this.draw(true);
  }
  leave(): void { this.cancel(); this.steer(0, 0); this.send({ k: 'jugar', id: 0 }); this.god = false; this.h.closeDialog(); this.h.changed(); this.draw(true); }
  private send(c: PlayerCommand): void { const s = this.h.sim(); s.send(c); s.flush(); this.pump(); this.draw(true); }
  /** Lee los avisos nuevos del personaje. */
  private pump(): void { const a = this.h.sim().st.player; if (!a) { this.heard = 0; return; } if (a.n < this.heard) this.heard = 0; if (a.n > this.heard) { this.heard = a.n; const l = a.log.at(-1)!; this.note = l; if (!this.on) this.h.toast(l.s); } }

  // ------------------------------------------------------------------ órdenes
  steer(dx: number, dy: number): boolean { if (!this.on) { this.steerKey = ''; return false; } const k = `${dx},${dy}`; if (k !== (this.steerKey || '0,0')) { this.steerKey = k; this.h.sim().send({ k: 'andar', dx, dy }); if (dx || dy) { this.cancel(); this.h.follow(this.id); } } return true; }
  private hit(p: Pick): { on: Hit; id: number } { return p.kind === 'persona' || p.kind === 'criatura' || p.kind === 'animal' ? { on: p.kind, id: p.id } : { on: '', id: 0 }; }
  /** Toque en el mapa sin nada en la mano: caminar, hablar, atacar o trabajar, según lo que haya. */
  tap(sx: number, sy: number): boolean { if (!this.on) return false; const r = this.h.view(), [x, y] = r.cam.toTile(sx, sy), s = this.h.sim(); if (x < 0 || y < 0 || x >= s.w.w || y >= s.w.h) return true; if (this.pick) { this.cancel(); return true; } this.send({ k: 'tocar', x, y, ...this.hit(r.pick(sx, sy)) }); this.h.follow(this.id); return true; }
  fire(sx: number, sy: number): void {
    const r = this.h.view(), s = this.h.sim(), p = r.pick(sx, sy); if (this.looking) { this.looking = false; this.draw(true); this.h.changed(); this.h.look(p); return; } const t = this.aim; if (!t) return; const [x, y] = r.cam.toTile(sx, sy); if (x < 0 || y < 0 || x >= s.w.w || y >= s.w.h) return;
    const h = this.hit(p), want = t.a.aim!; if (want !== 'lugar' && !h.id && !(want === 'blanco' && t.a.mana)) { this.say(t.a.ask ?? 'Ahí no hay nadie.', false); return; } const n = s.st.player!.n; this.send({ k: 'actuar', a: t.a.id, v: t.v, x, y, ...h }); const l = s.st.player?.log.at(-1); if (l && s.st.player!.n > n && !l.ok) return;
    if (!t.a.mana || lockOf(s, this.me!, t.a)) this.cancel(); // Los conjuros quedan en la mano si se pueden repetir.
  }
  private say(s: string, ok: boolean): void { this.note = { s, ok }; this.draw(true); }
  cancel(): boolean { const had = !!this.aim || !!this.pick || this.looking; this.aim = this.pick = null; this.looking = false; this.h.view().brush = null; this.draw(true); this.h.changed(); return had; }
  hover(sx: number, sy: number, on: boolean): void { const r = this.h.view(), a = this.aim?.a; if (!on || !a) { r.brush = null; return; } const [x, y] = r.cam.toTile(sx, sy), m = this.me, far = !!a.range && !!m && Math.max(Math.abs(x - m.x), Math.abs(y - m.y)) > a.range; r.brush = { x, y, r: a.radius ?? 0, color: far ? '#8a90a3' : a.color ?? '#ffe26b' }; }
  private use(id: string): void {
    const s = this.h.sim(), p = this.me, a = ACTION(id); if (!p || !a) return; if (this.aim?.a === a || this.pick === a) { this.cancel(); return; } this.cancel(); const why = lockOf(s, p, a); if (why) { this.say(why, false); return; }
    if (a.pick) { this.pick = a; this.draw(true); return; } this.begin(a, '');
  }
  private begin(a: Action, v: string): void { this.pick = null; if (a.aim) { this.aim = { a, v }; this.h.changed(); this.draw(true); return; } const c: Partial<Args> = { v }; this.send({ k: 'actuar', a: a.id, ...c }); this.h.follow(this.id); }

  /** Botones propios: data-play="qué:dato". */
  click(d: string): void {
    const i = d.indexOf(':'), k = i < 0 ? d : d.slice(0, i), v = i < 0 ? '' : d.slice(i + 1), a = this.h.sim().st.player;
    if (k === 'tomar') this.take(+v); else if (k === 'salir') this.leave(); else if (k === 'solo') this.h.closeDialog(); if (!a) return;
    if (k === 'hacer') this.use(v); else if (k === 'solapa') { this.tab = v as Shelf; this.cancel(); } else if (k === 'elegir' && this.pick) this.begin(this.pick, v); else if (k === 'cancelar') this.cancel(); else if (k === 'piloto') this.send({ k: 'piloto', on: !a.auto }); else if (k === 'dios') { this.cancel(); this.steer(0, 0); this.god = !this.god; this.h.changed(); this.draw(true); }
    else if (k === 'mirar') { this.cancel(); this.looking = true; this.h.changed(); this.draw(true); } else if (k === 'ficha') this.h.look({ kind: 'persona', id: this.id }); else if (k === 'votar') this.askVote(true); else if (k === 'centrar') this.h.follow(this.id);
    else if (k === 'voto') { const [b, n] = v.split(',').map(Number), talk = !!document.querySelector<HTMLInputElement>('#dlg [name=habla]')?.checked; this.h.closeDialog(); this.send({ k: 'votar', b, v: n, habla: talk }); this.askVote(true); }
  }
  /** Teclas del personaje. Devuelve true si la usó. */
  key(k: string): boolean {
    if (!this.me) return false; if (k === 'escape') return this.cancel(); if (!this.on) return false; this.draw(false); /* Si acaba de empezar una pelea, los números ya son los de Pelea. */ const s = this.h.sim();
    if (this.pick) { const o = this.pick.pick!(s, this.me!).filter((q) => !q.off)[+k - 1]; if (k >= '1' && k <= '9') { if (o) this.begin(this.pick, o.v); return true; } }
    if (k >= '1' && k <= '9') { const a = this.list()[+k - 1]; if (a) this.use(a.id); return true; }
    if (k === 'q' || k === 'e') { const l = this.shelves(), i = l.indexOf(this.tab); this.tab = l[(i + (k === 'e' ? 1 : l.length - 1)) % l.length]; this.cancel(); return true; } if (k === 'x') { if (ACTION('parar')!.show(s, this.me!)) this.use('parar'); return true; } if (k === 'v') { this.askVote(true); return true; } return false;
  }

  // ------------------------------------------------------------------ por cuadro
  /** Marcas sobre el mapa. */
  frame(): void {
    const r = this.h.view(), a = this.h.sim().st.player, p = this.me; r.mark = a && p ? { id: a.id, auto: a.auto, range: this.aim?.a.range ? { r: this.aim.a.range, color: this.aim.a.color ?? '#ffe26b' } : null, goal: a.goal, foe: a.foe, crowd: a.still ? STILL[a.still.a]?.crowd ?? 0 : 0 } : null;
    if (a && !p && this.gone !== a.id && !this.h.dialogOpen()) { this.gone = a.id; this.farewell(a.id); }
  }
  tick(): void { this.pump(); if (this.aim && this.me && !this.aim.a.show(this.h.sim(), this.me)) this.cancel(); this.draw(false); if (this.on) this.askVote(false); }

  // ------------------------------------------------------------------ votos y sucesión
  private askVote(force: boolean): void {
    const s = this.h.sim(), a = s.st.player; if (!a || !this.me || this.h.dialogOpen()) return; const b = a.ballots.find((q) => q.vote === null && (force || !this.asked.has(q.id))); if (!b) return; this.asked.add(b.id); const e = explain(s, b), c = choices(s, b), left = Math.max(0, b.due - s.tick);
    this.h.dialog(`<div class="ballot"><p class="where">${ico(b.kind === 'juicio' ? 'justicia' : 'instituciones')}${esc(e.where)}</p><h2>${esc(e.title)}</h2>${e.text.map((t) => `<p>${esc(t)}</p>`).join('')}${canSpeak(b) ? '<label class="talk"><input type="checkbox" name="habla"> Tomar la palabra antes de votar: inclina a quienes dudan, según tu mando y tu erudición.</label>' : ''}<div class="votes">${c.map((q) => `<button data-play="voto:${b.id},${q.v}" class="${q.bad ? 'no' : q.v ? 'yes' : ''}"${q.off ? ' disabled' : ''}><b>${esc(q.name)}</b>${q.note ? `<small>${esc(q.note)}</small>` : ''}</button>`).join('')}</div><footer><small>${left ? `Se cierra en ${left} días.` : 'Se cierra hoy.'}</small><button data-play="solo">Decidir después</button></footer></div>`);
  }
  private farewell(id: number): void {
    const s = this.h.sim(), p = s.anyone(id), a = s.st.player!; this.cancel(); const kin = p ? [...p.children, p.spouse, ...s.st.people.filter((q) => q.fam === p.fam && q.set === p.set).map((q) => q.id)] : [], l = [...new Set([...kin, ...a.band, ...s.st.people.filter((q) => q.set === p?.set && s.adult(q)).sort((x, y) => y.fame - x.fame).slice(0, 4).map((q) => q.id)])].map((q) => s.person(q)).filter((q): q is Person => !!q && !q.dead && !playLock(s, q)).slice(0, 6);
    const tie = (q: Person) => (p?.children.includes(q.id) ? (q.sex ? 'Tu hijo' : 'Tu hija') : p?.spouse === q.id ? 'Tu pareja' : a.band.includes(q.id) ? 'Te seguía' : p && q.fam === p.fam ? 'De tu familia' : 'De tu pueblo');
    this.h.dialog(`<h2>Murió ${esc(p ? fullName(p) : 'tu personaje')}</h2><p>${p ? `Tenía ${Math.floor(s.age(p))} años. ${p.cause ? `Causa: ${esc(p.cause)}.` : ''}` : ''} La historia sigue: podés continuarla con otra persona.</p><div class="heirs">${l.map((q) => `<button data-play="tomar:${q.id}">${portrait(s, q)}<b>${esc(fullName(q))}</b><small>${tie(q)}, ${Math.floor(s.age(q))} años${q.job === 'ninguno' ? '' : `, ${esc(q.job)}`}</small></button>`).join('') || '<p class="mute">No queda nadie cercano.</p>'}</div><footer><button data-play="salir">Volver a mirar el mundo</button></footer>`);
  }

  // ------------------------------------------------------------------ dibujo del panel
  private list(): Action[] { const s = this.h.sim(), p = this.me; return p ? actionsFor(s, p).filter((a) => shelf(a) === this.tab) : []; }
  private shelves(): Shelf[] { const l = actionsFor(this.h.sim(), this.me!).map(shelf); return SHELF.map(([s]) => s).filter((s) => l.includes(s)); }
  private role(p: Person): string { const s = this.h.sim(), k = s.kingOf(p), st = s.sett(p.set), c = st?.city, o = [p.title || (k?.ruler === p.id ? 'gobierna' : ''), p.rank ? rankName(p) : '', st?.mayor === p.id ? 'alcaldía' : '', c?.council.includes(p.id) ? 'concejo' : '', ...(k?.legal.inst ?? []).filter((i) => i.k !== 'corona' && i.k !== 'asamblea' && i.members.includes(p.id)).map((i) => i.k), p.job === 'ninguno' || p.job === 'gobernante' ? '' : p.job].filter(Boolean); const l = [...new Set(o.map((q) => q.toLowerCase()))].join(', ') || 'sin oficio'; return `${l[0].toUpperCase()}${l.slice(1)}${st ? ` en ${st.name}` : ''}`; }
  private busy(p: Person): string { const a = this.h.sim().st.player!, s = this.h.sim(); if (a.auto) return `Piloto automático: ${doing(s, p)}`; if (a.still) { const n = audience(s); return `${STILL[a.still.a].doing}${STILL[a.still.a].crowd ? `, con ${n} ${n === 1 ? 'oyente' : 'oyentes'}` : ''} (${a.still.t} de ${a.still.days} días)`; } if (a.foe) return 'En pelea'; if (a.dx || a.dy || a.goal) return 'En camino'; if (!p.task) return a.loop ? 'Sigue con su tarea' : p.army ? 'En campaña' : 'Espera tus órdenes'; const d = doing(s, p); return d[0].toUpperCase() + d.slice(1); }
  draw(force: boolean): void {
    const el = $('#play'), s = this.h.sim(), p = this.me, a = s.st.player; document.body.classList.toggle('playing', !!p && !this.god); el.hidden = !p; if (!p || !a) { this.html = ''; return; }
    const war = this.on && fighting(s, p); if (war !== this.war) { this.war = war; if (war) this.tab = 'pelea'; }
    const full = maxLife(p), gauge = (i: string, n: string, v: number, c: string, low: boolean) => `<div class="g${low ? ' low' : ''}" title="${n}: ${Math.round(v)}">${ico(i)}<i><b style="width:${Math.max(0, Math.min(100, v)).toFixed(0)}%;background:${c}"></b></i></div>`, wait1 = a.ballots.filter((b) => b.vote === null).length;
    const gauges = gauge('amistad', 'Salud', (p.hp / full) * 100, '#e8604f', p.hp < full * 0.35) + gauge('guardia', 'Aliento', sta(p), '#7cc48a', sta(p) < 25) + gauge('pan', 'Saciedad', 100 - Math.min(100, p.hunger), '#d99a4e', p.hunger > 75) + gauge('gota', 'Hidratación', 100 - Math.min(100, p.thirst), '#4aa0e8', p.thirst > 80) + gauge('energia', 'Energía', p.energy, '#f2c867', p.energy < 15) + (p.magic ? gauge('magia', `Maná (${Math.floor(p.mana)} de ${Math.round(p.gift)})`, (p.mana / Math.max(1, p.gift)) * 100, '#a864e0', false) : '') + (p.job === 'sacerdote' ? gauge('predicar', 'Fervor', a.fervor, '#ffe26b', false) : '');
    const btn = (k: string, i: string, n: string, on = false) => `<button data-play="${k}" aria-pressed="${on}" aria-label="${n}" title="${n}">${ico(i)}<span>${n}</span></button>`;
    const head = `<div class="who1"><button class="pic" data-play="ficha" aria-label="Ver ficha">${portrait(s, p)}</button><div class="id"><b>${esc(fullName(p))}</b><small>${esc(this.role(p))}</small></div><div class="gs">${gauges}</div><div class="ops">${wait1 ? `<button class="go" data-play="votar">Votar${wait1 > 1 ? ` (${wait1})` : ''}</button>` : ''}${a.auto || this.god ? '' : btn('mirar', 'vista', 'Mirar', this.looking)}${btn('piloto', 'tecnica', a.auto ? 'Retomar' : 'Automático', a.auto)}${btn('dios', 'dones', this.god ? `Volver a ${p.name}` : 'Poderes', this.god)}${btn('salir', 'mudar', 'Soltar')}</div></div>`;
    let body = ''; if (!this.god) {
      const now = this.aim ? `<p class="say ask">${ico(this.aim.a.icon)}<span><b>${esc(this.aim.a.name)}.</b> ${esc(this.aim.a.ask ?? 'Tocá el lugar.')}</span><button data-play="cancelar">Cancelar</button></p>` : this.looking ? `<p class="say ask">${ico('vista')}<span>Tocá lo que quieras conocer.</span><button data-play="cancelar">Cancelar</button></p>` : `<p class="say"><b>${esc(this.busy(p))}.</b><span class="${this.note.ok ? '' : 'warn'}" role="status">${esc(this.note.s)}</span></p>`;
      const sh = a.auto ? [] : this.shelves(); if (sh.length && !sh.includes(this.tab)) this.tab = sh[0]; const l = a.auto ? [] : this.list();
      body = `${this.pick ? this.menu(this.pick, p) : ''}${this.duel(p)}<div class="row">${now}</div>${a.auto ? '' : `<div class="deck2"><div class="tabs" role="group" aria-label="Acciones">${SHELF.filter(([q]) => sh.includes(q)).map(([q, n]) => `<button data-play="solapa:${q}" aria-pressed="${q === this.tab}">${n}</button>`).join('')}</div><div class="acts2">${l.map((q, i) => this.slot(q, p, i)).join('')}</div></div>`}`;
    }
    const html = `${head}${body}`; if (html === this.html) return; if (!force && el.querySelector('button:active')) return; const m = el.querySelector('.opts')?.scrollTop ?? 0, sl = el.querySelector('.acts2')?.scrollLeft ?? 0, f = document.activeElement as HTMLElement | null, key = f && el.contains(f) ? f.dataset.play : ''; this.html = html; el.innerHTML = html; el.classList.toggle('brief', this.god); const o = el.querySelector('.opts'); if (o) o.scrollTop = m; const t = el.querySelector('.acts2'); if (t) t.scrollLeft = sl; if (key) el.querySelector<HTMLElement>(`[data-play="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  }
  /** Frente a frente: su arma y sus males, y qué está haciendo el rival. */
  private duel(p: Person): string {
    const s = this.h.sim(), f = foeCard(s, p), t = s.tick, bad = [out(s, p) ? 'Sin sentido' : (p.body?.down ?? 0) > t ? 'En el suelo' : '', p.bleed ? 'Sangra' : '', mobility(p) < 0.7 ? 'Cojea' : '', ...(p.body?.w ?? []).filter((w) => w.sev > 35 && !w.lost).slice(-2).map(woundText), ...(p.body?.fx ?? []).filter((x) => x.until > t).map((x) => `${AURAS[x.k]} (${x.until - t})`)].filter(Boolean); if (!f && !bad.length) return '';
    const near = f ? Math.max(Math.abs(f.x - p.x), Math.abs(f.y - p.y)) : 0, arm = ARMS[p.arm], g = p.fight && (p.fight.until ?? 0) >= t ? p.fight.guard : ''; return `<div class="duel"><div><b>${arm.name}${p.shield ? ' y escudo' : ''}${p.wear ? ` <small>al ${Math.round(100 - p.wear)} %</small>` : ''}</b><small>${esc([p.fight?.wind ? 'Preparás un golpe cargado' : g === 'bloqueo' ? 'Te cubrís' : g === 'esquiva' ? 'Listo para esquivar' : '', ...bad].filter(Boolean).join('. ') || 'Sin heridas de cuidado')}</small></div>${f ? `<i>contra</i><div class="foe"><b>${esc(f.name)}</b><div class="g"><i><b style="width:${Math.round(Math.max(0, Math.min(1, f.hp)) * 100)}%;background:#e8604f"></b></i></div><small>${esc([f.guard, near > arm.reach ? `A ${near} casillas: fuera de alcance` : '', f.note].filter(Boolean).join('. '))}</small></div>` : ''}</div>`;
  }
  private slot(a: Action, p: Person, i: number): string {
    const s = this.h.sim(), v = s.st.player!, why = lockOf(s, p, a), w = a.cd ? wait(s, a.id, a.cd) : 0, on = this.aim?.a === a || this.pick === a || v.loop?.a === a.id || v.still?.a === a.id;
    return `<button class="slot${why ? ' off' : ''}" data-play="hacer:${a.id}" aria-pressed="${on}" data-name="${esc(a.name)}" data-tip="${esc(a.desc + (why ? ` ${why}` : ''))}">${i < 9 ? `<kbd>${i + 1}</kbd>` : ''}<img src="${iconUrl(a.icon)}" alt=""><span>${esc(a.name)}</span>${w ? `<em>${w}</em>` : a.mana ? `<em class="mana">${a.mana}</em>` : ''}</button>`;
  }
  private menu(a: Action, p: Person): string {
    const l = a.pick!(this.h.sim(), p); let g = '', n = 0; const one = (o: Opt) => { const h = o.group && o.group !== g ? `<h4>${esc((g = o.group))}</h4>` : '', free = !o.off; if (free) n++; return `${h}<button data-play="elegir:${esc(o.v)}"${free ? '' : ' disabled'}>${free && n < 10 ? `<kbd>${n}</kbd>` : '<kbd class="none"></kbd>'}<span><b>${esc(o.name)}</b><small>${esc([o.off, o.note].filter(Boolean).join(' '))}</small></span></button>`; };
    return `<div class="menu" role="dialog" aria-label="${esc(a.name)}"><header>${ico(a.icon)}<b>${esc(a.name)}</b><button data-play="cancelar">Cerrar</button></header><p>${esc(a.desc)}</p><div class="opts">${l.map(one).join('') || '<p class="mute">Ahora no hay nada para elegir.</p>'}</div></div>`;
  }
}
