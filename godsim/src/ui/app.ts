import { TPY } from '../core/calendar';
import { meanwhile, soFar, type Recap } from '../tales/recap';
import { news, recapHtml } from './tales';
import { canFav, farewell, favOf } from '../news/favs';
import { favButton } from './favs';
import type { FortOp } from '../siege/fortify';
import { fullName } from '../entities/life';
import { CATS, catOf, levelOf, secret } from '../news/events';
import { eyeOf, knows } from '../news/index';
import { headline } from '../news/story';
import { openNews } from './news';
import { placeKing, type KingTab } from './kingdom';
import type { HistEvent } from '../sim/state';
import { yearOf } from '../core/calendar';
import { place, type PersonTab } from './person';
import { keyOf } from './fold';
import { SEASONS, dateText, seasonOf } from '../core/calendar';
import { genesis } from '../sim/genesis';
import type { Sim } from '../sim/sim';
import { newLawUi, type LawPart } from './law';
import { LAYERS, legend, type Layer } from '../render/overlay';
import { legalCase } from '../sim/cases';
import type { BillOp, Branch, FactionKind, Seat } from '../law/types';
import { Renderer, type Pick } from '../render/renderer';
import { TS } from '../render/terrain';
import { polish } from '../history/prose';
import * as store from '../persistence/storage';
import { before, branches } from '../persistence/copies';
import { Guard, beat, crashHtml, report, type Where } from './crash';
import { brokenHtml, helpHtml, savesHtml } from './dialogs';
import { newTab, newWorldHtml, racePack, raceSync, randomGod, randomSeed, readNewWorld, type NewWorld, type Pack } from './newworld';
import { $, esc } from './html';
import { Input } from './input';
import { inspect } from './inspector';
import type { Sheet } from './inspector';
import { placeTown, type TownTab } from './town';
import { editView, editable } from './edit';
import type { MilOp } from '../politics/command';
import type { EditTarget, Post } from '../sim/edit';
import type { ArmsCommand, ArmsOp } from '../military/orders';
import type { Government, Job, ShipKind } from '../sim/state';
import { valley } from '../sim/scenario';
import { Play } from './play';
import { Minimap } from './minimap';
import { PANELS, panelIcon, controls, newPanelState, panel, type PanelId } from './panels';
import { FAV_KEYS, OPEN, optsHtml, slotMenu, systemHtml, tabsHtml, toolSlot, trayHtml, worksOf } from './bar';
import { bindReel, edges, mark, roll, shorten } from './reel';
import { forecast, grave, inside, targets, type Forecast } from './aim';
import { homeOf, idsOf } from './catalog';
import { setCompare } from './compare';
import { catChips, findHtml, search } from './find';
import { Hover } from './hover';
import { ACTIONS, bindKey, defaults, keep, keyName, moveTo, ordered, owner, prefs, star, used, type Dock } from './prefs';
import { configHtml, setPref } from './settings';
import { Win, bindDrag, freeDock, homeDock } from './window';
import { refAt } from './glance';
import { ico } from './icons';
import { BUILD, aimAt, aimName, aimSpot, toolById, type Tool } from './tools';
import { mindLock, type MindCommand, type MindOp } from '../mind/orders';
import { houseLock, type HouseCommand, type HouseOp } from '../society/orders';
import { treatyLock, type Treaty } from '../divine/realm';

type Target = Pick | Sheet; export type InspectTarget = Target;
const LOOSE = new Set(['hecho', 'medio', 'religion', 'cultura', 'org', 'unidad', 'hueste', 'reino', 'casa']);
export type View = { panel: PanelId } | { target: Target };

/** Ticks por segundo a ×1. */
const RATE = 6;
const SPEEDS = [0.5, 1, 2, 5, 10, 30];
/** Milisegundos por cuadro que la simulación puede ocupar antes de ceder al dibujo. */
const BUDGET = 22;
const AUTOSAVE_MS = 30_000, REFRESH_MS = 600, FAULTS = 'godsim-fallas', CRASH_VERSION = '0.2.0';
/** Nombre propio de cada mundo entre los guardados. No entra en la simulación. */
const newWorld = (): string => `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Une simulación, dibujo e interfaz. Es el único lugar que conoce a los tres. */
/** Título de la ventana según lo que muestra. */
const KIND: Record<string, [string, string]> = { persona: ['persona', 'Persona'], asentamiento: ['ciudades', 'Ciudad'], reino: ['reinos', 'Reino'], religion: ['credos', 'Credo'], cultura: ['cultura', 'Cultura'], org: ['aventura', 'Organización'], casa: ['familia', 'Casa'], unidad: ['guerras', 'Unidad'], hecho: ['cronica', 'Crónica'], medio: ['cronica', 'Medio'], hueste: ['guerras', 'Hueste'], guarida: ['criatura', 'Guarida'], region: ['mundo', 'Región única'], animal: ['animal', 'Animal'], criatura: ['criaturas', 'Criatura'], edificio: ['casa', 'Edificio'], barco: ['pez', 'Barco'], maquina: ['construir', 'Máquina de guerra'], tile: ['terreno', 'Terreno'] };

/** Fichas con solapas y secciones plegables. */
const sheeted = (kind: string): boolean => kind === 'persona' || kind === 'asentamiento' || kind === 'reino';
const hostAt = (sim: Sim, id: number) => sim.person(sim.st.armies.find((a) => a.id === id)?.general ?? 0);
const unitAt = (sim: Sim, id: number) => { const u = sim.units.get(id), a = u && hostAt(sim, u.army); return a ?? (u ? sim.setts.get(u.set) : undefined); };

export class App {
  private sim!: Sim; private r!: Renderer; private input!: Input; private mini = new Minimap($<HTMLCanvasElement>('#mini'));
  private speed = 1; private paused = false; private acc = 0; private last = 0;
  private group = ''; private tool: Tool | null = null; private radius = 0; private lastTile = -1; private picked: number[] = []; private held: { ids: number[]; beasts: number[]; moved: boolean } | null = null; private wasLayer: Layer | null = null; private wasBonds = false;
  private ps = newPanelState();
  // Dos ventanas; `w` es la que se está usando. Lo que sigue lee y escribe siempre en ella.
  private wins = [new Win('side'), new Win('side2')]; private w = this.wins[0];
  private get view() { return this.w.view; } private set view(v: View | null) { this.w.view = v; } private get stack() { return this.w.stack; } private set stack(v) { this.w.stack = v; } private get html() { return this.w.html; } private set html(v: string) { this.w.html = v; }
  private get kings() { return this.w.kings; } private set kings(v: string) { this.w.kings = v; } private get tab() { return this.w.tab; } private set tab(v: TownTab) { this.w.tab = v; } private get law() { return this.w.law; } private set law(v) { this.w.law = v; } private get editing() { return this.w.editing; } private set editing(v: boolean) { this.w.editing = v; } private get ptab() { return this.w.ptab; } private set ptab(v: PersonTab) { this.w.ptab = v; }
  private hov = new Hover($('#glance'), { sim: () => this.sim, view: () => this.r, off: () => !!this.tool || this.play.aiming || $<HTMLDialogElement>('#dlg').open, box: () => this.box() });
  /** Herramienta anterior, orden que espera confirmación y tecla que se está asignando. */ private prev = ''; private asking: { x: number; y: number; go: () => void } | null = null; private waiting = ''; private point: { sx: number; sy: number } | null = null; private aimed = ''; private cat = '';
  private follow = 0; private seen = 0; private nextUi = 0; private nextFeed = 0; private holding = false;
  private play = new Play({ sim: () => this.sim, view: () => this.r, toast: (s) => this.toast(s), dialog: (h) => this.openDialog(h), closeDialog: () => this.closeDialog(), dialogOpen: () => $<HTMLDialogElement>('#dlg').open, look: (p) => this.show({ target: p }, false),
    follow: (id) => { if (this.tool) this.drop(); this.shut(); if (this.follow !== id) { this.follow = id; const c = this.r.cam; c.tz = Math.max(c.tz, 3.2); } }, changed: () => this.marks() });
  /** Cuánto corre el centro del mapa visible lo que tapan las barras, en píxeles. */ private shade = 0;
  private savedAt = 0; private saving = false; private canSave = true; private armed = ''; private slots: store.SaveMeta[] | null = null;
  private guard = new Guard(); /** Mundo en curso entre los guardados, y copias que no abrieron. */ private world = newWorld(); private bad = new Set<string>();

  async start(): Promise<void> {
    this.buildChrome(); this.bind();
    let sim: Sim | null = null, last: store.SaveMeta | undefined; try { last = (await store.list()).find((m) => m.auto); } catch { this.canSave = false; } if (last) try { sim = await store.load(last.id); } catch { this.bad.add(last.id); }
    if (sim && last) { this.use(sim, false, store.worldOf(last)); this.setPaused(true); this.recap(soFar(sim)); }
    else { this.use(genesis({ name: 'Mundo de prueba', seed: Math.floor(Math.random() * 2 ** 32), w: 128, h: 96, shape: 'continentes', land: 0.45, warmth: 0, popCap: 1200 }, []), true); if (last) await this.broken(last.id); else { this.openDialog(newWorldHtml(false)); raceSync(); } }
    this.last = performance.now(); requestAnimationFrame(this.frame);
  }

  /** Cambia de mundo. `preview`: es sólo el fondo del diálogo inicial y no debe guardarse. */
  private preview = false; private cn = '';
  private use(sim: Sim, preview = false, world = newWorld()): void {
    this.world = world; this.guard.reset(); this.showCrash();
    const old = this.r as Renderer | undefined; this.preview = preview; this.sim = sim; this.r = new Renderer($<HTMLCanvasElement>('#map'), sim);
    if (old) { this.r.layer = old.layer; this.r.night = old.night; this.r.labels = old.labels; this.r.weather = old.weather; this.r.bonds = old.bonds; this.r.everyone = old.everyone; this.r.forms = old.forms; }
    this.mini.reset(); this.acc = 0; this.follow = 0; this.asking = null; this.hov.clear(); for (const w of [this.wins[1], this.wins[0]]) { this.w = w; this.show(null); } this.seen = sim.st.events.length; this.seenNews = sim.st.press.news.length; this.pending = []; this.missed = 0; $('#feed').textContent = ''; this.savedAt = performance.now();
    const s = sim.livingSetts().sort((a, b) => b.pop - a.pop)[0] ?? sim.st.people[0]; if (s) this.r.cam.centerTile(s.x, s.y, innerWidth < 700 ? 2.2 : 3); else this.r.cam.centerTile(sim.w.w / 2, sim.w.h / 2, this.r.cam.minZ * 1.3);
    this.r.detail = prefs.detail; this.play.reset(); this.refresh(true);
  }

  // ------------------------------------------------------------------ bucle
  // Con un diálogo abierto el tiempo se detiene.
  private frame = (now: number): void => {
    requestAnimationFrame(this.frame); // Se pide primero: falle lo que falle, el cuadro siguiente llega.
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; let days = 0, live = false;
    beat([['simulación', () => { [days, live] = this.live(dt); }], ['pantalla', () => this.scene(dt, now, days, live)], ['pantalla', () => this.chores(now)]], this.fail);
  };
  /** La parte del mundo: días pendientes y órdenes. Devuelve los días por segundo y si el tiempo corre. */
  private live(dt: number): [number, boolean] {
    const { sim } = this, rate = this.paused ? 0 : this.play.tense ? Math.min(RATE * this.speed, 2.5) : RATE * this.speed; let live = false;
    if (rate && !this.preview && !$<HTMLDialogElement>('#dlg').open) { this.acc = Math.min(this.acc + dt * rate, 12); this.simulate(dt * rate); live = true; }
    sim.flush(); return [rate, live];
  }
  private scene(dt: number, now: number, rate: number, live: boolean): void {
    const { sim, r } = this; r.time(dt, live ? dt * rate : 0, this.acc); this.input.update(dt); this.pace();
    if (this.follow) { const p = sim.person(this.follow); if (!p) { if (this.follow !== this.play.id) this.toast('Murió la persona que seguías.'); this.follow = 0; } else this.chase(r, p, dt); } else this.lead = null;
    this.play.frame(); this.aimTick(now); this.hov.tick(now); r.draw(dt, now, live ? rate : 0); if (prefs.mini) this.mini.draw(r, now);
  }
  private chores(now: number): void {
    if (now > this.nextUi) { this.nextUi = now + REFRESH_MS; this.refresh(false); this.play.tick(); }
    this.pumpFeed(now);
    if (now - this.savedAt > AUTOSAVE_MS) void this.autosave();
  }
  /** Algo falló: se anota, se avisa una vez y, si se repite, se pausa. */
  private fail = (where: Where, e: unknown): void => {
    console.error(e); const g = this.guard, v = g.report(where, e, dateText(this.sim.st.tick), Date.now()); if (v === 'callar') return;
    try { localStorage.setItem(FAULTS, report(g.faults, this.about())); } catch { /* sin lugar: queda en memoria y se puede bajar */ }
    if (v === 'pausar') this.setPaused(true); this.showCrash();
  };
  private about(): string { const s = this.sim.st; return `GODSIM ${CRASH_VERSION}, formato ${s.version}. Mundo «${s.name}», día ${s.tick}, ${s.people.length} habitantes. ${navigator.userAgent}`; }
  private showCrash(): void { const b = $('#crash'), h = crashHtml(this.guard, this.paused, this.canSave); b.innerHTML = h; b.hidden = !h; }

  /** Dónde estaba quien se sigue en el cuadro anterior. */ private lead: { id: number; x: number; y: number } | null = null;
  /** La cámara va clavada a quien sigue; lo que le falte para centrarlo se achica de a poco. */
  private chase(r: Renderer, p: { id: number; x: number; y: number }, dt: number): void {
    const c = r.cam, at = r.spot(p.id) ?? { x: (p.x + 0.5) * TS, y: (p.y + 0.5) * TS }, y = at.y + (this.play.on ? Math.round(this.shade) / c.z : 0), was = this.lead?.id === p.id && Math.hypot(this.lead.x - at.x, this.lead.y - y) < 3 * TS ? this.lead : { x: at.x, y };
    const k = Math.exp(-dt * 5); let dx = (c.x - was.x) * k, dy = (c.y - was.y) * k; if (Math.abs(dx) * c.z < 0.5) dx = 0; if (Math.abs(dy) * c.z < 0.5) dy = 0; c.x = at.x + dx; c.y = y + dy; this.lead = { id: p.id, x: at.x, y }; c.clamp();
  }
  /**
   * Reparte los días pendientes entre cuadros. Si un día cuesta mucho, cada cuadro hace sólo la parte
   * que le toca, para que la imagen no se trabe; si ni así alcanza, baja la velocidad real.
   */
  /** Rumbo de la cruceta táctil. */ private pad: [number, number] = [0, 0];
  private cost = 1; private spent = 0;
  private simulate(days: number): void {
    const { sim } = this, t0 = performance.now(), room = Math.max(10, Math.min(BUDGET, 34 - this.r.ms)), share = this.acc > 2 ? room : Math.min(room, Math.max(4, this.cost * days * 1.3));
    while (this.acc >= 1) {
      const t = performance.now(), left = share - (t - t0); if (left <= 0) break;
      const done = sim.advance(left); this.spent += performance.now() - t; if (!done) break;
      this.cost += (this.spent - this.cost) * 0.2; this.spent = 0; this.acc--; this.r.sync();
    }
    if (performance.now() - t0 >= room) this.acc = Math.min(this.acc, 2.5);
  }

  private async autosave(): Promise<void> {
    if (this.preview || this.saving || !this.canSave || this.guard.tainted) return; try { this.sim.finish(); } catch (e) { this.fail('simulación', e); return; } this.saving = true; this.savedAt = performance.now();
    try { await store.autosave(this.sim, this.world, this.bad); } catch { this.canSave = false; this.toast('No se pudo guardar automáticamente. Exportá la partida desde Partidas.'); }
    this.saving = false; this.savedAt = performance.now();
  }

  // --------------------------------------------------------------- interfaz
  private buildChrome(): void {
    $('#speed').innerHTML = `<button id="pause" data-act="pause">Pausa</button>${SPEEDS.map((s) => `<button data-speed="${s}">×${String(s).replace('.', ',')}</button>`).join('')}`;
this.group = 'mundo'; this.apply();
  }
  /** Aplica las preferencias a lo que hay en pantalla. */
  private apply(): void {
    const d = document.documentElement, b = document.body; d.style.setProperty('--ui', String(prefs.scale)); b.dataset.mode = prefs.mode; b.dataset.feed = prefs.feed; $('#mini').hidden = !prefs.mini; $('#counts').hidden = !prefs.counts;
    this.drawBar(); for (const w of this.wins) w.html = ''; if (this.sim) { this.docks(); this.each(() => this.drawBody(true)); }
    if (this.r) this.r.detail = prefs.detail;
  }
  /** Se pidió ver la bandeja aunque haya un poder en la mano o, en pantallas chicas, una ficha abierta. */
  private wide = false;
  /** ¿Se ve la bandeja? Con un poder en la mano se achica a una línea, y en el celular le deja lugar a la ficha. */
  private get trayOn(): boolean { return prefs.open && !!this.group && (this.wide || !((this.tool && prefs.shrink) || (innerWidth <= 980 && this.wins.some((w) => w.view && !w.min)))); }
  private drawBar(): void {
    const bar = $('#bar'), t = $('#tray'), was = bar.contains(document.activeElement) ? mark(document.activeElement) : '', at = (q: string) => $(q, t)?.scrollLeft ?? 0, [a, b] = [at('.reel'), at('.subs')];
    $('#groups').innerHTML = tabsHtml(); t.innerHTML = trayHtml(this.group); this.fitBar(); const reel = $('.reel', t), subs = $('.subs', t); if (reel) reel.scrollLeft = a; if (subs) { subs.scrollLeft = b; const on = $('[aria-pressed=true]', subs); if (on && (on.offsetLeft < subs.scrollLeft || on.offsetLeft + on.offsetWidth > subs.scrollLeft + subs.clientWidth)) subs.scrollLeft = on.offsetLeft - 40; }
    const g = $('#groups'), tab = $(`[data-group="${this.group}"]`, g); if (tab && g.scrollWidth > g.clientWidth + 2) { const l = tab.offsetLeft - g.offsetLeft, r = l + tab.offsetWidth + 50; if (l < g.scrollLeft) g.scrollLeft = l; else if (r > g.scrollLeft + g.clientWidth) g.scrollLeft = r - g.clientWidth; }
    edges(t); if (was) document.querySelector<HTMLElement>(`#bar ${was}`)?.focus({ preventScroll: true }); if (this.sim) this.marks();
  }
  /** Reparte la barra entre pestañas, bandeja y línea del poder, según lo que haya en la mano y el ancho. */
  private fitBar(): void {
    const on = this.trayOn, line = !!this.tool && !on && !this.play.on, h = $('#hint'), s = worksOf(this.group, line ? this.tool!.id : ''), o = $('#opts'), fold = $('#groups .foldbar'); $('#tray').hidden = !on; h.classList.toggle('line', line); $('#hint-more').hidden = !line; $('#hint-opts').hidden = !line || !s;
    if (!s || !(on || line)) OPEN.opts = false; o.hidden = !OPEN.opts; if (OPEN.opts) o.innerHTML = optsHtml(s!); document.querySelectorAll('.optb').forEach((b) => b.setAttribute('aria-expanded', String(OPEN.opts)));
    if (fold) { fold.textContent = on ? '▼' : '▲'; fold.setAttribute('aria-label', on ? 'Plegar la barra' : 'Abrir la barra'); fold.setAttribute('aria-expanded', String(on)); } document.querySelectorAll<HTMLElement>('#groups [data-group]').forEach((b) => b.setAttribute('aria-expanded', String(on && b.dataset.group === this.group)));
    shorten($('#groups'), innerWidth / prefs.scale - 12); edges($('#tray'));
  }
  /** Abre o pliega la bandeja. Con un poder en la mano, plegarla deja la línea del poder. */
  private toggleTray(on = !this.trayOn): void { this.wide = on; if (on) { prefs.open = true; if (this.tool) this.showHome(this.tool.id); } else if (!(this.tool && prefs.shrink)) prefs.open = false; keep(); this.drawBar(); this.hint(); }
  /** El menú de arriba: mundo nuevo, partidas, ajustes y ayuda. */
  private system(on = $('#sysmenu').hidden): void { const m = $('#sysmenu'), b = $('#sys'); if (on) { m.innerHTML = systemHtml(); const r = b.getBoundingClientRect(), u = prefs.scale; m.hidden = false; m.style.top = `${(r.bottom + 6) / u}px`; m.style.left = `${Math.max(6, Math.min(r.left, innerWidth - m.offsetWidth * u - 6)) / u}px`; $('button', m).focus({ preventScroll: true }); } else { if (!m.hidden && m.contains(document.activeElement)) b.focus({ preventScroll: true }); m.hidden = true; } b.setAttribute('aria-expanded', String(on)); }
  private marks(): void {
    const on = (q: string, f: (b: HTMLElement) => boolean) => document.querySelectorAll<HTMLElement>(q).forEach((b) => b.setAttribute('aria-pressed', String(f(b))));
    on('[data-speed]', (b) => !this.paused && +b.dataset.speed! === this.speed); on('#pause', () => this.paused); $('#pause').textContent = this.paused ? 'Seguir' : 'Pausa';
    on('[data-group]', (b) => b.dataset.group === this.group); on('[data-tool]', (b) => b.dataset.tool === this.tool?.id); on('[data-panel]', (b) => this.wins.some((w) => !!w.view && 'panel' in w.view && w.view.panel === b.dataset.panel)); on('[data-layer]', (b) => b.dataset.layer === this.r.layer); on('[data-toggle]', (b) => this.r[b.dataset.toggle as 'labels']);
    document.body.classList.toggle('armed', !!this.tool || this.play.aiming); on('#star', () => !!this.tool && prefs.fav.includes(this.tool.id)); this.drawLegend();
  }
  // ----------------------------------------------------------- resúmenes
  /** Desde cuándo se avanza rápido, y qué hora y qué día eran al dejar la ventana. */ private fast = -1; private left: [number, number] = [0, 0];
  private recap(r: Recap | null): void { const el = $('#recap'); el.hidden = !r || !r.points.length; if (r && !el.hidden) { el.innerHTML = recapHtml(this.sim, r); el.setAttribute('aria-label', r.title); el.scrollTop = 0; } }
  /** Al bajar la velocidad después de diez años rápidos, cuenta qué cambió. */
  private pace(): void { const t = this.sim.tick, quick = !this.paused && this.speed >= 10 && !this.preview; if (quick) { if (this.fast < 0) { this.fast = t; this.recap(null); } } else if (this.fast >= 0) { const from = this.fast; this.fast = -1; if (t - from >= TPY * 10 && !this.play.on) this.recap(meanwhile(this.sim, from)); } }
  private away(): void { if (document.hidden) { this.left = [Date.now(), this.sim.tick]; return; } const [ms, t] = this.left; if (!ms || this.preview || this.play.on) return; if (this.sim.tick - t >= TPY) this.recap(meanwhile(this.sim, t)); else if (Date.now() - ms > 10 * 60_000) this.recap(soFar(this.sim)); }
  /** Bandeja: cuántas novedades hay sin leer. */
  private pend(): void { const n = this.preview || this.play.on || (innerWidth <= 980 && this.wins.some((w) => w.view)) ? 0 : news(this.sim), b = $('#pend'); b.hidden = !n; if (!n) return; const t = `Historias: ${n} ${n === 1 ? 'novedad' : 'novedades'}`; if (b.textContent !== t) b.textContent = t; const m = $('#mini').getBoundingClientRect(), top = `${Math.round(m.height ? m.bottom + 8 : $('#top').getBoundingClientRect().bottom + 12)}px`; if (b.style.top !== top) b.style.top = top; }
  private readTales(): void { const T = this.sim.st.tales; this.ps.tales.fresh = Object.fromEntries([...T.open, ...T.done].map((t) => [t.id, t.read])); this.quiet({ k: 'relato', op: 'leer', id: 0 }); }
  private setPaused(p: boolean): void { this.paused = p; if (!p) this.guard.resume(); this.marks(); }

  /** Abre una pestaña de la barra; tocar la que está abierta la pliega. No suelta lo que haya en la mano. */
  private setGroup(id: string, toggle = true): void {
    if (toggle && this.group === id && this.trayOn) { this.toggleTray(false); return; } if (id) prefs.open = this.wide = true; this.group = id || this.group; OPEN.all = OPEN.opts = false; keep(); this.drawBar(); const r = $('#tray .reel'); if (r) { r.scrollLeft = 0; edges($('#tray')); } this.hint();
  }
  /** Abre la categoría y la subcategoría donde vive un poder. */
  private showHome(id: string): void { const h = homeOf(id); if (!h || document.querySelector(`#tray [data-tool="${id}"]`)) return; this.group = h[0].id; OPEN.sub[h[0].id] = h[1].id; this.drawBar(); }
  private setTool(id: string, first = 0): void {
    const same = this.tool?.id === id && !first; this.drop(); if (same) return; const t = toolById(id); if (!t) return; this.wide = OPEN.opts = false; if (this.view && this.covers(this.w)) this.show(null); this.tool = t; this.follow = 0; if (first) this.picked = [first]; this.setRadius(t.radius); const { r } = this; used(prefs, id);
    this.showHome(id); keep();
    if (t.layer) { this.wasLayer = r.layer; r.layer = t.layer; if (t.layer === 'politica') { this.wasBonds = r.bonds; r.bonds = true; } } this.hov.clear(); this.hint(); this.marks();
  }
  private drop(): void {
    const { r } = this; if (this.tool) this.prev = this.tool.id; this.answer(false); if (this.wasLayer) { if (this.tool?.layer === 'politica') r.bonds = this.wasBonds; r.layer = this.wasLayer; this.wasLayer = null; } this.release(); this.tool = null; this.wide = false; this.picked = []; r.brush = null; r.from = null; r.aims = []; this.aimed = ''; this.hov.label(''); this.hint(); this.marks();
  }

  // ------------------------------------------------------- antes de actuar
  /** Mientras hay un poder en la mano: qué pasaría acá, por qué no se puede y dónde sí. */
  private nextAim = 0;
  private aimTick(now: number): void {
    const { tool: t, r, sim, point: q } = this; if (!t || this.asking) return; if (now > this.nextAim) { this.nextAim = now + 700; r.aims = targets(sim, t, this.picked); this.aimed = ''; }
    if (!q || !r.brush) { this.hov.label(''); return; } const [x, y] = r.cam.toTile(q.sx, q.sy), key = `${x},${y},${this.radius},${this.picked.length},${t.steps ? Math.round(q.sx / 6) + ',' + Math.round(q.sy / 6) : ''}`; if (key === this.aimed) return; this.aimed = key;
    if (this.held) { this.hov.label(''); return; } const f = forecast(sim, t, this.picked, x, y, t.radius ? this.radius : 0, r.pick(q.sx, q.sy), this.input.painting); r.brush.no = !!f.no; r.brush.tint = t.swatch; const text = this.say(f); this.hov.label(text ? `<b>${f.no ? 'Acá no se puede' : esc(f.on || t.name)}</b><span>${esc(text)}</span>` : f.on ? `<b>${esc(f.on)}</b>` : '', !!f.no);
  }
  private say(f: Forecast): string { const n = inside(f); return f.no || (n ? `Adentro hay ${n}.` : ''); }
  /** Pregunta antes de algo grave. Tocar otra vez el mismo lugar, o Enter, confirma. */
  private ask(what: string, text: string, x: number, y: number, go: () => void): void { this.asking = { x, y, go }; this.hov.label(''); const a = $('#ask'); a.innerHTML = `<p><b>¿${esc(what)} acá?</b><span>${esc(text)}</span></p><button data-act="yes" class="go">Confirmar</button><button data-act="no">Cancelar</button><button data-act="never">No preguntar más</button>`; a.hidden = false; this.hint(); }
  private answer(yes: boolean): void { const q = this.asking; if (!q) return; this.asking = null; $('#ask').hidden = true; if (yes) q.go(); this.hint(); }

  /** Renglón sobre la barra: qué herramienta hay en la mano y qué falta señalar, o qué hace la que está bajo el puntero. */
  private hint(over?: HTMLElement): void {
    const h = $('#hint'), t = this.tool, img = $<HTMLImageElement>('#hint-img'), size = $('#size'); this.fitBar(); const line = h.classList.contains('line'); if (line) over = undefined; h.hidden = (!!this.asking && !line) || (!t && !over); $('#star').hidden = !!over || !t; h.classList.toggle('over', !!over); if (h.hidden) return;
    const src = over ? $<HTMLImageElement>('img', over)?.src : t!.swatch ? '' : t!.icon(); img.hidden = !src; if (src) img.src = src; $('#hint-name').textContent = over ? over.dataset.name ?? over.textContent : t!.name; size.hidden = !!over || !t!.radius;
    const st = t?.steps, from = st && this.picked.length ? aimName(this.sim, st[0].aim, this.picked[0]) : ''; $('#hint-text').textContent = over ? over.dataset.tip! : st ? `${from ? from + '. ' : t!.desc + ' '}${st[this.picked.length].ask}` : t!.desc;
    this.r.from = st && this.picked.length ? aimSpot(this.sim, st[0].aim, this.picked[0]) : null;
  }
  private setRadius(r: number): void { this.radius = Math.max(0, Math.min(24, r)); const s = $('#size'); $<HTMLInputElement>('input', s).value = String(this.radius); $('output', s).textContent = String(this.radius); if (this.r.brush) this.r.brush.r = this.radius; }

  /** Muestra algo en la ventana libre, o cierra la que se está usando. `x`: dónde se tocó, de 0 a 1 del ancho. */
  private show(v: View | null, push = true, x = -1): void {
    if (!v) { Object.assign(this.w, { stack: [], view: null, pin: false, min: false }); this.paint(); return; }
    this.free(); const w = this.w, o = this.other; if (w.view && push) w.push(); this.wide = false; if (!w.view) { w.dock = freeDock(homeDock(v), o.view ? o.dock : null, x); w.editing = false; } if (!('target' in v && w.target && v.target.kind === w.target.kind && v.target.id === w.target.id)) w.inter = false; w.view = v; w.min = false; this.paint();
  }
  private get other(): Win { return this.wins.find((q) => q !== this.w)!; }
  /** Lo nuevo no pisa a la ventana fijada. */
  private free(): void { if (this.w.pin) this.w = this.other; }
  /** ¿Esa ventana tapa el mapa? */
  private covers(w: Win): boolean { return !!w.view && !w.min && (w.dock === 'centro' || innerWidth <= 980); }
  private each(f: () => void): void { const was = this.w; for (const w of this.wins) if (w.view) { this.w = w; f(); } this.w = was; }
  /** Cierra todo menos lo fijado. */
  private shut(): void { const was = this.w; for (const w of this.wins) if (w.view && !w.pin) { this.w = w; this.show(null); } this.w = was; }
  private paint(): void {
    const w = this.w, v = w.view; this.html = ''; if (v && this.tool && this.covers(w)) this.drop(); this.docks(); w.part('back').hidden = !this.stack.length; w.part('spot').hidden = !v || !('target' in v) || ['religion', 'cultura', 'org', 'hecho', 'medio'].includes(v.target.kind);
    const pn = v && 'panel' in v ? PANELS.find((p) => p[0] === v.panel) : null; const tg = v && 'target' in v ? KIND[v.target.kind] : null; w.part('title').innerHTML = pn ? ico(panelIcon(pn[0])) + pn[1] : tg ? ico(tg[0]) + tg[1] : ''; this.hint();
    this.r.selected = v && 'target' in v && !LOOSE.has(v.target.kind) ? (v.target as Pick) : null; this.r.host = v && 'target' in v ? (v.target.kind === 'hueste' ? v.target.id : v.target.kind === 'unidad' ? this.sim.units.get(v.target.id)?.army ?? 0 : 0) : 0;
    if (pn?.[0] === 'historias') this.readTales(); this.unfocus(); this.drawControls(); this.drawBody(true); w.body.scrollTop = 0; this.marks();
  }
  /** Coloca las ventanas y avisa al resto de la pantalla qué lados quedan ocupados. */
  private docks(): void { for (const w of this.wins) w.settle(); for (const d of ['izquierda', 'centro', 'derecha'] as Dock[]) document.body.classList.toggle(`on-${d}`, this.wins.some((w) => w.view && (!w.min || d !== 'centro') && w.dock === d)); document.body.classList.toggle('low', this.wins.some((w) => w.view && w.min && w.dock === 'centro')); document.body.classList.toggle('tight', innerWidth > 980 && innerWidth / prefs.scale < 1180); document.body.classList.toggle('sided', this.wins.some((w) => this.covers(w))); this.fitBar(); }
  private dockTo(w: Win, d: Dock): void { const o = this.wins.find((q) => q !== w)!; if (o.view && o.dock === d) o.dock = w.dock; w.dock = d; if (w.view) prefs['panel' in w.view ? 'board' : 'sheet'] = d; keep(); this.docks(); this.each(() => this.drawBody(true)); }
  private back(): void { const top = this.w.pop(); if (top === null) return; this.paint(); this.w.body.scrollTop = top; }
  /** Hueco del mapa que no tapan las barras ni las ventanas. */
  private box(): { l: number; t: number; r: number; b: number } {
    const q = { l: 6, t: $('#top').getBoundingClientRect().bottom + 14, r: innerWidth - 6, b: $('#bar').getBoundingClientRect().top - 6 }; for (const w of this.wins) if (w.view && !w.min && !this.covers(w)) { const e = w.el.getBoundingClientRect(); if (w.dock === 'izquierda') q.l = Math.max(q.l, e.right + 6); else q.r = Math.min(q.r, e.left - 6); } return q;
  }
  private drawControls(): void { this.kings = this.sim.livingKings().map((k) => k.id).join(); this.w.part('controls').innerHTML = this.view && 'panel' in this.view ? controls(this.sim, this.view.panel, this.ps) : ''; }
  /** Al cambiar de contenido el foco no debe caer en un campo ajeno: además frenaría el refresco. */
  private unfocus(): void { const f = document.activeElement as HTMLElement | null; if (f && this.w.body.contains(f)) f.blur(); }
  /** Lo que hay a la vista, si se puede editar. */
  private target(): { what: EditTarget; id: number } | null { const t = this.view && 'target' in this.view ? this.view.target : null, what = t && editable(this.sim, t); return t && what ? { what, id: t.id } : null; }
  /** Las fichas usan dos columnas; lo que se lee de corrido va en una sola. */
  private layout(on: boolean): string {
    const v = this.view!; if ('panel' in v) return v.panel === 'datos' || v.panel === 'tecnica' || v.panel === 'credos' || v.panel === 'culturas' ? 'cols' : v.panel === 'cronica' ? (this.ps.news.tab === 'libros' ? 'read plain-sheet' : 'press plain-sheet') : ''; const k = v.target.kind;
    if (on) return 'cols'; if (sheeted(k)) return 'plain-sheet'; if (k === 'cultura') return 'cols'; return 'read';
  }
  private drawBody(force: boolean): void {
    if (!this.view || this.w.min) return; const b = this.w.body, ed = this.target(), on = this.editing && !!ed, eb = this.w.part('edit'); eb.hidden = !ed; eb.setAttribute('aria-pressed', String(on)); if (!force && (this.holding || (b.contains(document.activeElement) && !!document.activeElement?.matches('select, input:not([type=range])')) || !!getSelection()?.toString() || b.querySelector('figure:hover'))) return;
    const h = polish('panel' in this.view ? panel(this.sim, this.view.panel, this.ps) : on ? editView(this.sim, ed.what, ed.id) : inspect(this.sim, this.view.target, this.tab, this.law, this.ptab, { menu: this.w.inter, brief: prefs.mode === 'basico' })); if (h === this.html) return; this.html = h; this.stars();
    const top = b.scrollTop, f = document.activeElement, all = 'button, input, select', i = f && b.contains(f) ? [...b.querySelectorAll<HTMLElement>(all)].indexOf(f as HTMLElement) : -1; b.innerHTML = `<div class="${this.layout(on)}">${h}</div>`; for (const d of b.querySelectorAll<HTMLDetailsElement>('details[data-key]')) d.open = this.w.folds.get(d.dataset.key!) ?? d.open; b.scrollTop = top; const pt = b.querySelector<HTMLElement>('.ptabs'), pq = pt?.querySelector<HTMLElement>('[aria-pressed=true]'); if (pt && pq) pt.scrollLeft = pq.offsetLeft - pt.offsetLeft - 60; if (i >= 0) b.querySelectorAll<HTMLElement>(all)[i]?.focus({ preventScroll: true });
  }
  /** La estrella de la ficha que está a la vista. */
  private stars(): void { const w = this.w, t = this.view && 'target' in this.view ? this.view.target : null, e = w.part('controls'); if (!t || !canFav(t.kind)) return; const h = favButton(this.sim, t.kind, t.id); if (e.innerHTML !== h) e.innerHTML = h; }
  private favIt(v: string): void {
    const [k, n] = v.split(':'), id = +n; if (!canFav(k)) return; const on = !favOf(this.sim, k, id); this.sim.send({ k: 'favorito', f: k, id, on }); this.sim.flush(); const f = favOf(this.sim, k, id); if (f?.end) this.gone.add(k + id); this.toast(on ? `${f?.name ?? ''} queda en Favoritos.` : 'Ya no está en Favoritos.'); this.each(() => { this.html = ''; this.drawBody(true); });
  }
  /** Avisa cuando un favorito muere o cae. */
  private gone = new Set<string>();
  private farewells(): void { for (const f of this.sim.st.favs) if (f.end && !this.gone.has(f.k + f.id)) { this.gone.add(f.k + f.id); this.toast(`★ ${farewell(f)}`); } }
  private refresh(force: boolean): void {
    const { sim } = this, st = sim.st; $('#wname').textContent = st.name; $('#date').textContent = dateText(sim.tick); $('#season').textContent = `. ${SEASONS[seasonOf(sim.tick)]}`;
    const wars = st.wars.filter((w) => !w.end).length; const cn = ([['Habitantes', 'poblacion', st.people.length, 'personas'], ['Ciudades', 'ciudades', sim.livingSetts().length, 'ciudades'], ['Reinos', 'reinos', sim.livingKings().length, 'reinos'], ['Guerras', 'guerras', wars, 'guerras'], ['Animales', 'animal', st.animals.length, 'datos']] as [string, string, number, PanelId][]).map(([k, i, v, p]) => `<button class="lk" title="${k}" data-panel="${p}">${ico(i)}<dt>${k}</dt><dd>${v}</dd></button>`).join(''); if (cn !== this.cn) $('#counts').innerHTML = this.cn = cn;
    this.each(() => { if (this.view && 'panel' in this.view && !this.w.part('controls').contains(document.activeElement) && this.kings !== sim.livingKings().map((k) => k.id).join()) this.drawControls(); }); this.drawLegend();
    const mo = this.view && this.editing && this.target() ? 'Edición' : this.play.on ? 'Control' : this.tool ? 'Divino' : 'Normal'; const me = $('#mode'); if (me.textContent !== mo) { me.textContent = mo; me.dataset.m = mo; me.title = { Normal: 'Mirás el mundo; nada cambia hasta que toques un poder.', Control: 'Manejás a una persona con sus propias fuerzas.', 'Edición': 'Cambiás valores a mano, sin pasar por las reglas de la vida.', Divino: 'Tenés un poder en la mano: actúa donde toques.' }[mo]!; }
    this.each(() => this.drawBody(force)); this.farewells(); this.pend();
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
    const kind = `${e.type}:${e.set}:${e.k.join()}`, twin = [...f.querySelectorAll<HTMLElement>('.note[data-kind]')].find((q) => q.dataset.kind === kind); let again = 1; if (twin) { again = +(twin.dataset.n ?? 1) + 1; twin.remove(); } if (lv > 1) this.mark(e);
    const to = [e.set && sim.sett(e.set) ? `<button class="lk" data-spot="1" data-go="asentamiento:${e.set}">${esc(sim.sett(e.set)!.name)}</button>` : '', ...e.k.filter((k) => !sim.king(k)?.dead && sim.king(k)).slice(0, 2).map((k) => `<button class="lk" data-spot="1" data-go="reino:${k}">${esc(sim.king(k)!.name)}</button>`), ...e.who.filter((p) => sim.person(p)).slice(0, 1).map((p) => `<button class="lk" data-spot="1" data-go="persona:${p}">${esc(fullName(sim.person(p)!))}</button>`)].filter(Boolean), cat = CATS[catOf(e)];
    const d = document.createElement('div'); d.className = `note l${lv} c-${catOf(e)}`; d.dataset.kind = kind; d.dataset.n = String(again); d.innerHTML = `<button class="lk say" data-ev="${e.id}">${lv === 4 ? '<em>Edición extraordinaria</em>' : lv === 3 ? '<em>Importante</em>' : ''}<time>Año ${yearOf(e.t)}</time>${ico(cat[1])}<small>${cat[0]}${again > 1 ? ` ×${again}` : ''}</small>${lv > 2 ? `<b>${esc(headline(sim, e))}</b>` : ''}<span>${esc(e.s)}</span></button>${lv > 1 && (to.length || e.x >= 0) ? `<nav>${e.x >= 0 ? `<button class="lk" data-see="${e.id}">Ver dónde</button>` : ''}${to.join('')}</nav>` : ''}<button class="x" data-act="hush" aria-label="Descartar">×</button>`; f.insertBefore(d, more?.isConnected ? more : null); const l = [...f.querySelectorAll('.note:not(.rest)')]; if (l.length > 3) l[0].remove(); const away = (ms: number) => window.setTimeout(() => { if (d.matches(':hover, :focus-within')) away(3000); else d.remove(); }, ms); away(lv === 4 ? 16000 : lv === 3 ? 12000 : 8000);
  }
  /** Leer, guardar o ajustar la crónica: una orden que no cambia el mundo ni dispara avisos. */
  private quiet(c: Parameters<Sim['send']>[0]): void { this.sim.send(c); this.sim.flush(); this.html = ''; }
  private openEvent(id: number): void { this.quiet({ k: 'prensa', op: 'leer', id }); this.show({ target: { kind: 'hecho', id } }); }
  private press(v: string): void {
    const [a, x, y] = v.split(':'), u = this.ps.news; const redo = () => { this.unfocus(); this.drawControls(); this.drawBody(true); };
    switch (a) {
      case 'open': this.missed = 0; $('#feed .rest')?.remove(); this.free(); this.stack = []; this.view = null; u.tab = 'portada'; this.show({ panel: 'cronica' }); break; case 'tab': { const at = openNews(u, x); u.limit = 40; redo(); this.steady(`tab:${u.tab}`); if (at) this.w.body.querySelector(`[data-part="${at}"]`)?.scrollIntoView({ block: 'start' }); break; } case 'list': u.list = u.list === 'rumores' ? 'hechos' : 'rumores'; u.limit = 40; redo(); break; case 'hist': u.hist = x as 'linea'; u.limit = 40; redo(); break; case 'more': u.more = !u.more; redo(); break; case 'limit': u.limit += 60; this.drawBody(true); break; case 'span': u.span = +x as 12; this.drawBody(true); break;
      case 'vol': u.book = x as 'hechos'; redo(); break; case 'book': u.shelf = y ? `${x}:${y}` : 'mundo'; u.tab = 'libros'; if (this.view && 'panel' in this.view && this.view.panel === 'cronica') redo(); else this.show({ panel: 'cronica' }); this.w.body.scrollTop = 0; break;
      case 'fav': if (x) { this.quiet({ k: 'prensa', op: 'guardar', id: +x }); this.drawBody(true); } else { u.q.fav = !u.q.fav; redo(); } break; case 'seen': this.quiet({ k: 'prensa', op: 'visto', id: 0 }); this.missed = 0; this.drawBody(true); break; case 'eye': this.quiet({ k: 'prensa', op: 'ojos', id: +x }); this.drawBody(true); break;
      case 'note': this.quiet(x === 'off' ? { k: 'aviso', f: 'off', v: y } : { k: 'aviso', f: x as 'min', v: +y }); if (x === 'todo') this.drawControls(); this.drawBody(true); this.redoConfig(); break; case 'gag': this.order({ k: 'prensa', op: 'callar', id: +x }); this.html = ''; this.drawBody(true); break;
      case 'tales': this.ps.tales.tab = x === 'fe' ? 'fe' : 'historias'; this.recap(null); if (this.view && 'panel' in this.view && this.view.panel === 'historias') redo(); else this.show({ panel: 'historias' }); break;
      case 'recap': this.recap(null); if (x) { this.ps.tales.tab = 'historias'; this.show({ panel: 'historias' }); const c = this.w.body.querySelector<HTMLElement>(`[data-key="tale-${x}"], #tale-${x}`); if (c instanceof HTMLDetailsElement) c.open = true; c?.scrollIntoView({ block: 'start' }); } break;
      case 'tale': { const T = this.sim.st.tales, n = T.n; this.quiet({ k: 'relato', op: x as 'fijar', id: +y }); if (x === 'otra') this.toast(T.n > n ? `Nueva historia: ${T.open.at(-1)!.title}.` : 'Ahora no hay otra historia que valga la pena.'); this.drawBody(true); break; }
      case 'at': { const [ax, ay] = x.split(','); this.reveal(+ax, +ay); break; }
      case 'laws': this.go(`reino:${x}:normas`); break; case 'gov': this.go(`reino:${x}:regimen`); break; case 'court': this.go(`reino:${x}:juicios`); break; case 'eco': this.go(`asentamiento:${x}:reservas`); break;
    }
  }
  private toastT = 0;
  private toast(s: string): void { const t = $('#toast'); t.textContent = s; t.hidden = false; clearTimeout(this.toastT); this.toastT = window.setTimeout(() => (t.hidden = true), 3800); }

  // ---------------------------------------------------------------- diálogos
  private openDialog(html: string): void { const d = $<HTMLDialogElement>('#dlg'); d.innerHTML = polish(html); if (!d.open) d.showModal(); }
  private closeDialog(): void { if (this.preview) return; this.waiting = this.refused = ''; $<HTMLDialogElement>('#dlg').close(); this.armed = ''; }
  /** Si el menú de ajustes está abierto, se vuelve a dibujar con lo que se acaba de cambiar. */
  private refused = ''; private redoConfig(): void { const d = $<HTMLDialogElement>('#dlg'); if (d.open && d.querySelector('[data-id^="note:todo"]')) { const at = [...d.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement); const top = d.scrollTop; d.innerHTML = configHtml(this.sim, this.r, this.waiting, this.refused); d.scrollTop = top; d.querySelectorAll('button')[at]?.focus({ preventScroll: true }); } }
  private async openSaves(): Promise<void> { try { this.slots = await store.list(); } catch { this.slots = null; } this.openDialog(savesHtml(this.slots, this.armed)); }
  private async busy<T>(f: () => T | Promise<T>): Promise<T | null> {
    $('#busy').hidden = false; await new Promise((ok) => setTimeout(ok, 40));
    try { return await f(); } catch (e) { this.toast(e instanceof Error ? e.message : 'Algo falló.'); return null; } finally { $('#busy').hidden = true; this.last = performance.now(); }
  }
  private async create(o: NewWorld): Promise<void> {
    const { species, how, lone, god, ...g } = o, sim = await this.busy(() => genesis(g, species, how)); if (!sim) return; sim.send({ k: 'dios', v: god }); sim.flush(); if (lone) { sim.send({ k: 'norma', id: 'colonias', on: false }); sim.flush(); } this.use(sim); this.closeDialog(); this.setPaused(false); void this.autosave();
    if (species.length && sim.st.people.length < (how.civs ?? 0) * 10) this.toast('Alguno de los pueblos no encontró dónde vivir. Podés soltarlo a mano desde Vida.'); else if (!species.length) { this.setGroup('vida', false); this.toast('El mundo está vacío. Soltá un pueblo donde quieras.'); }
  }
  /** Abre algo guardado. Volver a una copia vieja abre una rama aparte, para no pisar lo que vino después. */
  private async openSave(id: string): Promise<void> {
    const l = await store.list().catch(() => [] as store.SaveMeta[]), m = l.find((q) => q.id === id); let sim: Sim | null = null; $('#busy').hidden = false; await new Promise((ok) => setTimeout(ok, 40));
    try { sim = await store.load(id); } catch { this.bad.add(id); } $('#busy').hidden = true; this.last = performance.now(); if (!sim) { await this.broken(id); return; }
    const s = sim; await this.open(async () => s, m && !branches(l, m, this.bad) ? store.worldOf(m) : undefined);
  }
  /** Una copia no abre: se ofrece la anterior. */
  private async broken(id: string): Promise<void> { const l = await store.list().catch(() => [] as store.SaveMeta[]); this.openDialog(brokenHtml(l.find((q) => q.id === id), before(l, id, this.bad))); }
  private async open(f: () => Promise<Sim>, world?: string): Promise<void> { const sim = await this.busy(f); if (!sim) return; this.use(sim, false, world); this.closeDialog(); this.setPaused(true); void this.autosave(); this.recap(soFar(sim)); }

  // ---------------------------------------------------------------- acciones
  private go(v: string): void {
    const [kind, n, at] = v.split(':'), id = +n, { sim } = this; this.show({ target: { kind, id } as Target }); if (at && sheeted(kind)) this.toPart(at);
    const s = kind === 'persona' ? sim.person(id) : kind === 'asentamiento' ? sim.setts.get(id) : kind === 'reino' ? sim.setts.get(sim.king(id)?.capital ?? 0) : kind === 'guarida' ? sim.st.lairs.find((l) => l.id === id) : kind === 'region' ? sim.st.regions.find((g) => g.id === id) : kind === 'criatura' ? sim.st.creatures.find((c) => c.id === id) : kind === 'maquina' ? sim.st.machines.find((m) => m.id === id) : kind === 'barco' ? sim.st.ships.find((q) => q.id === id) : kind === 'hueste' ? hostAt(sim, id) : kind === 'unidad' ? unitAt(sim, id) : kind === 'tile' ? { x: id % sim.w.w, y: (id / sim.w.w) | 0 } : undefined; if (s && prefs.travel) this.reveal(s.x, s.y); 
  }
  /** Lleva el mapa hasta un lugar y lo deja en el medio de lo que se ve, sin cerrar lo que se estaba leyendo. */
  private reveal(x: number, y: number): void {
    this.follow = 0; for (const w of this.wins) if (this.covers(w)) w.min = true; this.docks(); const c = this.r.cam, q = this.box(); c.centerTile(x, y, Math.max(c.z, 1.8)); c.pan((q.l + q.r) / 2 - c.vw / 2, (q.t + q.b) / 2 - c.vh / 2);
  }

  /** Va a una sección de la ficha: abre su solapa, la despliega y baja hasta ella. Entiende también los nombres de las solapas viejas. */
  private toPart(id: string): void {
    const w = this.w, k = w.target?.kind ?? '', [tab, at] = k === 'asentamiento' ? placeTown(id) : k === 'reino' ? placeKing(id) : place(id); this.unfocus(); this.editing = false; this.pickTab(k, tab); if (k === 'reino' && tab === 'leyes' && at) w.law.part = at as LawPart; if (at) w.folds.set(keyOf(at), true); this.html = ''; this.drawBody(true); const e = at ? w.body.querySelector<HTMLElement>(`[data-part="${at}"]`) : null; if (!e) { w.body.scrollTop = 0; return; } e.scrollIntoView({ block: 'start' }); e.querySelector('summary')?.focus({ preventScroll: true });
  }

  /** Pone la solapa de la ficha que se está viendo. */
  private pickTab(kind: string, tab: string): void { if (kind === 'asentamiento') this.tab = tab as TownTab; else if (kind === 'reino') this.law.tab = tab as KingTab; else this.ptab = tab as PersonTab; }
  /** Al cambiar de solapa el foco queda en su botón y, si las solapas estaban pegadas arriba, se empieza a leer desde el principio de la sección. */
  private steady(id: string): void { const b = this.w.body; b.querySelector<HTMLElement>(`.ptabs [data-id="${id}"]`)?.focus({ preventScroll: true }); const t = b.querySelector<HTMLElement>('.ptabs'), q = t?.nextElementSibling; if (t && q && q.getBoundingClientRect().top < t.getBoundingClientRect().bottom) q.scrollIntoView({ block: 'start' }); }

  private act(b: HTMLElement): void {
    const a = b.dataset.act!, id = b.dataset.id ?? '', { sim } = this, t = this.view && 'target' in this.view ? this.view.target : null, p = t?.kind === 'persona' ? sim.anyone(t.id) : undefined;
    const power = (q: 'curacion' | 'inmortalidad' | 'maldicion' | 'resurreccion') => { if (p) { sim.send({ k: 'poder', p: q, x: p.x, y: p.y, r: 0, id: p.id }); sim.flush(); this.drawBody(true); } };
    const twice = (k: string, f: () => Promise<unknown>) => { if (this.armed !== k) { this.armed = k; this.openDialog(savesHtml(this.slots, k)); return; } this.armed = ''; void f().then(() => this.openSaves(), () => this.toast('No se pudo completar.')); };
    switch (a) {
      case 'pause': this.setPaused(!this.paused); break;
      case 'new': this.openDialog(newWorldHtml(true)); raceSync(); break;
      case 'saves': this.armed = ''; void this.openSaves(); break;
      case 'config': this.waiting = this.refused = ''; this.openDialog(configHtml(sim, this.r)); break;
      case 'help': this.openDialog(helpHtml()); break;
      case 'close': this.closeDialog(); break;
      case 'races': racePack(id as Pack); break; case 'newtab': newTab(id); break;
      case 'regod': $<HTMLInputElement>('#dlg [name=god]').value = randomGod(); break;
      case 'reseed': $<HTMLInputElement>('#dlg [name=seed]').value = randomSeed(); break;
      case 'close-side': this.show(null); break; case 'pin': { const w = this.w; w.pin = !w.pin; if (w.pin) this.other.pin = false; this.docks(); if (w.pin) this.toast('Ventana fijada: lo próximo que abras va a otra.'); break; }
      case 'fold-win': this.w.min = !this.w.min; this.docks(); this.html = ''; this.drawBody(true); break;
      case 'cmp': setCompare(this.ps.cmp, id); this.drawControls(); this.html = ''; this.drawBody(true); break;
      case 'yes': this.answer(true); break; case 'no': this.answer(false); break; case 'never': prefs.ask = false; keep(); this.answer(true); this.toast('Listo. Se vuelve a encender en Ajustes.'); break;
      case 'star': if (this.tool) this.fav(this.tool.id); break; case 'find': this.finder(); break; case 'fold': this.toggleTray(); break; case 'tray': this.toggleTray(true); break; case 'sys': this.system(); break; case 'opts': OPEN.opts = !OPEN.opts; this.fitBar(); break; case 'world': prefs.world = !prefs.world; keep(); this.drawBar(); break; case 'all': OPEN.all = !OPEN.all; this.drawBar(); break; case 'hush': b.closest('.note')?.remove(); break; case 'nolayer': this.setLayer('ninguna'); break;
      case 'back': this.back(); break;
      case 'more': this.ps.limit += 200; this.drawBody(true); break;
      case 'follow': if (p) { this.follow = p.id; const c = this.r.cam; c.tz = Math.max(c.tz, 3.5); if (this.covers(this.w)) this.show(null); this.toast(`Siguiendo a ${p.name}. Mové el mapa para soltar.`); } break;
      case 'heal': power('curacion'); break; case 'immortal': power('inmortalidad'); break; case 'curse': power('maldicion'); break; case 'revive': power('resurreccion'); break;
case 'pact': { const op = id as Treaty, x = +b.dataset.a!, y = +b.dataset.b!, no = treatyLock(sim, op, sim.king(x), sim.king(y)); if (no) this.toast(no); else { this.order({ k: 'trato', op, a: x, b: y }); this.html = ''; this.drawBody(true); } break; }
      case 'arm': this.setTool(id, +b.dataset.n!); break; case 'drop': this.drop(); break;
      case 'beast': if (t?.kind === 'criatura') this.order({ k: 'bestia', id: t.id, op: id as 'curar' }); break;
      case 'spot': { const s = this.view && 'target' in this.view ? this.view.target : null; if (!s) break; const q = s.kind === 'persona' ? sim.person(s.id) ?? sim.graves.get(s.id) : s.kind === 'asentamiento' ? sim.setts.get(s.id) : s.kind === 'reino' ? sim.setts.get(sim.king(s.id)?.capital ?? 0) : s.kind === 'casa' ? sim.setts.get(sim.st.houses.find((h) => h.id === s.id)?.seat ?? 0) : s.kind === 'criatura' ? sim.st.creatures.find((c) => c.id === s.id) : s.kind === 'guarida' ? sim.st.lairs.find((l) => l.id === s.id) : s.kind === 'region' ? sim.st.regions.find((g) => g.id === s.id) : s.kind === 'org' ? sim.setts.get(sim.st.orgs.find((o) => o.id === s.id)?.set ?? 0) : s.kind === 'animal' ? sim.animals.get(s.id) : s.kind === 'edificio' ? sim.buildings.get(s.id) : s.kind === 'tile' ? { x: s.id % sim.w.w, y: (s.id / sim.w.w) | 0 } : s.kind === 'maquina' ? sim.st.machines.find((m) => m.id === s.id) : s.kind === 'barco' ? sim.st.ships.find((q) => q.id === s.id) : s.kind === 'hueste' ? hostAt(sim, s.id) : s.kind === 'unidad' ? unitAt(sim, s.id) : undefined; if (q) this.reveal(q.x, q.y); break; }
      case 'nw': this.press(id); break;
      case 'fav-it': this.favIt(id); break; case 'fav-spot': { const [k, n] = id.split(':'), f = favOf(sim, k, +n); if (f) { if (this.covers(this.w)) this.show(null); this.r.cam.tz = Math.max(this.r.cam.tz, 3); this.r.cam.centerTile(f.x, f.y, this.r.cam.tz); if (k === 'persona' && !f.end) this.follow = f.id; } break; }
      case 'era': this.order({ k: 'era', v: +id }); this.drawBody(true); break; case 'norm': sim.send({ k: 'norma', id, on: b.dataset.n === '1' }); sim.flush(); this.drawBody(true); this.redoConfig(); break;
      case 'tab': case 'ptab': this.unfocus(); this.pickTab(t?.kind ?? '', id); this.drawBody(true); this.steady(id); break;
      case 'lui': { const [key, v] = id.split(':'); Object.assign(this.law, { [key]: v }); this.drawBody(true); break; }
      case 'part': this.w.push(); this.w.part('back').hidden = false; this.toPart(id); break; case 'inter': this.w.inter = !this.w.inter; this.drawBody(true); break; case 'track': { this.follow = +b.dataset.n!; if (this.covers(this.w)) this.show(null); const c = this.r.cam; c.tz = Math.max(c.tz, 2.6); break; }
      case 'flag': this.editing = true; this.drawBody(true); this.w.body.querySelector('.flagtop')?.scrollIntoView({ block: 'start' }); break;
      case 'edit': this.editing = !this.editing; this.drawBody(true); this.w.body.scrollTop = 0; break;
      case 'to-laws': this.unfocus(); this.editing = false; this.law.tab = 'leyes'; this.law.part = 'normas'; this.law.mode = 'imponer'; this.drawBody(true); this.w.body.scrollTop = 0; break;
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
      case 'muro': if (t?.kind === 'asentamiento') { this.order({ k: 'muro', s: t.id, op: id as FortOp }); this.html = ''; this.drawBody(true); } break;
      case 'calm': if (t?.kind === 'asentamiento') { this.order({ k: 'calmar', s: t.id, id }); this.drawBody(true); } break;
      case 'riot': if (t?.kind === 'asentamiento') { this.order({ k: 'agitar', s: t.id, cause: id }, 'Casi nadie sale a la calle.'); this.drawBody(true); } break;
      case 'prin': if (t?.kind === 'reino') { this.order({ k: 'principio', r: t.id, id, on: b.dataset.n === '1' }); this.drawBody(true); } break;
      case 'concepto': if (t?.kind === 'reino') { this.order({ k: 'concepto', r: t.id, id, v: +b.dataset.n! }); this.drawBody(true); } break;
      case 'saber-tab': this.ps.lore = id as 'libros'; this.drawBody(true); this.w.body.scrollTop = 0; break;
      case 'saber': { const d = b.dataset; this.order(id === 'foco' || id === 'inspirar' ? { k: 'saber', op: id, s: +d.s!, id: d.i! } : id === 'rumbo' || id === 'secreto' ? { k: 'saber', op: id, r: +d.r!, id: d.i!, on: d.n === '1' } : { k: 'saber', op: id as 'quemar', r: +d.r!, w: +d.n! }); this.drawBody(true); break; }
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
      case 'save-new': void this.busy(() => store.save(sim, 'm' + Date.now(), this.world)).then(() => this.openSaves()); break;
      case 'over': twice('o' + id, () => store.save(sim, id, this.world)); break;
      case 'del-world': twice('w' + id, () => store.removeWorld(id)); break;
      case 'fault-save': void this.busy(() => store.exportText(`godsim-falla-${sim.st.tick}.txt`, report(this.guard.faults, this.about()))); break;
      case 'fault-ok': this.guard.faults = []; this.guard.resume(); this.showCrash(); break;
      case 'del': twice('d' + id, () => store.remove(id)); break;
      case 'load': void this.openSave(id); break;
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
    const t = this.tool; if (!t) return; if (this.asking) { if (!first) return; const [x, y] = this.r.cam.toTile(sx, sy), q = this.asking; if (Math.hypot(x - q.x, y - q.y) <= Math.max(2, this.radius * 0.6)) { this.answer(true); return; } this.answer(false); } const { sim, r } = this, [x, y] = r.cam.toTile(sx, sy); if (x < 0 || y < 0 || x >= sim.w.w || y >= sim.w.h) return; const i = sim.idx(x, y);
    if (t.grab) { this.grab(t, sx, sy, x, y, i); return; } if (!first && !t.drag) return;
    if (t.steps) {
      const st = t.steps[this.picked.length], id = aimAt(sim, st.aim, r.pick(sx, sy), x, y); if (!id) { this.toast(st.aim === 'persona' ? 'Ahí no hay nadie.' : st.aim === 'ciudad' ? 'Ahí no hay ninguna ciudad.' : 'Esa tierra no es de ningún reino.'); return; }
      this.picked.push(id); if (this.picked.length < t.steps.length) { this.hint(); return; }
      if (t.edits) { const id = this.picked[0]; this.drop(); this.go('reino:' + id); this.editing = true; this.drawBody(true); this.w.body.querySelector('.flagtop')?.scrollIntoView({ block: 'start' }); return; } const c = t.run!(sim, this.picked); if (typeof c !== 'string' && c.k === 'jugar') { this.drop(); this.setPaused(false); this.play.take(c.id); return; } if (typeof c === 'string') { this.toast(c); if (this.picked.length > 1) this.picked.pop(); else this.picked = []; } else { const run = () => { this.order(c); this.picked = []; }, f = { no: '', on: '', people: 0, houses: 0 }; if (prefs.ask && grave(t, f)) { const names = this.picked.map((q, i) => aimName(sim, t.steps![i].aim, q)).filter(Boolean).join(' y '); this.ask(t.name, `${t.desc} ${names ? `Sobre ${names}.` : ''}`, x, y, run); this.picked = []; } else run(); } this.nextAim = 0; this.hint(); return;
    }
    if (!first && i === this.lastTile) return; this.lastTile = i; if (first && t.begin) { const no = t.begin(sim, x, y); if (no) { this.toast(no); return; } }
    if (first && prefs.ask) { const R = t.radius ? this.radius : 0, f = forecast(sim, t, [], x, y, R, r.pick(sx, sy), true); if (grave(t, f)) { this.ask(t.name, `Adentro hay ${inside(f)}. Tocá otra vez para confirmar.`, x, y, () => { const c = t.cast!(this.sim, x, y, R, { kind: 'tile', id: i }); if (typeof c === 'string') this.toast(c); else this.sim.send(c); }); return; } }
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

  // ------------------------------------------------------ elegir y encontrar
  /** Abre la ficha de lo que hay bajo el cursor. Vuelve a empezar el historial: es otra cosa. */
  private inspectAt(sx: number, sy: number): void {
    const hit = this.r.pick(sx, sy), q = refAt(this.sim, hit, this.r.cam.z, true); this.hov.quiet(); this.free(); const w = this.w, fresh = !w.view, dock = w.dock; if (!fresh) { w.stack = []; w.view = null; }
    this.show({ target: q?.kind === 'hueste' ? { kind: 'hueste', id: q.id } : hit }, false, fresh ? sx / innerWidth : -1); if (!fresh && w.dock !== dock && !(this.other.view && this.other.dock === dock)) { w.dock = dock; this.docks(); }
  }
  /** De a un paso por vez: lo último que se abrió es lo primero que se cierra. */
  private escape(): boolean {
    if (!$('#slotmenu').hidden) { $('#slotmenu').hidden = true; return true; } if (!$('#sysmenu').hidden) { this.system(false); return true; } if (OPEN.opts) { OPEN.opts = false; this.fitBar(); return true; } if (!$('#find').hidden) { this.finder(false); return true; } if (this.asking) { this.answer(false); return true; }
    const w = this.w.view && !this.w.pin ? this.w : this.wins.find((q) => q.view && !q.pin); if (w && this.play.on) { this.w = w; this.show(null); return true; } if (this.play.key('escape')) return true;
    if (w?.inter) { w.inter = false; this.each(() => this.drawBody(true)); w.body.querySelector<HTMLElement>('[data-act=inter]')?.focus({ preventScroll: true }); return true; }
    if (this.tool) { if (this.picked.length) { this.picked.pop(); this.nextAim = 0; this.hint(); } else this.drop(); } else if (w) { this.w = w; this.show(null); } else if (this.trayOn) this.toggleTray(false); return true;
  }
  private shortcut(id: string): void {
    const w = this.w; switch (id) {
      case 'pausa': this.setPaused(!this.paused); break; case 'buscar': this.finder(); break; case 'anterior': if (this.prev && this.prev !== this.tool?.id) this.setTool(this.prev); else this.toast('Todavía no usaste otro poder.'); break; case 'barra': this.toggleTray(); break; case 'volver': this.back(); break;
      case 'favorito': { const t = this.view && 'target' in this.view ? this.view.target : null; if (t && canFav(t.kind)) this.favIt(`${t.kind}:${t.id}`); else { this.free(); this.show({ panel: 'favoritos' }); } break; }
      case 'fijar': case 'achicar': if (w.view) this.act($(id === 'fijar' ? '[data-act=pin]' : '[data-act=fold-win]', w.el)); break; case 'nombres': this.r.labels = !this.r.labels; this.marks(); break; case 'menos': this.setRadius(this.radius - 1); break; case 'mas': this.setRadius(this.radius + 1); break;
      case 'cronica': case 'comparar': { const v = this.wins.find((q) => q.view && 'panel' in q.view && q.view.panel === id); if (v) { this.w = v; this.show(null); } else { this.free(); this.stack = []; this.view = null; this.show({ panel: id }); } }
    }
  }
  private fav(id: string): void { const on = star(prefs, id); keep(); if (this.group === 'mano') this.drawBar(); else this.marks(); this.toast(on ? `${toolById(id)?.name} queda en A mano.` : `${toolById(id)?.name} salió de A mano.`); }

  /** El buscador. Sin argumento, lo abre o lo cierra. */
  private finder(on = $('#find').hidden): void {
    const f = $('#find'); if (f.hidden === !on) return; f.hidden = !on; if (!on) { if (f.contains(document.activeElement)) (document.activeElement as HTMLElement).blur(); return; } this.cat = ''; $('#slotmenu').hidden = true;
    f.innerHTML = '<header><input type="search" id="find-text" placeholder="Poder, ciudad, reino, persona o ventana" aria-label="Buscar en todo" autocomplete="off"><button class="x" data-act="find" aria-label="Cerrar el buscador">×</button></header><div id="find-cats"></div><div id="find-out" aria-live="polite"></div>'; this.drawFind(); $('#find-text').focus();
  }
  private drawFind(): void { const q = $<HTMLInputElement>('#find-text').value; $('#find-cats').innerHTML = catChips(this.cat); $('#find-out').innerHTML = findHtml(this.sim, search(this.sim, q, this.cat), q, toolSlot); $('#find-out').scrollTop = 0; this.marks(); }
  private bindFind(): void {
    const f = $('#find'), items = () => [...f.querySelectorAll<HTMLElement>('#find-out button')]; f.addEventListener('input', () => this.drawFind());
    f.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.finder(false); return; } const l = items(), i = l.indexOf(document.activeElement as HTMLElement); if (e.key === 'Enter' && i < 0) { e.preventDefault(); l[0]?.click(); return; }
      const step = e.key === 'ArrowDown' || (e.key === 'ArrowRight' && i >= 0) ? 1 : e.key === 'ArrowUp' || (e.key === 'ArrowLeft' && i >= 0) ? -1 : 0; if (!step) return; e.preventDefault(); e.stopPropagation(); if (i + step < 0) $('#find-text').focus(); else l[Math.min(l.length - 1, i + step)]?.focus();
    });
  }
  /** Abre lo encontrado y lleva el mapa hasta ahí. */
  private find1(v: string): void { const t = prefs.travel; prefs.travel = true; this.go(v); prefs.travel = t; if (this.wins.some((w) => w.min) && this.w.min && innerWidth > 980) { this.w.min = false; this.docks(); this.html = ''; this.drawBody(true); } }

  // ------------------------------------------------- ordenar los casilleros
  private dragged = false; private menuFor = '';
  private menu(id: string, group: string, wait = false, no = ''): void {
    const t = toolById(id), m = $('#slotmenu'); if (!t) return; this.menuFor = id; m.innerHTML = slotMenu(t, group, wait ? id : '', no); m.hidden = false; const s = document.querySelector<HTMLElement>(`#bar .slot[data-tool="${id}"]`)?.getBoundingClientRect(), u = prefs.scale, w = m.offsetWidth * u, h = m.offsetHeight * u;
    m.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, (s ? s.left + s.width / 2 : innerWidth / 2) - w / 2)) / u}px`; m.style.top = `${Math.max(6, (s?.top ?? innerHeight / 2) - h - 8) / u}px`;
  }
  private slotAct(v: string, group: string): void {
    const [op, id] = v.split(':'), ids = idsOf(group), now = ordered(prefs, group, ids), i = now.indexOf(id); if (op === 'cerrar') { $('#slotmenu').hidden = true; return; }
    if (op === 'fav') { this.fav(id); this.drawBar(); $('#slotmenu').hidden = true; return; } if (op === 'antes' || op === 'despues') moveTo(prefs, group, ids, id, i + (op === 'antes' ? -1 : 1)); else if (op === 'sintecla') bindKey(prefs, id, ''); else if (op === 'tecla') { this.waiting = 'slot'; this.menu(id, group, true); return; } keep(); this.drawBar(); this.menu(id, group);
  }
  /** Llegó la tecla que se estaba esperando, para una acción o para un poder. */
  private gotKey(k: string): void {
    const slot = this.waiting === 'slot', id = slot ? this.menuFor : this.waiting, was = owner(prefs, k); if (['shift', 'control', 'alt', 'meta', 'altgraph'].includes(k)) return; const no = k === 'escape' ? '' : bindKey(prefs, id, k); if (slot && no) { this.menu(id, '', true, no); return; } this.waiting = ''; this.refused = no; keep(); this.drawBar();
    if (k !== 'escape' && !no && was && was !== id) this.toast(`${keyName(k)} dejó de ser de «${ACTIONS.find(([a]) => a === was)?.[1] ?? toolById(was)?.name}».`); if (slot) this.menu(id, ''); else this.redoConfig();
  }
  private bindSlots(tray: HTMLElement): void {
    const at = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('.slot[data-tool]'), groupOf = (b: HTMLElement) => b.closest<HTMLElement>('.set')?.dataset.set ?? ''; let from: HTMLElement | null = null, x = 0, wait = 0, over: HTMLElement | null = null;
    for (const el of [tray, $('#find')]) el.addEventListener('contextmenu', (e) => { const b = at(e); if (b) { e.preventDefault(); this.menu(b.dataset.tool!, groupOf(b)); } });
    tray.addEventListener('pointerdown', (e) => { const b = at(e); clearTimeout(wait); this.dragged = false; from = null; if (!b || e.button) return; if (e.pointerType === 'mouse') { from = groupOf(b) ? b : null; x = e.clientX; } else wait = window.setTimeout(() => { this.dragged = true; this.menu(b.dataset.tool!, groupOf(b)); }, 480); });
    addEventListener('pointermove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 3) clearTimeout(wait); if (!from) return; if (!this.dragged && Math.abs(e.clientX - x) < 10) return; this.dragged = true; from.classList.add('lifted'); const b = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('.slot[data-tool]') ?? null; if (b !== over) { over?.classList.remove('drop'); over = b && b !== from && groupOf(b) === groupOf(from) ? b : null; over?.classList.add('drop'); } });
    addEventListener('pointerup', () => { clearTimeout(wait); if (from && this.dragged) { const g = groupOf(from), id = from.dataset.tool!; from.classList.remove('lifted'); if (over) { const ids = idsOf(g); moveTo(prefs, g, ids, id, ordered(prefs, g, ids).indexOf(over.dataset.tool!)); keep(); } this.drawBar(); } from = over = null; if (this.dragged) setTimeout(() => { this.dragged = false; }, 0); });
  }

  // ------------------------------------------------------------------- capas
  /** Tocar la capa encendida la apaga. */
  private setLayer(id: Layer): void { const l = this.r.layer === id ? 'ninguna' : id; this.r.layer = l; this.wasLayer = null; this.hov.clear(); if (this.covers(this.w)) { this.w.min = true; this.docks(); } this.marks(); }
  private legendHtml = '';
  private drawLegend(): void {
    const el = $('#legend'), id = this.r.layer, l = legend(this.sim, id), d = LAYERS.find((q) => q.id === id); el.hidden = !l; if (!l || !d) { this.legendHtml = ''; return; }
    const h = `<header><b>${d.name}</b><button class="x" data-act="nolayer" aria-label="Apagar la capa">×</button></header><p>${d.desc}</p>${l.ramp ? `<i class="ramp" style="background:linear-gradient(90deg,${l.ramp[0]})"></i><p class="ends"><span>${esc(l.ramp[1])}</span><span>${esc(l.ramp[2])}</span></p>` : ''}${l.items.length ? `<ul>${l.items.map(([c, n]) => `<li><i class="sw" style="background:${c}"></i>${esc(n)}</li>`).join('')}</ul>` : ''}`; if (h !== this.legendHtml) { this.legendHtml = h; el.innerHTML = h; }
  }
  /** Señala en el mapa dónde pasó algo. */
  private mark(e: HistEvent): void { if (e.x < 0) return; this.r.pings = [...this.r.pings.filter((q) => q.x !== e.x || q.y !== e.y), { x: e.x, y: e.y, until: performance.now() + (levelOf(e) > 2 ? 14000 : 7000), color: levelOf(e) > 2 ? '#d8362a' : '#f2c867' }].slice(-6); }

  // ----------------------------------------------------------------- eventos
  private bind(): void {
    const map = $<HTMLCanvasElement>('#map'), bar = $('#bar'), mini = $<HTMLCanvasElement>('#mini');
    this.input = new Input(map, {
      view: () => this.r, armed: () => !!this.tool || this.play.aiming, steer: (x, y) => this.play.steer(x || this.pad[0], y || this.pad[1]), hold: (sx, sy) => this.hov.touch(sx, sy), look: (sx, sy) => this.inspectAt(sx, sy), panned: () => { this.follow = 0; this.hov.clear(); },
      hover: (sx, sy, on) => { this.point = on ? { sx, sy } : null; this.hov.move(sx, sy, on); if (this.asking) return; if (this.play.aiming) { this.play.hover(sx, sy, on); return; } { const [x, y] = this.r.cam.toTile(sx, sy), w = this.sim.w; this.r.hoverTown = on && x >= 0 && y >= 0 && x < w.w && y < w.h ? w.owner[y * w.w + x] : 0; } if (!on || !this.tool) { this.r.brush = null; return; } const [x, y] = this.r.cam.toTile(sx, sy); const same = this.r.brush?.x === x && this.r.brush.y === y ? this.r.brush : null; this.r.brush = { no: same?.no, tint: this.tool.swatch, x, y, r: this.tool.radius ? this.radius : 0, color: this.tool.color, ghost: x >= 0 && y >= 0 && x < this.sim.w.w && y < this.sim.w.h ? this.tool.ghost?.(this.sim, x, y) : undefined }; },
      stroke: (sx, sy, first) => { if (this.play.aiming) { if (first) this.play.fire(sx, sy); } else this.cast(sx, sy, first); }, release: () => this.release(),
      tap: (sx, sy) => { if (this.view && this.play.on) { this.show(null); return; } if (this.play.tap(sx, sy)) return; this.inspectAt(sx, sy); },
      key: (k) => {
        if (k === 'shift') { this.hov.shift = true; return true; } if (k === 'escape') return this.escape(); if (k === 'enter') { if (!this.asking) return false; this.answer(true); return true; }
        if (k !== ' ' && this.play.key(k)) return true; if (k >= '0' && k <= '5') { this.speed = SPEEDS[+k]; this.setPaused(false); return true; } if (k === '+' || k === '=') { this.r.cam.zoomAt(1.3); return true; } if (k === '-') { this.r.cam.zoomAt(1 / 1.3); return true; }
        const own = owner(prefs, k); if (own) { if (ACTIONS.some(([a]) => a === own)) this.shortcut(own); else this.setTool(own); return true; } const f = prefs.fav[FAV_KEYS.indexOf(k)]; if (f) { this.setTool(f); return true; } return false;
      },
    });
    addEventListener('keyup', (e) => { if (e.key === 'Shift') this.hov.shift = false; });
    document.addEventListener('click', (e) => {
      const el = e.target as HTMLElement, b = el.closest<HTMLElement>('button'); if (!el.closest('#slotmenu')) $('#slotmenu').hidden = true; if (!$('#sysmenu').hidden && !el.closest('#sys') && (b || !el.closest('#sysmenu'))) this.system(false); if (OPEN.opts && el.isConnected && !el.closest('#bar')) { OPEN.opts = false; this.fitBar(); } if (b?.dataset.roll) { roll(b); return; } if (!el.closest('#find, [data-act=find]') || b?.dataset.found || b?.dataset.tool) this.finder(false); if (!b || this.dragged) return; const d = b.dataset, w = this.wins.find((q) => q.el.contains(b)); if (w) this.w = w; else if (!d.go && !d.act) this.free();
      if (d.fam) { const r = $('#tray .reel'), e = r.querySelector<HTMLElement>(`[data-set=${d.fam}]`); if (e) r.scrollBy({ left: e.getBoundingClientRect().left / prefs.scale - r.getBoundingClientRect().left / prefs.scale }); return; } if (d.found && d.go) { this.find1(d.go); return; } if (d.findcat !== undefined) { this.cat = this.cat === d.findcat ? '' : d.findcat; this.drawFind(); return; } if (d.slot) { this.slotAct(d.slot, d.in ?? ''); return; } if (d.sub) { const [c, s] = d.sub.split(':'); OPEN.sub[c] = s; OPEN.all = false; this.drawBar(); return; }
      if (d.pref) { setPref(prefs, d.pref, defaults()); keep(); this.apply(); this.redoConfig(); return; } if (d.bind) { this.waiting = d.bind; this.refused = ''; this.redoConfig(); return; }
      if (d.build) { const [k, v] = d.build.split(':'); if (k === 'done') BUILD.done = v === '1'; else BUILD.lvl = +v; this.drawBar(); return; }
      if (d.play) { if (d.play.startsWith('tomar')) this.setPaused(false); this.play.click(d.play); } else if (d.go) { if (d.spot) this.find1(d.go); else this.go(d.go); } else if (d.ev) { this.openEvent(+d.ev); b.closest('.note')?.remove(); } else if (d.see) { const v = this.sim.st.events.find((q) => q.id === +d.see!); if (v && v.x >= 0) { this.reveal(v.x, v.y); this.mark(v); this.toast(v.s); } }
      else if (d.act) { this.act(b); if (d.act === 'nw') this.redoConfig(); } else if (d.speed) { this.speed = +d.speed; this.setPaused(false); } else if (d.group !== undefined) this.setGroup(d.group); else if (d.tool) this.setTool(d.tool);
      else if (d.panel) { const cur = this.view && 'panel' in this.view && this.view.panel === d.panel; this.stack = []; this.view = null; this.w.pin = false; this.show(cur ? null : { panel: d.panel as PanelId }); }
      else if (d.layer) this.setLayer(d.layer as Layer);
      else if (d.toggle) { const k = d.toggle as 'labels' | 'night' | 'weather' | 'bonds' | 'everyone' | 'forms'; this.r[k] = !this.r[k]; this.marks(); this.redoConfig(); }
    });
    const field = (e: Event) => {
      const t = e.target as HTMLInputElement, f = this.ps.news.q, p = this.ps.people; this.ps.limit = 160; this.ps.news.limit = 40;
      if (t.id === 'n-shelf') { this.press('book:' + t.value); return; } if (t.id === 'n-text') f.text = t.value; else if (t.id === 'n-cat') f.cat = t.value as typeof f.cat; else if (t.id === 'n-min') f.min = +t.value; else if (t.id === 'n-k') f.k = +t.value; else if (t.id === 'n-set') f.set = +t.value; else if (t.id === 'n-who') f.who = +t.value; else if (t.id === 'n-org') f.org = +t.value; else if (t.id === 'n-from') f.from = +t.value; else if (t.id === 'n-to') f.to = +t.value; else if (t.id === 'p-text') p.text = t.value; else if (t.id === 'p-sort') p.sort = t.value as typeof p.sort; else if (t.id === 't-king') this.ps.tech = +t.value; else return;
      this.drawBody(true); this.w.body.scrollTop = 0;
    };
    for (const w of this.wins) {
      const side = w.el; if (w === this.wins[0]) addEventListener('resize', () => this.docks()); side.addEventListener('pointerdown', () => { this.w = w; this.holding = true; }, true); side.addEventListener('focusin', () => { this.w = w; }); w.part('controls').addEventListener('input', (e) => { this.w = w; field(e); }); bindDrag(w, (d) => this.dockTo(w, d));
      /* Lo que se abre o se cierra a mano queda así aunque la ficha se vuelva a escribir. */ side.addEventListener('click', (e) => { const d = (e.target as HTMLElement).closest('summary')?.parentElement as HTMLDetailsElement | null; if (d?.dataset.key && !(e.target as HTMLElement).closest('summary button')) w.folds.set(d.dataset.key, !d.open); });
      side.addEventListener('submit', (e) => { e.preventDefault(); this.w = w; const q = $<HTMLInputElement>('#god-name', w.body); q.blur(); this.quiet({ k: 'dios', v: q.value }); this.toast(`Te conocen como ${this.sim.st.god.name}.`); this.html = ''; this.drawBody(true); });
      side.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.type === 'range') { const o = t.parentElement?.querySelector('output'); if (o) o.textContent = t.value; } });
      side.addEventListener('change', (e) => { this.w = w; const t = e.target as HTMLInputElement, d = t.dataset; if (t.type === 'select-one') t.blur(); if (d.lui) { Object.assign(this.law, { [d.lui]: t.value }); this.drawBody(true); this.w.body.querySelector<HTMLElement>(`[data-lui=${d.lui}]`)?.focus({ preventScroll: true }); return; } if (d.press) { this.quiet({ k: 'prensa', op: 'ojos', id: +t.value }); this.drawBody(true); } else if (d.mente) { const [op, v] = d.mente.split(':'), id = +d.id!; if (t.value) this.mind(op === 'meta' ? { k: 'mente', op, id, v: t.value } : op === 'venganza' ? { k: 'mente', op: 'meta', id, v: op, n: +t.value } : { k: 'mente', op: op as MindOp, id, n: +t.value, ...(v ? { v } : {}) }); } else if (d.casa) { if (t.value) this.lineage({ k: 'casa', op: d.casa as HouseOp, id: +d.id!, ...(d.casa === 'nombre' ? { v: t.value } : { n: +t.value }) }); } else if (d.tropa) this.troops({ k: 'tropa', op: d.tropa as ArmsOp, id: +d.id!, ...(d.by === 'n' ? { n: +t.value } : { v: t.value }) }); else if (d.post && t.value) this.post(d.post as Post, +d.at!, +t.value, true); else if (d.ed && t.type === 'color') this.edit(d.ed, d.i, t.value); else if (d.ed && (t.type === 'text' || t.type === 'select-one' || t.value !== '')) this.edit(d.ed, d.i, t.type === 'text' || t.type === 'select-one' ? t.value : +t.value); });
    }
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => { this.holding = false; }, 0));
    const pad = $('#pad'), steer = (e: PointerEvent) => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; this.pad = Math.hypot(x, y) < 0.12 ? [0, 0] : [Math.abs(x) > 0.16 ? Math.sign(x) : 0, Math.abs(y) > 0.16 ? Math.sign(y) : 0]; }, halt = () => { this.pad = [0, 0]; };
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); steer(e); }); pad.addEventListener('pointermove', (e) => { if (e.buttons) steer(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, halt);
    const tray = $('#tray'); bar.addEventListener('change', (e) => { const t = e.target as HTMLSelectElement; if (t.dataset.arq !== undefined) { BUILD.arq = t.value; t.blur(); this.drawBar(); } }); tray.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('.slot'); if (e.pointerType === 'mouse') this.hint(b ?? undefined); }); tray.addEventListener('pointerleave', () => this.hint()); const deck = $('#play'); deck.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('.slot'); if (e.pointerType === 'mouse') this.hint(b ?? undefined); }); deck.addEventListener('pointerleave', () => this.hint());
    this.bindSlots(tray); this.bindFind();
    document.addEventListener('keydown', (e) => { if (this.waiting) { e.preventDefault(); e.stopPropagation(); this.gotKey(e.key.toLowerCase()); } }, true);
    bindReel(bar); void document.fonts?.ready.then(() => this.fitBar());
    new ResizeObserver(() => { this.shade = ((bar.offsetHeight - $('#top').offsetHeight) * prefs.scale) / 2; document.documentElement.style.setProperty('--bar', `${bar.offsetHeight}px`); }).observe(bar);
    $('#size').addEventListener('input', (e) => this.setRadius(+(e.target as HTMLInputElement).value));
    const jump = (e: PointerEvent) => { if (!e.buttons) return; const q = mini.getBoundingClientRect(); this.follow = 0; this.r.cam.centerTile(((e.clientX - q.left) / q.width) * this.sim.w.w, ((e.clientY - q.top) / q.height) * this.sim.w.h); }; mini.addEventListener('pointerdown', jump); mini.addEventListener('pointermove', jump);
    const dlg = $<HTMLDialogElement>('#dlg'); dlg.addEventListener('cancel', (e) => { if (this.preview) e.preventDefault(); else if (this.play.id && !this.play.me) this.play.leave(); });
    dlg.addEventListener('submit', (e) => { e.preventDefault(); void this.create(readNewWorld(new FormData(e.target as HTMLFormElement))); });
    dlg.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.type === 'range') $('output', t.parentElement!).textContent = t.value + t.dataset.unit; if (t.name === 'sp' || t.dataset.twin || t.name === 'civs') raceSync(t); });
    $('#file').addEventListener('change', (e) => { const t = e.target as HTMLInputElement, f = t.files?.[0]; t.value = ''; if (f) void this.open(() => store.importFile(f)); });
    new ResizeObserver(() => this.r?.resize()).observe(map);
    // Lo que falla en un botón o en una espera tampoco se pierde en silencio.
    addEventListener('error', (e) => { if (e.error) this.fail('pantalla', e.error); }); addEventListener('unhandledrejection', (e) => this.fail('pantalla', e.reason));
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.autosave(); else this.last = performance.now(); this.away(); });
  }
}
