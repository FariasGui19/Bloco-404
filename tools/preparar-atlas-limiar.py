"""Recorta a arte do jogo, sem modificar as folhas do 2D. Requer só Pillow.

Uma faixa nomeada = poses da mesma vista. Cada célula tem 128 px, pé em 116.
A escala e o eixo são comuns à faixa: não redimensionar cada pose de um golpe.
"""
from pathlib import Path
from functools import lru_cache
from statistics import median
from PIL import Image, ImageChops, ImageDraw
import json

ROOT = Path(__file__).resolve().parents[1]
PLAYER = ROOT / 'assets/sprites/player'
DEST = ROOT / 'assets/sprites/limiar-entidades'
DEST.mkdir(parents=True, exist_ok=True)
CELL, FOOT = 128, 116
atlases = {}


@lru_cache(maxsize=4)
def source(name):
    return Image.open(PLAYER / (name + '.png')).convert('RGBA')


def frame(name, cols, rows, c, r):
    im = source(name)
    w, h = im.size
    # A divisão nominal em 543 corta o tênis do civil e o põe na fileira seguinte.
    ys = [0, 580, h] if name == 'player-sheet' else [round(i*h/rows) for i in range(rows+1)]
    xs = [round(i*w/cols) for i in range(cols+1)]
    if name == 'player-10x-q':
        xs = [0, 296, 625, 982, w]
    cell = im.crop((xs[c], ys[r], xs[c+1], ys[r+1]))
    cell.putalpha(cell.getchannel('A').point(lambda a: 255 if a >= 106 else 0))
    if name == 'player-sheet':
        # Só a elipse acromática pintada sob o sapato; a sombra em jogo é 3D.
        px = cell.load()
        b = cell.getbbox()
        for y in range(b[3] - 49, b[3]):
            for x in range(b[0], b[2]):
                red, g, blue, a = px[x, y]
                if a and 57 <= g <= 98 and g <= red+1 and g <= blue and max(red,g,blue)-min(red,g,blue) < 12:
                    px[x, y] = (0, 0, 0, 0)
    return cell


def strip(skin, key, file, cols=4, rows=1, row=0, seq=None, *, height=84, width=116, foot=None, center=False):
    seq = list(range(cols)) if seq is None else seq
    cells = [frame(file, cols, rows, *(s if isinstance(s, tuple) else (s, row))) for s in seq]
    boxes = [c.getbbox() for c in cells]
    assert all(boxes), (file, key, boxes)
    factor = min(height / median(b[3]-b[1] for b in boxes), width / max(b[2]-b[0] for b in boxes))
    line = []
    for im, b in zip(cells, boxes):
        base = foot if foot is not None else b[3]
        cx = (b[0]+b[2])/2 if center else im.width/2
        body = im.crop(b)
        body = body.resize((max(1,round(body.width*factor)),max(1,round(body.height*factor))), Image.Resampling.NEAREST)
        out = Image.new('RGBA', (CELL,CELL))
        x = max(1, min(CELL-1-body.width, round(CELL/2+(b[0]-cx)*factor)))
        y = max(1, min(CELL-1-body.height, round(FOOT+(b[1]-base)*factor)))
        out.alpha_composite(body, (x,y))
        line.append(out)
    atlases.setdefault(skin, {})[key] = line


def four_idle(skin, file, rows=2):
    strip(skin, 'views', file, rows=rows, center=True)


def swimmer(skin, name):
    strip(skin, 'stroke', 'nado-'+name, 2, height=34, width=112, center=True)


four_idle('civil','player-sheet')
strip('civil','steps','player-sheet',rows=2,row=1,center=True)
# No perfil já há a pose horizontal de braços estendidos. Para que frente e
# costas não virem um passo de caminhada no ar, posar a própria ficha civil:
# ombros como pivôs, pernas recolhidas e silhueta em escorço sob aceleração.
# O trabalho é todo de autoria, aqui; nenhum fatiamento de membros em runtime.
def flight_pose(src, rear, beat, glide):
    dy = 3 if rear else 0
    arms, core = [], src.copy()
    left = [(50,52+dy),(55,52+dy),(57,57+dy),(54,63+dy),(53,73),
            (52,79),(54,86),(47,88),(44,81),(45,62)]
    for side in [-1,1]:
        mask = Image.new('L',src.size)
        ImageDraw.Draw(mask).polygon([(x if side<0 else 127-x,y) for x,y in left],fill=255)
        arm = src.copy(); arm.putalpha(ImageChops.multiply(src.getchannel('A'),mask))
        core.paste((0,0,0,0),(0,0),mask)
        angle = side*((150 if side<0 else 33) if glide else 24) + [0,3,0,-3][beat]
        arms.append(arm.rotate(angle,center=(54 if side<0 else 73,56+dy),resample=Image.Resampling.NEAREST))
    out = Image.new('RGBA',src.size)
    for arm in arms: out.alpha_composite(arm)
    # Recortar abaixo do quadril, não esmagar a cabeça/óculos junto com as pernas.
    hip = 89
    for side,(x0,x1) in enumerate([(42,64),(64,85)]):
        leg = src.crop((x0,hip,x1,FOOT+1))
        high = (14 if glide else 23) + [0,1,0,-1][(beat+2*side)%4] - side*2
        leg = leg.resize((leg.width,high),Image.Resampling.NEAREST)
        out.alpha_composite(leg,(x0+(1 if side==0 else -1),hip-1))
    torso = Image.new('L',src.size)
    ImageDraw.Draw(torso).polygon([(0,0),(128,0),(128,52+dy),(71,54+dy),(73,60+dy),
        (71,72),(74,84),(75,hip),(52,hip),(54,78),(55,69),(55,60+dy),(56,54+dy),(0,52+dy)],fill=255)
    core.putalpha(ImageChops.multiply(core.getchannel('A'),torso))
    out.alpha_composite(core.crop((0,0,CELL,hip)),(0,0))
    # Remover ilhotas do contorno da calça/sombra antiga que sobraram ao dobrar o joelho.
    alpha=out.getchannel('A')
    ImageDraw.floodfill(alpha,(64,82),128)
    out.putalpha(alpha.point(lambda a:255 if a==128 else 0))
    return out


for name, index in [('front',0),('back',2)]:
    for key in ('hover','glide'):
        atlases['civil'][key+'-'+name] = [flight_pose(atlases['civil']['views'][index],index==2,beat,key=='glide') for beat in range(4)]
swimmer('civil','civil')
strip('civil','bracelet','player-t-nucleo',foot=276)
strip('civil','pulse','player-10x-q',foot=662,center=True)
strip('civil','echo','player-10x-r',seq=[0,1,1,0],foot=662,center=True)

for skin, title in [('bio_forja','bio'),('dominio','dominio'),('mare','mare')]:
    four_idle(skin, 'player-'+('bio-forja' if title=='bio' else title)+'-lvl1')
    walk, hit = {
        'bio': (['bio-frente-andar-0314','bio-andar-lateral-0315','bio-andar-costas-0315'],
                ['player-bio-ataque-frontal','player-bio-ataque-lateral','player-bio-ataque-costas']),
        'dominio': (['dominio-andar-frente-0316','dominio-andar-lateral-0317','dominio-andar-costas-0317'],
                    ['dominio-ataque-frente-0317','dominio-ataque-lateral-0316','dominio-ataque-costas-0317']),
        'mare': (['mare-andar-'+d+'-0318' for d in ['frente','lateral','costas']],
                 ['mare-ataque-'+d+'-0318' for d in ['frente','lateral','costas']]),
    }[title]
    for d, w, h in zip(['front','right','back'],walk,hit):
        strip(skin,'walk-'+d,w)
        strip(skin,'hit-'+d,h,9 if h.endswith('frontal') else 4,
              seq=[0,2,3,5,7,8] if h.endswith('frontal') else None)
    strip(skin,'transform','player-t-'+title, foot=276)
    swimmer(skin,title)

strip('bio_forja','boost','player-bio-propulsor',foot=276)
strip('bio_forja','diagnose','player-bio-ult-cabos',foot=276)
strip('bio_forja','signature','player-bio-ult-propulsores',foot=276)
strip('dominio','read-views','player-dominio-r',rows=2,row=1)
strip('dominio','signature','player-dominio-ult-lamina',foot=276)
strip('mare','sonar','player-mare-ult-sonar',foot=276)
strip('mare','signature','player-mare-ult-vortice',foot=276)
strip('mare','boost','player-mare-q',rows=2)
strip('mare','boost-back','player-mare-propulsor-costas',foot=276)
strip('mare','dive','nado-mare-submerso',2,height=32,width=114,center=True)
strip('mare','surge','nado-mare-impulso',1,height=33,width=116,center=True)
# Duas poses distintas, não duas colunas: a cabeça aponta para a direita e ao fundo.
strip('mare','stroke-quarter','mare-nado-costas-3d',1,height=42,width=112,center=True)
strip('mare','stroke-quarter-b','mare-nado-costas-3d-b',1,height=42,width=112,center=True)
strip('mare','tread-back','mare-nado-parado-3d',1,height=82)

v='forma_veloz'
side='../../source-art/proximas-animacoes/veloz-lateral'
hit='../../source-art/proximas-animacoes/veloz-ataque-alternativa'
for d,r in [('front',0),('back',2)]:
    strip(v,'walk-'+d,'player-10x-veloz-andar-'+('frente' if r==0 else 'costas'))
    strip(v,'hit-'+d,hit,6,4,r,foot=230)
strip(v,'walk-right',side,6,4,0,foot=210)
strip(v,'bound',side,6,4,1,foot=210)
strip(v,'hit-right',side,6,4,2,foot=215)
strip(v,'shift','player-10x-q',seq=[1,2],center=True)
strip(v,'signature','player-10x-veloz-ultimate',foot=216)

b='forma_bruta'
four_idle(b,'player-10x-bruta-parado',1)
for d,src in [('front','frente'),('back','costas'),('right','lateral')]:
    for key,act in [('walk','andar'),('hit','ataque')]:
        strip(b,key+'-'+d,'player-10x-bruta-'+act+'-'+src,foot=220)
strip(b,'shift','player-10x-bruta-transformacao',foot=220)
strip(b,'signature','player-10x-bruta-ultimate',foot=220)

four_idle('nexo','../npcs/nexo-04-sheet')
strip('nexo','gestures','../npcs/nexo-04-sheet',rows=2,row=1,center=True)

# The generated index addresses real packed cells; gameplay clips/FPS live in sprite-catalog.js.
index = {}
for skin, strips in atlases.items():
    count = sum(map(len,strips.values()))
    cols = min(8, count)
    rows = (count+cols-1)//cols
    sheet = Image.new('RGBA',(CELL*cols,CELL*rows))
    index[skin]={'cols':cols,'rows':rows,'strips':{}}
    offset = 0
    for key,line in strips.items():
        index[skin]['strips'][key]=[offset,len(line)]
        for im in line:
            sheet.paste(im,(offset%cols*CELL,offset//cols*CELL))
            offset += 1
    sheet.save(DEST/(skin+'.png'),optimize=True)
out = ROOT/'js/dimension/sprite-strips.js'
out.write_text('// Gerado por tools/preparar-atlas-limiar.py. [primeira célula, quantidade].\nexport const STRIPS = {\n'+''.join('  '+json.dumps(k)+': '+json.dumps(v, separators=(',',':'))+',\n' for k,v in index.items())+'};\n')
