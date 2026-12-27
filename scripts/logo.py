"""Mot « kombi » en tracés (Space Grotesk 700), pour que le logo ne dépende d'aucune police installée.
   python scripts/logo.py  ->  scripts/logo-mot.json"""
import json, pathlib
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
ici = pathlib.Path(__file__).parent
f = TTFont(ici.parent / 'apps/web/node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2')
f = instantiateVariableFont(f, {'wght': 700})
gs, cmap, hmtx = f.getGlyphSet(), f.getBestCmap(), f['hmtx']
x, corps, point = 0, [], None
for c in 'kombi':
    nom = 'dotlessi' if c == 'i' and 'dotlessi' in gs else cmap[ord(c)]
    if c == 'i' and 'dotlessi' not in gs: nom = cmap.get(0x131, cmap[ord('i')])
    p = SVGPathPen(gs, lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')); gs[nom].draw(TransformPen(p, (1, 0, 0, -1, x, 0))); corps.append(p.getCommands())
    if c == 'i':
        b = BoundsPen(gs); gs[nom].draw(b); point = {'x': x + (b.bounds[0] + b.bounds[2]) / 2, 'l': b.bounds[2] - b.bounds[0], 'sans_point': nom != cmap[ord('i')]}
    x += hmtx[nom][0] - 14
b = BoundsPen(gs); gs[cmap[ord('k')]].draw(b)
json.dump({'trace': ' '.join(corps), 'largeur': x, 'haut': b.bounds[3], 'point': point}, open(ici / 'logo-mot.json', 'w'))
print(x, b.bounds, point)
