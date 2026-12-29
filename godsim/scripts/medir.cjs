/**
 * Mide cómo se mueven las figuras y graba clips. Necesita Playwright con Chromium.
 *   npm run build && node scripts/medir.cjs <carpeta de salida> [archivo.html] [caso] [años]
 * Con reloj propio (60 cuadros por segundo exactos): la misma semilla y los mismos personajes dan siempre el mismo clip.
 * Variables: TROPA=1 elige una hueste en marcha, SIGUE=1 lleva la cámara clavada a quien se graba, QUIEN=n toma a otra persona, ZOOM, FPS, LATE=n reparte cada día en n cuadros más.
 */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [out = 'medidas', file = path.join(__dirname, '../dist/index.html'), caso = 'antiguo', years = '12'] = process.argv.slice(2), FPS = +(process.env.FPS || 60), SECS = 5, LATE = +(process.env.LATE || 0), TROPA = +(process.env.TROPA || 0), SIGUE = +(process.env.SIGUE || 0), Z = +(process.env.ZOOM || 5), QUIEN = +(process.env.QUIEN || 0);
fs.mkdirSync(out, { recursive: true });
const clock = `<script>(()=>{Math.random=()=>0.37;Date.now=()=>1.7e12;const V=window.__v={on:false,t:0,q:[]},raf=requestAnimationFrame.bind(window),now=performance.now.bind(performance);performance.now=()=>V.on?V.t:now();window.requestAnimationFrame=f=>V.on?V.q.push(f):raf(()=>V.on?V.q.push(f):f(now()));V.start=()=>{V.t=now();V.on=true};V.step=ms=>{V.t+=ms;const q=V.q;V.q=[];for(const f of q)f(V.t)};
Object.defineProperty(Object.prototype,'boot2',{configurable:true,value:function(){delete Object.prototype.boot2;window.__a=this;return this.start()}})})()</script>`;
let html = fs.readFileSync(file, 'utf8'); const k = html.lastIndexOf('.start()'); html = (html.slice(0, k) + '.boot2()' + html.slice(k + 8)).replace('<head>', '<head>' + clock); const page = path.resolve(out, 'pagina.html'); fs.writeFileSync(page, html);

async function clip(b, speed) {
  const p = await b.newPage({ viewport: { width: 960, height: 640 } }), er = []; p.on('pageerror', (e) => er.push(String(e.stack).slice(0, 400))); await p.goto('file://' + page); await p.waitForSelector('#dlg[open]');
  await p.evaluate((q) => document.querySelector(`[data-act=case][data-id=${q}]`).click(), caso); await p.waitForFunction(() => window.__a.sim?.livingSetts().length > 0 && !document.querySelector('#dlg').open);
  const who = await p.evaluate(([n, speed, LATE, TROPA, SIGUE, Z, QUIEN]) => {
    const a = __a, s = a.sim; a.setPaused(true); for (let i = 0; i < 120 * n; i++) s.step(); a.r.night = a.r.weather = a.r.labels = false; a.show(null);
    // Quien tiene por delante el camino más largo cerca del pueblo mayor.
    const t = s.livingSetts().sort((x, y) => y.pop - x.pop)[0], l = s.st.people.filter((q) => !q.dead && !q.army && q.path && q.path.length - q.pi > 14 && Math.abs(q.x - t.x) < 26 && Math.abs(q.y - t.y) < 20).sort((x, y) => (y.path.length - y.pi) - (x.path.length - x.pi) || x.id - y.id), troop = () => s.st.armies.filter((h) => h.state === 'marcha' && h.men.length > 9 && s.person(h.general)?.path?.length - s.person(h.general).pi > 12).sort((x, y) => y.men.length - x.men.length)[0]; if (TROPA) for (let i = 0; i < 2400 && !troop(); i++) s.step(); const w = (TROPA && s.person(troop()?.general)) || (l[QUIEN] ?? l[0] ?? s.st.people.find((q) => !q.dead));
    const j = w.path?.[Math.min(w.path.length - 1, w.pi + Math.round(8 * Math.min(2, speed)))] ?? s.idx(w.x, w.y), cx = (w.x + j % s.w.w) / 2, cy = (w.y + ((j / s.w.w) | 0)) / 2; a.r.cam.centerTile(cx, cy, Z); if (SIGUE) a.follow = w.id; a.speed = speed; __v.start(); __v.step(1); a.last = __v.t; a.acc = 0;
    // Un mundo pesado: el día llega repartido en varios cuadros.
    if (LATE) { const adv = s.advance.bind(s); let n = 0; s.advance = (ms) => { if (++n % (LATE + 1)) return false; return adv(1e9); }; }
    return { id: w.id, name: w.name, tick: s.tick, x: w.x, y: w.y };
  }, [+years, speed, LATE, TROPA, SIGUE, Z, QUIEN]);
  await p.evaluate(() => { __a.setPaused(false); window.__cap = document.createElement('canvas'); __cap.width = 640; __cap.height = 440; });
  const N = SECS * FPS, rec = []; const dir = path.join(out, 'x' + speed); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
  for (let i = 0; i < N; i += 10) {
    const r = await p.evaluate(([ms, n, i, take]) => {
      const out = [], pics = [], a = __a, s = a.sim, r = a.r, road = (w) => { if (!w) return 0; const m = (window.__roads ??= new WeakMap()); if (!m.has(w)) m.set(w, (window.__n = (window.__n ?? 0) + 1)); return m.get(w); }, ground = (s, q) => { const i = s.idx(Math.round(q.x), Math.round(q.y)); return s.w.biome[i] * 2 + (s.w.road[i] ? 1 : 0); }; for (let j = 0; j < n; j++) {
        __v.step(ms); const f = [];
        for (const v of r.vis) f.push([v.p.id, 0, v.q.x * 8, v.q.y * 8, v.q.ph, v.q.face, road(v.p.path), ground(s, v.q), v.q.go, v.p.army ? 1 : 0]);
        for (const v of r.avis) f.push([v.a.id, 1, v.q.x * 8, v.q.y * 8, v.q.ph, v.q.face, 0, 0, v.q.go, 0]); out.push([s.tick, f, r.cam.x, r.cam.y]);
        if ((i + j) % take === 0) { const c = __cap.getContext('2d'), m = r.canvas; c.drawImage(m, (m.width - 640) / 2, (m.height - 440) / 2, 640, 440, 0, 0, 640, 440); pics.push([i + j, __cap.toDataURL('image/png')]); }
      } return { out, pics };
    }, [1000 / FPS, 10, i, FPS / 30]);
    rec.push(...r.out); for (const [n, d] of r.pics) fs.writeFileSync(path.join(dir, String(n).padStart(4, '0') + '.png'), Buffer.from(d.split(',')[1], 'base64'));
  }
  await p.close(); return { speed, who, rec, er };
}

const med = (l) => (l.length ? [...l].sort((a, b) => a - b)[l.length >> 1] : 0), pct = (l, q) => (l.length ? [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))] : 0);
/** Lo que pide la meta: variación en tramos rectos y parejos, paradas falsas, terreno por ciclo y saltos. */
function measure({ speed, rec }, kind) {
  const by = new Map(); rec.forEach(([, f], i) => { for (const v of f) if (v[1] === kind) { const l = by.get(v[0]) ?? []; l.push([i, ...v]); by.set(v[0], l); } });
  const day = FPS / (6 * speed), cv = [], step = [], cycle = [], flips = []; let stops = 0, trips = 0, jumps = 0, top = 0, idle = 0, slide = 0, mill = 0, walkers = 0;
  for (const l of by.values()) {
    const d = []; for (let i = 1; i < l.length; i++) if (l[i][0] === l[i - 1][0] + 1) { const dx = l[i][3] - l[i - 1][3], dy = l[i][4] - l[i - 1][4], v = Math.hypot(dx, dy); d.push({ i, v, a: Math.atan2(dy, dx), path: l[i][7], t: l[i][8], ph: l[i][5] - l[i - 1][5], face: l[i][6], go: l[i][9], army: l[i][10] }); if (v > 4) jumps++; top = Math.max(top, v); }
    const go = d.filter((q) => q.v > 0.02), run = go.reduce((n, q) => n + q.v, 0); if (run < 16) continue; walkers++; const fast = run / go.length;
    // Parada falsa: va a menos de un quinto de su velocidad media y después sigue, con la misma ruta. La imagen va hasta un día detrás del mundo: la ruta tiene que venir de un día y medio antes.
    let quiet = 0, road = 0, had = 0; for (let i = 0; i < d.length; i++) { const q = d[i]; road = q.path && i && d[i - 1].path === q.path && d[i - 1].i === q.i - 1 ? road + 1 : 0; q.rest = q.v < fast * 0.2; if (q.rest) { if (!quiet) had = road; quiet++; continue; } if (quiet && had > day * 1.5 && road >= had + quiet) { for (let z = 1; z <= quiet; z++) d[i - z].rest = false; if (quiet > 1) stops++; } quiet = 0; } trips++;
    // Tramos rectos: mismo rumbo y mismo suelo, sin el primer día ni el último (el arranque, la llegada y el cambio de suelo). Las paradas falsas quedan adentro.
    let s = []; const close = () => { const w = s.slice(Math.ceil(day), s.length - Math.ceil(day)); s = []; if (w.length < Math.max(6, day * 0.8)) return; const m = w.reduce((n, q) => n + q.v, 0) / w.length; if (m < 0.02) return; cv.push(Math.sqrt(w.reduce((n, q) => n + (q.v - m) ** 2, 0) / w.length) / m); for (let z = 1; z < w.length; z++) step.push(Math.abs(w[z].v - w[z - 1].v) / m); if (process.env.VER && speed == process.env.VER && !kind) console.log(l[0][1], w[0].i, w.length, cv.at(-1).toFixed(2), w.filter((_, i) => i % 3 === 0).map((q) => q.v.toFixed(2)).join(' ')); };
    let head = null; for (const q of d) { const e = s.at(-1), turn = head !== null && q.v > 0.02 && Math.abs(Math.sin((q.a - head) / 2)) > 0.03; if (q.rest || (e && (e.i !== q.i - 1 || e.t !== q.t || e.path !== q.path || turn))) { close(); head = null; } if (q.rest || (!kind && !q.path && !q.army)) continue; if (q.v > 0.02) head ??= q.a; s.push(q); } close();
    const ph = d.reduce((n, q) => n + Math.max(0, q.ph), 0); if (ph > 3) cycle.push(run / (ph / 6.283)); for (const q of d) { if (q.v > fast * 0.3 && q.ph <= 0 && !kind) slide++; if (q.v < 0.01 && q.ph > 0) mill++; } let n = 0; for (let i = 1; i < d.length; i++) if (d[i].face !== d[i - 1].face) n++; flips.push(n / SECS);
  }
  const r = (n, k = 2) => +n.toFixed(k); return { velocidad: speed, quienes: kind ? 'animales' : 'personas', figuras: walkers, tramos: cv.length, 'variación mediana %': r(med(cv) * 100, 1), 'variación p90 %': r(pct(cv, 0.9) * 100, 1), 'entre cuadros p95 %': r(pct(step, 0.95) * 100, 1), 'paradas falsas por figura y minuto': r((stops / Math.max(1, trips)) * (60 / SECS)), 'puntos por ciclo': r(med(cycle)), 'puntos por ciclo p10-p90': `${r(pct(cycle, 0.1))}-${r(pct(cycle, 0.9))}`, 'cuadros camina quieto': mill, 'cuadros patina': slide, 'giros por segundo': r(flips.reduce((a, b) => a + b, 0) / Math.max(1, flips.length)), 'mayor salto (casillas)': r(top / 8), 'saltos de más de media casilla': jumps };
}
if (process.env.SOLO) { const l = JSON.parse(fs.readFileSync(path.join(out, "cuadros.json"))); for (const c of l) for (const k of [0, 1]) console.log(Object.entries(measure(c, k)).map(([k, v]) => `${k}: ${v}`).join(" | ")); process.exit(); }
(async () => {
  const b = await chromium.launch(), l = await Promise.all([0.5, 1, 5].map((s) => clip(b, s))); await b.close(); const table = l.flatMap((c) => [measure(c, 0), measure(c, 1)]);
  fs.writeFileSync(path.join(out, 'medidas.json'), JSON.stringify({ quien: l[0].who, errores: l.flatMap((c) => c.er), tabla: table }, null, 1)); fs.writeFileSync(path.join(out, 'cuadros.json'), JSON.stringify(l.map((c) => ({ speed: c.speed, who: c.who, rec: c.rec })))); fs.rmSync(page);
  if (SIGUE) for (const c of l) { const p = []; for (const [, f, x, y] of c.rec) { const v = f.find((q) => q[0] === c.who.id && !q[1]); if (v) p.push([Math.round((v[2] + 4) * Z) - Math.round(x * Z), Math.round((v[3] + 7) * Z) - Math.round(y * Z)]); } const s = p.slice(p.length >> 1); console.log(`x${c.speed}: en pantalla se corre ${Math.max(...s.map((q) => q[0])) - Math.min(...s.map((q) => q[0]))} y ${Math.max(...s.map((q) => q[1])) - Math.min(...s.map((q) => q[1]))} píxeles`); }
  console.log(l[0].who, l.flatMap((c) => c.er)); for (const t of table) console.log(Object.entries(t).map(([k, v]) => `${k}: ${v}`).join(' | '));
})();
