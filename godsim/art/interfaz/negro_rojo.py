"""Pasa el tema blanco y dorado a negro y rojo: marcos (PNG incrustados en tema.css) y colores fijos.
Uso: python3 negro_rojo.py tema_claro.css tema.css. Los dibujos de colores (íconos, sprites) no se tocan."""
import base64, colorsys, io, re, sys
from PIL import Image

def tone(r, g, b):
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255); L = (0.3 * r + 0.59 * g + 0.11 * b) / 255
    if not (s < 0.1 or 0.04 < h < 0.19): return r, g, b
    if s < 0.2 and L > 0.6: k = 0.055 + (1 - L) * 0.5; return tuple(round(min(1, q) * 255) for q in (k * 1.25, k * 0.95, k))
    if L < 0.3: return round(r * 0.35), round(g * 0.12), round(b * 0.3)
    if v > 0.96 and s > 0.2: return 255, 128, 112
    k = v * (0.33 + 0.62 * min(1, s / 0.7)); return tuple(round(q * 255) for q in (k, k * 0.13, k * 0.15))

def png(m):
    im = Image.open(io.BytesIO(base64.b64decode(m.group(2)))).convert('RGBA'); sel = '-sel' in m.group(1)  # Lo elegido lleva texto claro: el fondo queda rojo oscuro.
    im.putdata([(*((110, 20, 24) if sel and tone(*p[:3])[1] > 100 else tone(*p[:3])), p[3]) for p in list(im.getdata())])
    o = io.BytesIO(); im.save(o, 'PNG', optimize=True); return m.group(1) + base64.b64encode(o.getvalue()).decode() + ')'

# Fondos de lo elegido y de lo que está bajo el puntero: llevan texto claro encima.
FIXED = {'fdeebf': '#5c161a', 'f8dc84': '#e0383c', 'fdf6df': '#2a1719'}

def hexa(m):
    t = m.group(1); a = ''
    if t in FIXED: return FIXED[t]
    if len(t) in (3, 4): t = ''.join(c * 2 for c in t)
    if len(t) == 8: t, a = t[:6], t[6:]
    r = tone(*(int(t[i:i + 2], 16) for i in (0, 2, 4))); return '#' + ''.join(f'{c:02x}' for c in r) + a

src = open(sys.argv[1], encoding='utf8').read(); css, art = src.split('/* ---- dibujos ---- */')
css = re.sub(r'\n\.c-politica.*', '', css)
css = re.sub(r'(--p-[a-z-]+:url\(data:image/png;base64,)([^)]+)\)', png, css)
keep = []; css = re.sub(r'url\([^)]*\)', lambda m: (keep.append(m.group(0)), f'@@{len(keep) - 1}@@')[1], css)
css = css.replace('.extra,.note em,.tabs button[aria-pressed=true],.ptabs button[aria-pressed=true]{background:var(--go);color:#33230f}', '.extra,.note em,.tabs button[aria-pressed=true],.ptabs button[aria-pressed=true]{background:var(--go);color:var(--go-ink)}')
css = css.replace('color:#33230f', 'color:var(--ink)').replace('#3c7434', 'LIME').replace('#7a3fc0', 'MANA').replace('#2f6a9c', 'FOCO').replace('#1f4a78', 'MAR').replace('#c65a45', 'var(--bad)')
head, rest = css.split(';--side:372px;', 1)
rest = re.sub(r'#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b(?!\{)', hexa, rest)
rest = rest.replace('LIME', '#9fd06a').replace('MANA', '#c79bf2').replace('FOCO', '#8ec5ff').replace('MAR', '#1f4a78')
head = ('/* GODSIM - tema negro y rojo. Cargar DESPUES del CSS del juego. Sale de art/interfaz/negro_rojo.py. */\n'
        ':root{color-scheme:dark;--bg:#110d0d;--bg2:#1b1414;--bg3:#4c1719;--line:#8f2226;--ink:#f6ecea;--dim:#c3aca8;--go:#c1272d;--go-ink:#fff;--bad:#ffad42;--gold:#ff8478;--oro:#d8343a')
css = head + ';--side:372px;' + rest
css = re.sub(r'@@(\d+)@@', lambda m: keep[int(m.group(1))], css)
open(sys.argv[2], 'w', encoding='utf8').write(css + '/* ---- dibujos ---- */' + art)
