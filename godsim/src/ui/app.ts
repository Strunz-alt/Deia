import { CATS, catOf, levelOf, secret } from '../news/events';
import { eyeOf, knows } from '../news/index';
import { headline } from '../news/story';
import type { NewsTab } from './news';
import type { HistEvent } from '../sim/state';
import { yearOf } from '../core/calendar';
import type { PersonTab } from './person';
import { SEASONS, dateText, seasonOf } from '../core/calendar';
import { genesis } from '../sim/genesis';
import type { Sim } from '../sim/sim';
import { newLawUi } from './law';
import { legalCase } from '../sim/cases';
import type { BillOp, Branch, FactionKind, Seat } from '../law/types';
import { LAYERS, type Layer } from '../render/overlay';
import { Renderer, type Pick } from '../render/renderer';
import { TS } from '../render/terrain';
import * as store from '../persistence/storage';
import { bindCharts } from './charts';
import { configHtml, helpHtml, newWorldHtml, randomSeed, readNewWorld, savesHtml, type NewWorld } from './dialogs';
import { $, esc } from './html';
import { Input } from './input';
import { inspect } from './inspector';
import type { Sheet } from './inspector';
import type { TownTab } from './town';
import { editView, editable } from './edit';
import type { MilOp } from '../politics/command';
import type { EditTarget, Post } from '../sim/edit';
import type { ArmsCommand, ArmsOp } from '../military/orders';
import type { Government, Job, ShipKind } from '../sim/state';
import { valley } from '../sim/scenario';
import { Play } from './play';
import { Minimap } from './minimap';
import { PANELS, panelIcon, controls, newPanelState, panel, type PanelId } from './panels';
import { tabsHtml, trayHtml } from './bar';
import { ico } from './icons';
import { BUILD, GROUPS, aimAt, aimName, aimSpot, toolById, type Tool } from './tools';
import { mindLock, type MindCommand, type MindOp } from '../mind/orders';
import { houseLock, type HouseCommand, type HouseOp } from '../society/orders';
import { treatyLock, type Treaty } from '../divine/realm';

type Target = Pick | Sheet;
const LOOSE = new Set(['hecho', 'medio', 'religion', 'cultura', 'org', 'unidad', 'hueste', 'reino', 'casa']);
type View = { panel: PanelId } | { target: Target };

/** Ticks por segundo a ×1. */
const RATE = 6;
const SPEEDS = [0.5, 1, 2, 5, 10, 30];
/** Milisegundos por cuadro que la simulación puede ocupar antes de ceder al dibujo. */
const BUDGET = 22;
const AUTOSAVE_MS = 30_000, REFRESH_MS = 600, AUTO = 'auto';

/** Une simulación, dibujo e interfaz. Es el único lugar que conoce a los tres. */
/** Título de la ventana según lo que muestra. */
const KIND: Record<string, [string, string]> = { persona: ['persona', 'Persona'], asentamiento: ['ciudades', 'Ciudad'], reino: ['reinos', 'Reino'], religion: ['credos', 'Credo'], cultura: ['cultura', 'Cultura'], org: ['aventura', 'Organización'], casa: ['familia', 'Casa'], unidad: ['guerras', 'Unidad'], hecho: ['cronica', 'Crónica'], medio: ['cronica', 'Medio'], hueste: ['guerras', 'Hueste'], guarida: ['criatura', 'Guarida'], animal: ['animal', 'Animal'], criatura: ['criaturas', 'Criatura'], edificio: ['casa', 'Edificio'], barco: ['pez', 'Barco'], maquina: ['construir', 'Máquina de guerra'], tile: ['terreno', 'Terreno'] };

const hostAt = (sim: Sim, id: number) => sim.person(sim.st.armies.find((a) => a.id === id)?.general ?? 0);
const unitAt = (sim: Sim, id: number) => { const u = sim.units.get(id), a = u && hostAt(sim, u.army); return a ?? (u ? sim.setts.get(u.set) : undefined); };

export class App {
  private sim!: Sim; private r!: Renderer; private input!: Input; private mini = new Minimap($<HTMLCanvasElement>('#mini'));
  private speed = 1; private paused = false; private acc = 0; private last = 0;
  private group = ''; private tool: Tool | null = null; private radius = 0; private lastTile = -1; private picked: number[] = []; private held: { ids: number[]; beasts: number[]; moved: boolean } | null = null; private wasLayer: Layer | null = null; private wasBonds = false;
  private view: View | null = null; private stack: View[] = []; private ps = newPanelState(); private html = ''; private kings = '';
  private tab: TownTab = 'instituciones'; private law = newLawUi(); private editing = false;
  private follow = 0; private seen = 0; private nextUi = 0; private nextFeed = 0; private holding = false;
  private play = new Play({ sim: () => this.sim, view: () => this.r, toast: (s) => this.toast(s), dialog: (h) => this.openDialog(h), closeDialog: () => this.closeDialog(), dialogOpen: () => $<HTMLDialogElement>('#dlg').open, look: (p) => this.show({ target: p }, false),
    follow: (id) => { if (this.tool) this.drop(); if (this.view) this.show(null); if (this.follow !== id) { this.follow = id; const c = this.r.cam; c.tz = Math.max(c.tz, 3.2); } }, changed: () => this.marks() });
  /** Cuánto corre el centro del mapa visible lo que tapan las barras, en píxeles. */ private shade = 0;
  private savedAt = 0; private saving = false; private canSave = true; private armed = ''; private slots: store.SaveMeta[] | null = null;

  async start(): Promise<void> {
    this.buildChrome(); this.bind();
    let sim: Sim | null = null; try { if ((await store.list()).some((m) => m.id === AUTO)) sim = await store.load(AUTO); } catch { this.canSave = await store.list().then(() => true, () => false); }
    if (sim) { this.use(sim); this.toast(`Retomaste ${sim.st.name} en el año ${sim.year}.`); this.setPaused(true); }
    else { this.use(genesis({ name: 'Mundo de prueba', seed: Math.floor(Math.random() * 2 ** 32), w: 128, h: 96, shape: 'continentes', land: 0.45, warmth: 0, popCap: 1200 }, []), true); this.openDialog(newWorldHtml(false)); }
    this.last = performance.now(); requestAnimationFrame(this.frame);
  }

  /** Cambia de mundo. `preview`: es sólo el fondo del diálogo inicial y no debe guardarse. */
  private preview = false; private cn = '';
  private use(sim: Sim, preview = false): void {
    const old = this.r as Renderer | undefined; this.preview = preview; this.sim = sim; this.r = new Renderer($<HTMLCanvasElement>('#map'), sim);
    if (old) { this.r.layer = old.layer; this.r.night = old.night; this.r.labels = old.labels; this.r.weather = old.weather; this.r.bonds = old.bonds; }
    this.mini.reset(); this.acc = 0; this.follow = 0; this.stack = []; this.show(null); this.seen = sim.st.events.length; this.seenNews = sim.st.press.news.length; this.pending = []; this.missed = 0; $('#feed').textContent = ''; this.savedAt = performance.now();
    const s = sim.livingSetts().sort((a, b) => b.pop - a.pop)[0] ?? sim.st.people[0]; if (s) this.r.cam.centerTile(s.x, s.y, innerWidth < 700 ? 2.2 : 3); else this.r.cam.centerTile(sim.w.w / 2, sim.w.h / 2, this.r.cam.minZ * 1.3);
    this.play.reset(); this.refresh(true);
  }

  // ------------------------------------------------------------------ bucle
  // Con un diálogo abierto el tiempo se detiene.
  private frame = (now: number): void => {
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; const { sim, r } = this, rate = this.paused ? 0 : this.play.tense ? Math.min(RATE * this.speed, 2.5) : RATE * this.speed;
    if (rate && !this.preview && !$<HTMLDialogElement>('#dlg').open) { this.acc = Math.min(this.acc + dt * rate, 12); this.simulate(dt * rate); }
    sim.flush(); this.input.update(dt);
    if (this.follow) { const p = sim.person(this.follow); if (!p) { if (this.follow !== this.play.id) this.toast('Murió la persona que seguías.'); this.follow = 0; } else { const k = 1 - Math.exp(-dt * 5), c = r.cam; c.x += ((p.x + 0.5) * TS - c.x) * k; c.y += ((p.y + 0.5) * TS + (this.play.on ? this.shade / c.z : 0) - c.y) * k; c.clamp(); } }
    this.play.frame(); r.draw(dt, now, rate); this.mini.draw(r, now);
    if (now > this.nextUi) { this.nextUi = now + REFRESH_MS; this.refresh(false); this.play.tick(); }
    this.pumpFeed(now);
    if (now - this.savedAt > AUTOSAVE_MS) void this.autosave();
    requestAnimationFrame(this.frame);
  };

  /**
   * Reparte los días pendientes entre cuadros. Si un día cuesta mucho, cada cuadro hace sólo la parte
   * que le toca, para que la imagen no se trabe; si ni así alcanza, baja la velocidad real.
   */
  private ptab: PersonTab = 'identidad'; /** Rumbo de la cruceta táctil. */ private pad: [number, number] = [0, 0];
  private cost = 1; private spent = 0;
  private simulate(days: number): void {
    const { sim } = this, t0 = performance.now(), share = this.acc > 2 ? BUDGET : Math.min(BUDGET, Math.max(4, this.cost * days * 1.3));
    while (this.acc >= 1) {
      const t = performance.now(), left = share - (t - t0); if (left <= 0) break;
      const done = sim.advance(left); this.spent += performance.now() - t; if (!done) break;
      this.cost += (this.spent - this.cost) * 0.2; this.spent = 0; this.acc--;
    }
    if (performance.now() - t0 >= BUDGET) this.acc = Math.min(this.acc, 2.5);
  }

  private async autosave(): Promise<void> {
    if (this.preview || this.saving || !this.canSave) return; this.saving = true; this.savedAt = performance.now();
    try { await store.save(this.sim, AUTO, true); } catch { this.canSave = false; this.toast('No se pudo guardar automáticamente. Exportá la partida desde Partidas.'); }
    this.saving = false; this.savedAt = performance.now();
  }

  // --------------------------------------------------------------- interfaz
  private buildChrome(): void {
    $('#speed').innerHTML = `<button id="pause" data-act="pause">Pausa</button>${SPEEDS.map((s) => `<button data-speed="${s}">×${String(s).replace('.', ',')}</button>`).join('')}`;
    $('#groups').innerHTML = tabsHtml(); this.group = 'mundo'; $('#tray').innerHTML = trayHtml('mundo'); $('#tray').hidden = false;
  }
  private marks(): void {
    const on = (q: string, f: (b: HTMLElement) => boolean) => document.querySelectorAll<HTMLElement>(q).forEach((b) => b.setAttribute('aria-pressed', String(f(b))));
    on('[data-speed]', (b) => !this.paused && +b.dataset.speed! === this.speed); on('#pause', () => this.paused); $('#pause').textContent = this.paused ? 'Seguir' : 'Pausa';
    on('[data-group]', (b) => b.dataset.group === this.group); on('[data-tool]', (b) => b.dataset.tool === this.tool?.id); on('[data-panel]', (b) => !!this.view && 'panel' in this.view && this.view.panel === b.dataset.panel); on('[data-layer]', (b) => b.dataset.layer === this.r.layer); on('[data-toggle]', (b) => this.r[b.dataset.toggle as 'labels']);
    document.body.classList.toggle('armed', !!this.tool || this.play.aiming);
  }
  private setPaused(p: boolean): void { this.paused = p; this.marks(); }

  /** Abre una pestaña de la barra; tocar la que está abierta la pliega. */
  private setGroup(id: string, toggle = true): void {
    this.drop(); this.group = toggle && this.group === id ? '' : id; const t = $('#tray'); t.hidden = !this.group; t.innerHTML = trayHtml(this.group); t.scrollLeft = 0; this.marks();
  }
  private setTool(id: string, first = 0): void {
    const same = this.tool?.id === id && !first; this.drop(); if (same) return; const t = toolById(id); if (!t) return; if (this.view) this.show(null); this.tool = t; this.follow = 0; if (first) this.picked = [first]; this.setRadius(t.radius); const { r } = this;
    const g = GROUPS.find((q) => q.sets.some((l) => l.includes(t)))!.id; if (this.group !== g) { this.group = g; $('#tray').hidden = false; $('#tray').innerHTML = trayHtml(g); }
    if (t.layer) { this.wasLayer = r.layer; r.layer = t.layer; if (t.layer === 'politica') { this.wasBonds = r.bonds; r.bonds = true; } } this.hint(); this.marks();
  }
  private drop(): void {
    const { r } = this; if (this.wasLayer) { if (this.tool?.layer === 'politica') r.bonds = this.wasBonds; r.layer = this.wasLayer; this.wasLayer = null; } this.release(); this.tool = null; this.picked = []; r.brush = null; r.from = null; this.hint(); this.marks();
  }
  /** Renglón sobre la barra: qué herramienta hay en la mano y qué falta señalar, o qué hace la que está bajo el puntero. */
  private hint(over?: HTMLElement): void {
    const h = $('#hint'), t = this.tool, img = $<HTMLImageElement>('#hint-img'), size = $('#size'); h.hidden = !t && !over; h.classList.toggle('over', !!over); if (h.hidden) return;
    const src = over ? $<HTMLImageElement>('img', over)?.src : t!.swatch ? '' : t!.icon(); img.hidden = !src; if (src) img.src = src; $('#hint-name').textContent = over ? over.dataset.name ?? over.textContent : t!.name; size.hidden = !!over || !t!.radius;
    const st = t?.steps, from = st && this.picked.length ? aimName(this.sim, st[0].aim, this.picked[0]) : ''; $('#hint-text').textContent = over ? over.dataset.tip! : st ? `${from ? from + '. ' : t!.desc + ' '}${st[this.picked.length].ask}` : t!.desc;
    this.r.from = st && this.picked.length ? aimSpot(this.sim, st[0].aim, this.picked[0]) : null;
  }
  private setRadius(r: number): void { this.radius = Math.max(0, Math.min(24, r)); const s = $('#size'); $<HTMLInputElement>('input', s).value = String(this.radius); $('output', s).textContent = String(this.radius); if (this.r.brush) this.r.brush.r = this.radius; }

  private show(v: View | null, push = true): void {
    if (v && this.tool) this.drop(); if (v && this.view && push) { this.stack.push(this.view); if (this.stack.length > 40) this.stack.shift(); } if (!v) this.stack = [];
    this.view = v; this.html = ''; const side = $('#side'); side.hidden = !v; document.body.classList.toggle('sided', !!v); $('#back').hidden = !this.stack.length; $('#spot').hidden = !v || !('target' in v) || ['religion', 'cultura', 'org', 'hecho', 'medio'].includes(v.target.kind);
    const pn = v && 'panel' in v ? PANELS.find((p) => p[0] === v.panel) : null; const tg = v && 'target' in v ? KIND[v.target.kind] : null; $('#side-title').innerHTML = pn ? ico(panelIcon(pn[0])) + pn[1] : tg ? ico(tg[0]) + tg[1] : ''; this.hint();
    this.r.selected = v && 'target' in v && !LOOSE.has(v.target.kind) ? (v.target as Pick) : null; this.r.host = v && 'target' in v ? (v.target.kind === 'hueste' ? v.target.id : v.target.kind === 'unidad' ? this.sim.units.get(v.target.id)?.army ?? 0 : 0) : 0;
    this.unfocus(); this.drawControls(); this.drawBody(true); $('#side-body').scrollTop = 0; this.marks();
  }
  private drawControls(): void { this.kings = this.sim.livingKings().map((k) => k.id).join(); $('#controls').innerHTML = this.view && 'panel' in this.view ? controls(this.sim, this.view.panel, this.ps) : ''; }
  /** Al cambiar de contenido el foco no debe caer en un campo ajeno: además frenaría el refresco. */
  private unfocus(): void { const f = document.activeElement as HTMLElement | null; if (f?.closest('#side-body')) f.blur(); }
  /** Lo que hay a la vista, si se puede editar. */
  private target(): { what: EditTarget; id: number } | null { const t = this.view && 'target' in this.view ? this.view.target : null, what = t && editable(this.sim, t); return t && what ? { what, id: t.id } : null; }
  /** Las fichas usan dos columnas; lo que se lee de corrido va en una sola. */
  private layout(on: boolean): string {
    const v = this.view!; if ('panel' in v) return v.panel === 'datos' || v.panel === 'tecnica' || v.panel === 'credos' || v.panel === 'culturas' ? 'cols' : v.panel === 'cronica' ? (this.ps.news.tab === 'libro' ? 'read' : 'press') : ''; const k = v.target.kind;
    if (on) return 'cols'; if (k === 'persona' || k === 'cultura') return 'cols'; if (k === 'reino') return this.law.tab === 'resumen' || this.law.tab === 'gobierno' || this.law.tab === 'tributos' ? 'cols' : 'read'; if (k === 'asentamiento') return this.tab === 'trabajo' || this.tab === 'instituciones' || this.tab === 'jerarquia' || this.tab === 'ejercito' ? 'read' : 'cols'; return 'read';
  }
  private drawBody(force: boolean): void {
    if (!this.view) return; const b = $('#side-body'), ed = this.target(), on = this.editing && !!ed, eb = $('#edit'); eb.hidden = !ed; eb.setAttribute('aria-pressed', String(on)); if (!force && (this.holding || !!document.activeElement?.matches('#side-body select, #side-body input:not([type=range])') || !!getSelection()?.toString() || b.querySelector('figure:hover'))) return;
    const h = 'panel' in this.view ? panel(this.sim, this.view.panel, this.ps) : on ? editView(this.sim, ed.what, ed.id) : inspect(this.sim, this.view.target, this.tab, this.law, this.ptab); if (h === this.html) return; this.html = h;
    const top = b.scrollTop, f = document.activeElement, all = 'button, input, select', i = f && b.contains(f) ? [...b.querySelectorAll<HTMLElement>(all)].indexOf(f as HTMLElement) : -1; const open = new Map([...b.querySelectorAll<HTMLDetailsElement>('details[data-key]')].map((d) => [d.dataset.key, d.open])); b.innerHTML = `<div class="${this.layout(on)}">${h}</div>`; for (const d of b.querySelectorAll<HTMLDetailsElement>('details[data-key]')) d.open = open.get(d.dataset.key) ?? d.open; b.scrollTop = top; const pt = b.querySelector<HTMLElement>('.ptabs'), pq = pt?.querySelector<HTMLElement>('[aria-pressed=true]'); if (pt && pq) pt.scrollLeft = pq.offsetLeft - pt.offsetLeft - 60; if (i >= 0) b.querySelectorAll<HTMLElement>(all)[i]?.focus({ preventScroll: true });
  }
  private refresh(force: boolean): void {
    const { sim } = this, st = sim.st; $('#wname').textContent = st.name; $('#date').textContent = dateText(sim.tick); $('#season').textContent = `. ${SEASONS[seasonOf(sim.tick)]}`;
    const wars = st.wars.filter((w) => !w.end).length; const cn = ([['Habitantes', 'poblacion', st.people.length], ['Ciudades', 'ciudades', sim.livingSetts().length], ['Reinos', 'reinos', sim.livingKings().length], ['Guerras', 'guerras', wars], ['Animales', 'animal', st.animals.length]] as [string, string, number][]).map(([k, i, v]) => `<div title="${k}">${ico(i)}<dt>${k}</dt><dd>${v}</dd></div>`).join(''); if (cn !== this.cn) $('#counts').innerHTML = this.cn = cn;
    if (this.view && 'panel' in this.view && !$('#controls').contains(document.activeElement) && this.kings !== sim.livingKings().map((k) => k.id).join()) this.drawControls();
    const mo = this.view && this.editing && this.target() ? 'Edición' : this.play.on ? 'Control' : this.tool ? 'Divino' : 'Normal'; const me = $('#mode'); if (me.textContent !== mo) { me.textContent = mo; me.dataset.m = mo; me.title = { Normal: 'Mirás el mundo; nada cambia hasta que toques un poder.', Control: 'Manejás a una persona con sus propias fuerzas.', 'Edición': 'Cambiás valores a mano, sin pasar por las reglas de la vida.', Divino: 'Tenés un poder en la mano: actúa donde toques.' }[mo]!; }
    this.drawBody(force);
  }

  /** Avisos: de a uno, el más importante primero; lo menor se junta en un contador que abre la crónica. */
  private seenNews = 0; private pending: HistEvent[] = []; private missed = 0;
  private pumpFeed(now: number): void {
    const { sim } = this, ev = sim.st.events, nw = sim.st.press.news, cf = sim.st.press.note, eye = eyeOf(sim); if (sim.st.press.hush) { this.seen = ev.length; this.seenNews = nw.length; this.pending = []; this.missed = 0; if ($('#feed').firstChild) $('#feed').textContent = ''; return; } if (this.seen === ev.length && this.seenNews === nw.length && (!this.pending.length || now < this.nextFeed)) return; if (this.seen > ev.length) this.seen = ev.length; if (this.seenNews > nw.length) this.seenNews = nw.length;
    const fresh = ev.slice(this.seen).filter((e) => knows(sim, eye, e) && !secret(e)), late = eye && this.seenNews < nw.length ? nw.slice(this.seenNews).map((n) => ev.find((e) => e.id === n.ev)).filter((e): e is HistEvent => !!e && !e.k.includes(eye) && !this.pending.includes(e) && knows(sim, eye, e)) : []; this.seen = ev.length; this.seenNews = nw.length;
    const min = Math.min(4, Math.max(cf.min, this.speed >= 30 ? 4 : this.speed >= 10 ? 3 : 1)); for (const e of [...fresh, ...new Set(late)]) { if (e.rd) continue; const lv = levelOf(e); if (lv === 4 && cf.stop && !this.paused) this.setPaused(true); if (cf.on && lv >= min && !cf.off.includes(catOf(e))) this.pending.push(e); else if (lv > 1) this.missed++; }
    if (this.pending.length > 6) { this.pending.sort((a, b) => levelOf(b) - levelOf(a)); this.missed += this.pending.length - 6; this.pending.length = 6; }
    const f = $('#feed'); let more = f.querySelector<HTMLElement>('.rest'); if (cf.on && this.missed && !more) { more = document.createElement('button'); more.className = 'note rest'; more.dataset.act = 'nw'; more.dataset.id = 'open'; f.append(more); } if (more) { if (!cf.on || !this.missed) more.remove(); else { const t = `${this.missed} ${this.missed === 1 ? 'noticia más' : 'noticias más'}`; if (more.textContent !== t) more.textContent = t; } }
    if (!this.pending.length || now < this.nextFeed) return; const e = this.pending.reduce((a, b) => (levelOf(b) > levelOf(a) ? b : a)), lv = levelOf(e); this.pending.splice(this.pending.indexOf(e), 1); this.nextFeed = now + cf.gap * 1000;
    const d = document.createElement('button'); d.className = `note l${lv} c-${catOf(e)}`; d.dataset.ev = String(e.id); d.innerHTML = `${lv === 4 ? '<em>Edición extraordinaria</em>' : ''}<time>Año ${yearOf(e.t)}</time>${ico(CATS[catOf(e)][1])}${lv > 2 ? `<b>${esc(headline(sim, e))}</b><span>${esc(e.s)}</span>` : esc(e.s)}`; f.insertBefore(d, more?.isConnected ? more : null); const l = [...f.querySelectorAll('.note:not(.rest)')]; if (l.length > 3) l[0].remove(); setTimeout(() => d.remove(), lv === 4 ? 16000 : 9000);
  }
  /** Leer, guardar o ajustar la crónica: una orden que no cambia el mundo ni dispara avisos. */
  private quiet(c: Parameters<Sim['send']>[0]): void { this.sim.send(c); this.sim.flush(); this.html = ''; }
  private openEvent(id: number): void { this.quiet({ k: 'prensa', op: 'leer', id }); this.show({ target: { kind: 'hecho', id } }); }
  private press(v: string): void {
    const [a, x, y] = v.split(':'), u = this.ps.news; const redo = () => { this.unfocus(); this.drawControls(); this.drawBody(true); };
    switch (a) {
      case 'open': this.missed = 0; $('#feed .rest')?.remove(); this.stack = []; this.view = null; u.tab = 'portada'; this.show({ panel: 'cronica' }); break; case 'tab': u.tab = x as NewsTab; u.limit = 40; redo(); $('#side-body').scrollTop = 0; break; case 'more': u.more = !u.more; redo(); break; case 'limit': u.limit += 60; this.drawBody(true); break; case 'span': u.span = +x as 12; this.drawBody(true); break;
      case 'vol': u.book = x as 'hechos'; redo(); break; case 'book': u.shelf = y ? `${x}:${y}` : 'mundo'; u.tab = 'libro'; if (this.view && 'panel' in this.view && this.view.panel === 'cronica') redo(); else this.show({ panel: 'cronica' }); $('#side-body').scrollTop = 0; break;
      case 'fav': if (x) { this.quiet({ k: 'prensa', op: 'guardar', id: +x }); this.drawBody(true); } else { u.q.fav = !u.q.fav; redo(); } break; case 'seen': this.quiet({ k: 'prensa', op: 'visto', id: 0 }); this.missed = 0; this.drawBody(true); break; case 'eye': this.quiet({ k: 'prensa', op: 'ojos', id: +x }); this.drawBody(true); break;
      case 'note': this.quiet(x === 'off' ? { k: 'aviso', f: 'off', v: y } : { k: 'aviso', f: x as 'min', v: +y }); if (x === 'todo') this.drawControls(); this.drawBody(true); this.redoConfig(); break; case 'gag': this.order({ k: 'prensa', op: 'callar', id: +x }); this.html = ''; this.drawBody(true); break;
      case 'laws': this.law.tab = 'leyes'; this.go(`reino:${x}`); break; case 'gov': this.law.tab = 'gobierno'; this.go(`reino:${x}`); break; case 'court': this.law.tab = 'justicia'; this.go(`reino:${x}`); break; case 'eco': this.tab = 'economia'; this.go(`asentamiento:${x}`); break;
    }
  }
  private toastT = 0;
  private toast(s: string): void { const t = $('#toast'); t.textContent = s; t.hidden = false; clearTimeout(this.toastT); this.toastT = window.setTimeout(() => (t.hidden = true), 3800); }

  // ---------------------------------------------------------------- diálogos
  private openDialog(html: string): void { const d = $<HTMLDialogElement>('#dlg'); d.innerHTML = html; if (!d.open) d.showModal(); }
  private closeDialog(): void { if (this.preview) return; $<HTMLDialogElement>('#dlg').close(); this.armed = ''; }
  /** Si el menú de ajustes está abierto, se vuelve a dibujar con lo que se acaba de cambiar. */
  private redoConfig(): void { const d = $<HTMLDialogElement>('#dlg'); if (d.open && d.querySelector('[data-id^="note:todo"]')) { const at = [...d.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement); d.innerHTML = configHtml(this.sim, this.r); d.querySelectorAll('button')[at]?.focus(); } }
  private async openSaves(): Promise<void> { try { this.slots = await store.list(); } catch { this.slots = null; } this.openDialog(savesHtml(this.slots, this.armed)); }
  private async busy<T>(f: () => T | Promise<T>): Promise<T | null> {
    $('#busy').hidden = false; await new Promise((ok) => setTimeout(ok, 40));
    try { return await f(); } catch (e) { this.toast(e instanceof Error ? e.message : 'Algo falló.'); return null; } finally { $('#busy').hidden = true; this.last = performance.now(); }
  }
  private async create(o: NewWorld): Promise<void> {
    const { species, ...g } = o, sim = await this.busy(() => genesis(g, species)); if (!sim) return; this.use(sim); this.closeDialog(); this.setPaused(false); void this.autosave();
    if (sim.st.people.length < species.length * 5) this.toast('Alguno de los pueblos no encontró dónde vivir. Podés soltarlo a mano desde Vida.'); else if (!species.length) { this.setGroup('vida', false); this.toast('El mundo está vacío. Soltá un pueblo donde quieras.'); }
  }
  private async open(f: () => Promise<Sim>): Promise<void> { const sim = await this.busy(f); if (!sim) return; this.use(sim); this.closeDialog(); this.setPaused(true); void this.autosave(); this.toast(`${sim.st.name}, año ${sim.year}.`); }

  // ---------------------------------------------------------------- acciones
  private go(v: string): void {
    const [kind, n] = v.split(':'), id = +n, { sim } = this; this.show({ target: { kind, id } as Target });
    const s = kind === 'persona' ? sim.person(id) : kind === 'asentamiento' ? sim.setts.get(id) : kind === 'reino' ? sim.setts.get(sim.king(id)?.capital ?? 0) : kind === 'guarida' ? sim.st.lairs.find((l) => l.id === id) : kind === 'criatura' ? sim.st.creatures.find((c) => c.id === id) : kind === 'maquina' ? sim.st.machines.find((m) => m.id === id) : kind === 'barco' ? sim.st.ships.find((q) => q.id === id) : kind === 'hueste' ? hostAt(sim, id) : kind === 'unidad' ? unitAt(sim, id) : kind === 'tile' ? { x: id % sim.w.w, y: (id / sim.w.w) | 0 } : undefined; if (s) { this.follow = 0; this.center(s.x, s.y); }
  }
  private center(x: number, y: number): void { const c = this.r.cam; c.centerTile(x, y, Math.max(c.z, 1.8)); }

  private act(b: HTMLElement): void {
    const a = b.dataset.act!, id = b.dataset.id ?? '', { sim } = this, t = this.view && 'target' in this.view ? this.view.target : null, p = t?.kind === 'persona' ? sim.anyone(t.id) : undefined;
    const power = (q: 'curacion' | 'inmortalidad' | 'maldicion' | 'resurreccion') => { if (p) { sim.send({ k: 'poder', p: q, x: p.x, y: p.y, r: 0, id: p.id }); sim.flush(); this.drawBody(true); } };
    const twice = (k: string, f: () => Promise<unknown>) => { if (this.armed !== k) { this.armed = k; this.openDialog(savesHtml(this.slots, k)); return; } this.armed = ''; void f().then(() => this.openSaves(), () => this.toast('No se pudo completar.')); };
    switch (a) {
      case 'pause': this.setPaused(!this.paused); break;
      case 'new': this.openDialog(newWorldHtml(true)); break;
      case 'saves': this.armed = ''; void this.openSaves(); break;
      case 'config': this.openDialog(configHtml(sim, this.r)); break;
      case 'help': this.openDialog(helpHtml()); break;
      case 'close': this.closeDialog(); break;
      case 'reseed': $<HTMLInputElement>('#dlg [name=seed]').value = randomSeed(); break;
      case 'close-side': this.show(null); break;
      case 'back': { const v = this.stack.pop(); if (v) this.show(v, false); break; }
      case 'more': this.ps.limit += 200; this.drawBody(true); break;
      case 'follow': if (p) { this.follow = p.id; const c = this.r.cam; c.tz = Math.max(c.tz, 3.5); this.show(null); this.toast(`Siguiendo a ${p.name}. Mové el mapa para soltar.`); } break;
      case 'heal': power('curacion'); break; case 'immortal': power('inmortalidad'); break; case 'curse': power('maldicion'); break; case 'revive': power('resurreccion'); break;
case 'pact': { const op = id as Treaty, x = +b.dataset.a!, y = +b.dataset.b!, no = treatyLock(sim, op, sim.king(x), sim.king(y)); if (no) this.toast(no); else { this.order({ k: 'trato', op, a: x, b: y }); this.html = ''; this.drawBody(true); } break; }
      case 'arm': this.setTool(id, +b.dataset.n!); break; case 'drop': this.drop(); break;
      case 'beast': if (t?.kind === 'criatura') this.order({ k: 'bestia', id: t.id, op: id as 'curar' }); break;
      case 'spot': { const s = this.view && 'target' in this.view ? this.view.target : null; if (!s) break; const q = s.kind === 'persona' ? sim.person(s.id) ?? sim.graves.get(s.id) : s.kind === 'asentamiento' ? sim.setts.get(s.id) : s.kind === 'reino' ? sim.setts.get(sim.king(s.id)?.capital ?? 0) : s.kind === 'casa' ? sim.setts.get(sim.st.houses.find((h) => h.id === s.id)?.seat ?? 0) : s.kind === 'criatura' ? sim.st.creatures.find((c) => c.id === s.id) : s.kind === 'guarida' ? sim.st.lairs.find((l) => l.id === s.id) : s.kind === 'org' ? sim.setts.get(sim.st.orgs.find((o) => o.id === s.id)?.set ?? 0) : s.kind === 'animal' ? sim.animals.get(s.id) : s.kind === 'edificio' ? sim.buildings.get(s.id) : s.kind === 'tile' ? { x: s.id % sim.w.w, y: (s.id / sim.w.w) | 0 } : s.kind === 'maquina' ? sim.st.machines.find((m) => m.id === s.id) : s.kind === 'barco' ? sim.st.ships.find((q) => q.id === s.id) : s.kind === 'hueste' ? hostAt(sim, s.id) : s.kind === 'unidad' ? unitAt(sim, s.id) : undefined; const sel = this.r.selected; this.show(null); this.r.selected = sel; if (q) { this.follow = 0; this.center(q.x, q.y); } break; }
      case 'nw': this.press(id); break;
      case 'era': this.order({ k: 'era', v: +id }); this.drawBody(true); break; case 'norm': sim.send({ k: 'norma', id, on: b.dataset.n === '1' }); sim.flush(); this.drawBody(true); break;
      case 'tab': this.unfocus(); this.editing = false; this.tab = id as TownTab; this.drawBody(true); $('#side-body').scrollTop = 0; break;
      case 'lui': { const [key, v] = id.split(':'); Object.assign(this.law, { [key]: v }); this.drawBody(true); if (key === 'tab') $('#side-body').scrollTop = 0; break; }
      case 'ptab': this.unfocus(); this.ptab = id as PersonTab; this.drawBody(true); break; case 'track': { this.follow = +b.dataset.n!; this.show(null); const c = this.r.cam; c.tz = Math.max(c.tz, 2.6); break; }
      case 'flag': this.editing = true; this.drawBody(true); $('#side-body .flagtop')?.scrollIntoView({ block: 'start' }); break;
      case 'edit': this.editing = !this.editing; this.drawBody(true); $('#side-body').scrollTop = 0; break;
      case 'to-laws': this.unfocus(); this.editing = false; this.law.tab = 'leyes'; this.law.mode = 'imponer'; this.drawBody(true); $('#side-body').scrollTop = 0; break;
      case 'ed': this.edit(id, b.dataset.i, +b.dataset.n!); break;
      case 'post': case 'unpost': this.post(id as Post, +b.dataset.at!, +b.dataset.n!, a === 'post'); break;
      case 'ord': if (t?.kind === 'asentamiento') { sim.send({ k: 'ordenanza', s: t.id, id, on: b.dataset.n === '1', p: b.dataset.p === undefined ? undefined : +b.dataset.p }); sim.flush(); this.drawBody(true); } break;
      case 'debt': if (t?.kind === 'reino') { const k = sim.king(t.id)!, was = k.eco.log.length; this.order({ k: 'deuda', r: t.id, op: id as 'tomar', n: +b.dataset.n! }); if (id === 'tomar' && k.eco.log.length === was) this.toast('Nadie tiene ahorros para prestarle al Estado.'); this.drawBody(true); } break;
      case 'tariff': if (t?.kind === 'reino') { this.order({ k: 'recargo', r: t.id, o: +id, v: +b.dataset.n! }); this.drawBody(true); } break;
      case 'seat': if (t?.kind === 'reino') { this.order({ k: 'competencia', r: t.id, b: id as Branch, seat: b.dataset.n as Seat }); this.drawBody(true); } break;
      case 'code': if (t?.kind === 'reino') { this.order({ k: 'codigo', r: t.id, b: id as Branch }); this.drawBody(true); } break;
      case 'fort': if (t?.kind === 'asentamiento') { this.order({ k: 'defensa', s: t.id, r: id === 'reino' ? sim.setts.get(t.id)?.kingdom ?? 0 : 0, on: b.dataset.n === '1' }); this.drawBody(true); } break;
      case 'rank': if (t?.kind === 'reino') { this.order({ k: 'rango', r: t.id, id, on: b.dataset.n === '1' }); this.drawBody(true); } break;
      case 'guild': if (t?.kind === 'asentamiento') { this.order({ k: 'gremio', s: t.id }); this.drawBody(true); } break;
      case 'hire': if (t?.kind === 'asentamiento') { this.order({ k: 'encargo', s: t.id, aim: +b.dataset.n! }, 'El pueblo no tiene oro para ofrecer.'); this.drawBody(true); } break;
      case 'dock': if (t?.kind === 'asentamiento') { this.order({ k: 'puerto', s: t.id }); this.drawBody(true); } break;
      case 'ship': if (t?.kind === 'asentamiento') { this.order({ k: 'barco', s: t.id, kind: id as ShipKind }); this.drawBody(true); } break;
      case 'fleet': if (t?.kind === 'asentamiento') { this.order({ k: 'flota', s: t.id, op: id as 'volver', aim: +b.dataset.n! }, 'No hay galeras, gente o víveres para salir ahora.'); this.drawBody(true); } break;
      case 'calm': if (t?.kind === 'asentamiento') { this.order({ k: 'calmar', s: t.id, id }); this.drawBody(true); } break;
      case 'riot': if (t?.kind === 'asentamiento') { this.order({ k: 'agitar', s: t.id, cause: id }, 'Casi nadie sale a la calle.'); this.drawBody(true); } break;
      case 'prin': if (t?.kind === 'reino') { this.order({ k: 'principio', r: t.id, id, on: b.dataset.n === '1' }); this.drawBody(true); } break;
      case 'concepto': if (t?.kind === 'reino') { this.order({ k: 'concepto', r: t.id, id, v: +b.dataset.n! }); this.drawBody(true); } break;
      case 'obra': this.order({ k: 'obra', id: +id, op: b.dataset.i === 'hallar' ? 'hallar' : 'perder', s: +b.dataset.n! }); this.drawBody(true); break;
      case 'fueros': if (t?.kind === 'reino') { this.order({ k: 'fueros', r: t.id }); this.drawBody(true); } break;
      case 'usage': if (t?.kind === 'asentamiento') { this.order({ k: 'costumbre', s: t.id, id, v: +b.dataset.n! }); this.drawBody(true); } break;
      case 'fuero': if (t?.kind === 'asentamiento') { sim.send({ k: 'fuero', s: t.id, id, on: b.dataset.n === '' ? null : b.dataset.n === '1', p: b.dataset.p === undefined ? undefined : +b.dataset.p }); sim.flush(); this.drawBody(true); } break;
      case 'law': if (t?.kind === 'reino') {
        const k = sim.king(t.id)!, now = this.law.mode === 'imponer', n = k.legal.bills.length; sim.send({ k: 'ley', r: t.id, op: b.dataset.op as BillOp, law: id, p: b.dataset.n === undefined ? undefined : +b.dataset.n, ex: b.dataset.ex === undefined ? undefined : (b.dataset.ex.split(',').filter(Boolean) as FactionKind[]), now }); sim.flush(); this.drawBody(true);
        this.toast(now ? 'Hecho: rige desde hoy.' : k.legal.bills.length > n ? 'El proyecto entró en trámite.' : 'No se pudo presentar el proyecto.'); } break;
      case 'mil': { const k = t?.kind === 'reino' ? sim.king(t.id) : t?.kind === 'asentamiento' ? sim.king(sim.setts.get(t.id)?.kingdom ?? 0) : undefined; if (!k) break; const n = k.mil.hist.length; sim.send({ k: 'mando', r: k.id, op: id as MilOp, id: +(b.dataset.n ?? 0) }); sim.flush(); this.html = ''; this.drawBody(true); const h = k.mil.hist.at(-1); if (k.mil.hist.length > n && h) this.toast(h.s); } break;
      case 'regime': if (t?.kind === 'reino') { sim.send({ k: 'regimen', r: t.id, gov: id as Government }); sim.flush(); this.drawBody(true); } break;
      case 'case': void this.busy(() => legalCase(id, Math.floor(Math.random() * 1e6))).then((v) => { if (!v) return; this.use(v); this.closeDialog(); this.setPaused(false); const c = v.livingKings().sort((x, y) => y.pop - x.pop)[0]; this.law = newLawUi(); if (c) this.show({ target: { kind: 'reino', id: c.id } }); void this.autosave(); }); break;
      case 'quota': if (t?.kind === 'asentamiento') { sim.send({ k: 'oficio', s: t.id, job: id as Job, n: +b.dataset.n! }); sim.flush(); this.drawBody(true); } break;
      case 'quota-all': if (t?.kind === 'asentamiento') { for (const j of Object.keys(sim.sett(t.id)?.quota ?? {})) sim.send({ k: 'oficio', s: t.id, job: j as Job, n: -1 }); sim.flush(); this.drawBody(true); } break;
      case 'mente': this.mind({ k: 'mente', op: b.dataset.op as MindOp, id: +id, n: b.dataset.n === undefined ? undefined : +b.dataset.n }); break;
      case 'casa': this.lineage({ k: 'casa', op: b.dataset.op as HouseOp, id: +id, n: b.dataset.n === undefined ? undefined : +b.dataset.n }); break;
      case 'tropa': this.troops({ k: 'tropa', op: b.dataset.op as ArmsOp, id: +id, n: b.dataset.n === undefined ? undefined : +b.dataset.n, v: b.dataset.v }); break;
      case 'army': { const set = +b.dataset.n!; sim.send({ k: 'ejercito', id: +id, op: set ? 'objetivo' : 'retirar', set }); sim.flush(); this.drawBody(true); break; }
      case 'valley': void this.busy(() => valley(+id, { seed: Math.floor(Math.random() * 1e6) })).then((v) => { if (!v) return; this.use(v); this.closeDialog(); this.setPaused(false); const c = v.livingSetts()[0]; if (c) this.show({ target: { kind: 'asentamiento', id: c.id } }); void this.autosave(); }); break;
      case 'save-new': void this.busy(() => store.save(sim, 'm' + Date.now())).then(() => this.openSaves()); break;
      case 'over': twice('o' + id, () => store.save(sim, id)); break;
      case 'del': twice('d' + id, () => store.remove(id)); break;
      case 'load': void this.open(() => store.load(id)); break;
      case 'export': void this.busy(() => store.exportFile(sim)); break;
      case 'import': $<HTMLInputElement>('#file').click(); break;
    }
  }

  /** Manda una edición del panel y vuelve a leer el valor que quedó. */
  private mind(c: MindCommand): void { const no = mindLock(this.sim, c); if (no) { this.toast(no); return; } this.order(c, ''); this.unfocus(); this.html = ''; this.drawBody(true); }
  private lineage(c: HouseCommand): void { const no = houseLock(this.sim, c); if (no) { this.toast(no); return; } this.order(c, ''); this.unfocus(); this.html = ''; this.drawBody(true); }
  private troops(c: ArmsCommand): void { this.order(c, ''); this.unfocus(); this.html = ''; this.drawBody(true); }
  private edit(f: string, i: string | undefined, v: number | string): void { const t = this.target(); if (!t) return; this.sim.send({ k: 'editar', what: t.what, id: t.id, f, i, v }); this.sim.flush(); this.html = ''; this.drawBody(true); }
  private post(post: Post, at: number, id: number, on: boolean): void { this.sim.send({ k: 'cargo', post, at, id, on }); this.sim.flush(); this.html = ''; this.drawBody(true); }

  /** Da una orden y cuenta qué pasó con las palabras de la crónica. */
  private order(c: Parameters<Sim['send']>[0], none = 'Hecho.'): void { const { sim } = this, n = sim.st.events.length; sim.send(c); sim.flush(); const e = sim.st.events, say = e.length > n ? e.slice(n).reduce((a, b) => (b.imp >= a.imp ? b : a)).s : none; if (say) this.toast(say); if (e.length > n) this.seen = e.length; }
  private cast(sx: number, sy: number, first: boolean): void {
    const t = this.tool; if (!t) return; const { sim, r } = this, [x, y] = r.cam.toTile(sx, sy); if (x < 0 || y < 0 || x >= sim.w.w || y >= sim.w.h) return; const i = sim.idx(x, y);
    if (t.grab) { this.grab(t, sx, sy, x, y, i); return; } if (!first && !t.drag) return;
    if (t.steps) {
      const st = t.steps[this.picked.length], id = aimAt(sim, st.aim, r.pick(sx, sy), x, y); if (!id) { this.toast(st.aim === 'persona' ? 'Ahí no hay nadie.' : st.aim === 'ciudad' ? 'Ahí no hay ninguna ciudad.' : 'Esa tierra no es de ningún reino.'); return; }
      this.picked.push(id); if (this.picked.length < t.steps.length) { this.hint(); return; }
      if (t.edits) { const id = this.picked[0]; this.drop(); this.go('reino:' + id); this.editing = true; this.drawBody(true); $('#side-body .flagtop')?.scrollIntoView({ block: 'start' }); return; } const c = t.run!(sim, this.picked); if (typeof c !== 'string' && c.k === 'jugar') { this.drop(); this.setPaused(false); this.play.take(c.id); return; } if (typeof c === 'string') { this.toast(c); if (this.picked.length > 1) this.picked.pop(); else this.picked = []; } else { this.order(c); this.picked = []; } this.hint(); return;
    }
    if (!first && i === this.lastTile) return; this.lastTile = i; if (first && t.begin) { const no = t.begin(sim, x, y); if (no) { this.toast(no); return; } }
    const c = t.cast!(sim, x, y, t.radius ? this.radius : 0, r.pick(sx, sy)); if (typeof c === 'string') { if (c && (first || !t.drag)) this.toast(c); } else if (c.k === 'alzar' || c.k === 'gentes') this.order(c, ''); else sim.send(c);
  }
  /** La mano levanta lo que toca; el imán, todo lo que entra en el círculo. */
  private grab(t: Tool, sx: number, sy: number, x: number, y: number, i: number): void {
    const { sim } = this, had = !!this.held, h = (this.held ??= { ids: [], beasts: [], moved: false }); if (had && i === this.lastTile) return; this.lastTile = i;
    if (t.radius) { const R = this.radius; sim.pgrid.near(x, y, R, (p) => { if (!p.dead && h.ids.length < 300 && !h.ids.includes(p.id)) h.ids.push(p.id); }); sim.agrid.near(x, y, R, (a) => { if (a.hp > 0 && !a.rider && h.beasts.length < 200 && !h.beasts.includes(a.id)) h.beasts.push(a.id); }); }
    else if (!h.ids.length && !h.beasts.length) { const k = this.r.pick(sx, sy); if (k.kind === 'persona') h.ids.push(k.id); else if (k.kind === 'animal') h.beasts.push(k.id); else { const id = aimAt(sim, 'persona', k, x, y); if (id) h.ids.push(id); else if (!had) this.toast('Ahí no hay nadie para levantar.'); } }
    if (had && (h.ids.length || h.beasts.length) && (h.moved = true)) sim.send({ k: 'mover', ids: [...h.ids], beasts: [...h.beasts], x, y });
  }
  private release(): void {
    const h = this.held; this.held = null; if (!h || !h.ids.length && !h.beasts.length || this.lastTile < 0) return; const { sim } = this, x = this.lastTile % sim.w.w, y = (this.lastTile / sim.w.w) | 0; if (!h.moved && !this.tool?.radius) { const p = sim.person(h.ids[0]); this.toast(p ? `${p.name}. Arrastrá para ${p.sex ? 'llevarlo' : 'llevarla'} a otro lado.` : 'Arrastrá para llevarlo a otro lado.'); return; }
    sim.send({ k: 'mover', ids: h.ids, beasts: h.beasts, x, y });
  }

  // ----------------------------------------------------------------- eventos
  private bind(): void {
    const map = $<HTMLCanvasElement>('#map'), bar = $('#bar'), side = $('#side'), mini = $<HTMLCanvasElement>('#mini');
    this.input = new Input(map, {
      view: () => this.r, armed: () => !!this.tool || this.play.aiming, steer: (x, y) => this.play.steer(x || this.pad[0], y || this.pad[1]), look: (sx, sy) => { this.show({ target: this.r.pick(sx, sy) }, false); }, panned: () => { this.follow = 0; },
      hover: (sx, sy, on) => { if (this.play.aiming) { this.play.hover(sx, sy, on); return; } { const [x, y] = this.r.cam.toTile(sx, sy), w = this.sim.w; this.r.hoverTown = on && x >= 0 && y >= 0 && x < w.w && y < w.h ? w.owner[y * w.w + x] : 0; } if (!on || !this.tool) { this.r.brush = null; return; } const [x, y] = this.r.cam.toTile(sx, sy); this.r.brush = { x, y, r: this.tool.radius ? this.radius : 0, color: this.tool.color, ghost: x >= 0 && y >= 0 && x < this.sim.w.w && y < this.sim.w.h ? this.tool.ghost?.(this.sim, x, y) : undefined }; },
      stroke: (sx, sy, first) => { if (this.play.aiming) { if (first) this.play.fire(sx, sy); } else this.cast(sx, sy, first); }, release: () => this.release(),
      tap: (sx, sy) => { if (this.view && this.play.on) { this.show(null); return; } if (this.play.tap(sx, sy)) return; this.show({ target: this.r.pick(sx, sy) }, false); },
      key: (k) => {
        if (k === ' ') this.setPaused(!this.paused); else if (k === 'escape' && this.view && this.play.on) this.show(null); else if (this.play.key(k)) return true; else if (k >= '0' && k <= '5') { this.speed = SPEEDS[+k]; this.setPaused(false); } else if (k === 'escape') { if (this.tool) this.drop(); else if (this.view) this.show(null); else if (this.group) this.setGroup(''); }
        else if (k === '[') this.setRadius(this.radius - 1); else if (k === ']') this.setRadius(this.radius + 1); else if (k === '+' || k === '=') this.r.cam.zoomAt(1.3); else if (k === '-') this.r.cam.zoomAt(1 / 1.3); else return false; return true;
      },
    });
    document.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; const d = b.dataset;
      if (d.build) { const [k, v] = d.build.split(':'); if (k === 'cat') BUILD.cat = v; else if (k === 'done') BUILD.done = v === '1'; else BUILD.lvl = +v; const t = $('#tray'); t.innerHTML = trayHtml('construir'); this.marks(); return; }
      if (d.play) { if (d.play.startsWith('tomar')) this.setPaused(false); this.play.click(d.play); } else if (d.go) this.go(d.go); else if (d.ev) { this.openEvent(+d.ev); if (b.classList.contains('note')) b.remove(); } else if (d.see) { const v = this.sim.st.events.find((q) => q.id === +d.see!); if (v && v.x >= 0) { this.show(null); this.follow = 0; this.center(v.x, v.y); this.toast(v.s); } }
      else if (d.act) this.act(b); else if (d.speed) { this.speed = +d.speed; this.setPaused(false); } else if (d.group !== undefined) this.setGroup(d.group); else if (d.tool) this.setTool(d.tool);
      else if (d.panel) { const cur = this.view && 'panel' in this.view && this.view.panel === d.panel; this.stack = []; this.view = null; this.show(cur ? null : { panel: d.panel as PanelId }); }
else if (d.layer) { this.r.layer = d.layer as Layer; if (this.view) this.show(null); this.marks(); const l = LAYERS.find((q) => q.id === d.layer); if (l) this.toast(l.desc); }
      else if (d.toggle) { const k = d.toggle as 'labels' | 'night' | 'weather' | 'bonds'; this.r[k] = !this.r[k]; this.marks(); this.redoConfig(); }
    });
    const field = (e: Event) => {
      const t = e.target as HTMLInputElement, f = this.ps.news.q, p = this.ps.people; this.ps.limit = 160; this.ps.news.limit = 40;
      if (t.id === 'n-shelf') { this.press('book:' + t.value); return; } if (t.id === 'n-text') f.text = t.value; else if (t.id === 'n-cat') f.cat = t.value as typeof f.cat; else if (t.id === 'n-min') f.min = +t.value; else if (t.id === 'n-k') f.k = +t.value; else if (t.id === 'n-set') f.set = +t.value; else if (t.id === 'n-who') f.who = +t.value; else if (t.id === 'n-org') f.org = +t.value; else if (t.id === 'n-from') f.from = +t.value; else if (t.id === 'n-to') f.to = +t.value; else if (t.id === 'p-text') p.text = t.value; else if (t.id === 'p-sort') p.sort = t.value as typeof p.sort; else if (t.id === 't-king') this.ps.tech = +t.value; else return;
      this.drawBody(true); $('#side-body').scrollTop = 0;
    };
    $('#controls').addEventListener('input', field);
    side.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.type === 'range') { const o = t.parentElement?.querySelector('output'); if (o) o.textContent = t.value; } });
    side.addEventListener('change', (e) => { const t = e.target as HTMLInputElement, d = t.dataset; if (t.type === 'select-one') t.blur(); if (d.press) { this.quiet({ k: 'prensa', op: 'ojos', id: +t.value }); this.drawBody(true); } else if (d.mente) { const [op, v] = d.mente.split(':'), id = +d.id!; if (t.value) this.mind(op === 'meta' ? { k: 'mente', op, id, v: t.value } : op === 'venganza' ? { k: 'mente', op: 'meta', id, v: op, n: +t.value } : { k: 'mente', op: op as MindOp, id, n: +t.value, ...(v ? { v } : {}) }); } else if (d.casa) { if (t.value) this.lineage({ k: 'casa', op: d.casa as HouseOp, id: +d.id!, ...(d.casa === 'nombre' ? { v: t.value } : { n: +t.value }) }); } else if (d.tropa) this.troops({ k: 'tropa', op: d.tropa as ArmsOp, id: +d.id!, ...(d.by === 'n' ? { n: +t.value } : { v: t.value }) }); else if (d.post && t.value) this.post(d.post as Post, +d.at!, +t.value, true); else if (d.ed && t.type === 'color') this.edit(d.ed, d.i, t.value); else if (d.ed && (t.type === 'text' || t.type === 'select-one' || t.value !== '')) this.edit(d.ed, d.i, t.type === 'text' || t.type === 'select-one' ? t.value : +t.value); });
    side.addEventListener('pointerdown', () => { this.holding = true; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => { this.holding = false; }, 0));
    const pad = $('#pad'), steer = (e: PointerEvent) => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; this.pad = Math.hypot(x, y) < 0.12 ? [0, 0] : [Math.abs(x) > 0.16 ? Math.sign(x) : 0, Math.abs(y) > 0.16 ? Math.sign(y) : 0]; }, halt = () => { this.pad = [0, 0]; };
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); steer(e); }); pad.addEventListener('pointermove', (e) => { if (e.buttons) steer(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, halt);
    const tray = $('#tray'); tray.addEventListener('change', (e) => { const t = e.target as HTMLSelectElement; if (t.dataset.arq !== undefined) { BUILD.arq = t.value; t.blur(); if (BUILD.cat === 'adornos') { tray.innerHTML = trayHtml('construir'); this.marks(); } } }); tray.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('.slot'); if (e.pointerType === 'mouse') this.hint(b ?? undefined); }); tray.addEventListener('pointerleave', () => this.hint()); const deck = $('#play'); deck.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('.slot'); if (e.pointerType === 'mouse') this.hint(b ?? undefined); }); deck.addEventListener('pointerleave', () => this.hint());
    tray.addEventListener('wheel', (e) => { if (tray.scrollWidth > tray.clientWidth) tray.scrollLeft += e.deltaY + e.deltaX; }, { passive: true });
    new ResizeObserver(() => { this.shade = (bar.offsetHeight - $('#top').offsetHeight) / 2; document.documentElement.style.setProperty('--bar', `${bar.offsetHeight}px`); }).observe(bar);
    $('#size').addEventListener('input', (e) => this.setRadius(+(e.target as HTMLInputElement).value));
    const jump = (e: PointerEvent) => { if (!e.buttons) return; const q = mini.getBoundingClientRect(); this.follow = 0; this.r.cam.centerTile(((e.clientX - q.left) / q.width) * this.sim.w.w, ((e.clientY - q.top) / q.height) * this.sim.w.h); }; mini.addEventListener('pointerdown', jump); mini.addEventListener('pointermove', jump);
    const dlg = $<HTMLDialogElement>('#dlg'); dlg.addEventListener('cancel', (e) => { if (this.preview) e.preventDefault(); else if (this.play.id && !this.play.me) this.play.leave(); });
    dlg.addEventListener('submit', (e) => { e.preventDefault(); void this.create(readNewWorld(e.target as HTMLFormElement)); });
    dlg.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.type === 'range') $('output', t.parentElement!).textContent = t.value + t.dataset.unit; });
    $('#file').addEventListener('change', (e) => { const t = e.target as HTMLInputElement, f = t.files?.[0]; t.value = ''; if (f) void this.open(() => store.importFile(f)); });
    new ResizeObserver(() => this.r?.resize()).observe(map);
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.autosave(); else this.last = performance.now(); });
    bindCharts($('#side-body'));
  }
}
