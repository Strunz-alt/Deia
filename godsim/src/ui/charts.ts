/** Lectura de las curvas al pasar el puntero: cruz vertical y valor exacto del año. */
export function bindCharts(root: HTMLElement): void {
  const fig = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('figure.chart');
  root.addEventListener('pointermove', (e) => {
    const f = fig(e); if (!f) return; const svg = f.querySelector('svg')!, pts = JSON.parse(f.dataset.pts!) as [number, number][], r = svg.getBoundingClientRect(), x0 = pts[0][0], x1 = pts[pts.length - 1][0];
    const v = x0 + ((e.clientX - r.left) / r.width) * (x1 - x0), p = pts.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a)), X = String(((p[0] - x0) / Math.max(1, x1 - x0)) * 320), l = svg.querySelector('.cross')!;
    l.setAttribute('x1', X); l.setAttribute('x2', X); f.querySelector('output')!.textContent = `año ${Math.floor(p[0])}: ${p[1].toLocaleString('es-AR')}`;
  });
}
