#!/usr/bin/env python3
"""Fabrique peages.json : les tarifs de péage, de gare à gare et par barrière.

    python3 peages/fabriquer.py <peages-france> <OpenTollData> <Tarifs_ESCOTA.txt> <Tarifs_ASF.txt>

- peages-france : dépôt github.com/HollyFredD/peages-france (ODbL), web/data.json
- OpenTollData  : dépôt github.com/louis2038/OpenTollData (données ODbL), position des gares et liste des barrières à prix fixe
- Tarifs_*.txt  : fichiers officiels de VINCI Autoroutes
- complements.json : ce qui manque ailleurs, recopié des grilles officielles (voir LICENCES.md)
Sources et licences : LICENCES.md. À refaire à chaque hausse des tarifs (1er février en général).
"""
import csv, json, os, re, sys, unicodedata

ici = os.path.dirname(os.path.abspath(__file__))
pf, otd, escota, asf = sys.argv[1:5]
C = json.load(open(os.path.join(ici, 'complements.json'), encoding='utf-8'))
D = json.load(open(os.path.join(pf, 'web', 'data.json'), encoding='utf-8'))
cents = lambda x: round(float(str(x).replace(',', '.')) * 100)
cle = lambda s: re.sub(r'[^A-Z0-9]+', ' ', unicodedata.normalize('NFD', s.upper()).encode('ascii', 'ignore').decode()).strip()
lignes = lambda f: [l for l in csv.reader(open(f, encoding='utf-8-sig'), delimiter=';')][1:]

G, F = [], {}                        # gares [nom, lat, lon], prix {(a, b): [c1, c2, c5]} en centimes
def gare(nom, lat, lon): G.append([nom, round(lat, 4), round(lon, 4)]); return len(G) - 1
def prix(a, b, p):
    if a != b and None not in p: F.setdefault((min(a, b), max(a, b)), p)

# L'A13 et l'A29 sud sont en flux libre : prix par portique, dans « fixes ». Leurs lignes de la grille Sapn ne servent pas.
A13 = {'BEUZEVILLE', 'BONNIÈRES-SUR-SEINE (A13a)', 'BOURG-ACHARD', 'BOURNEVILLE', 'CAEN', 'CAGNY (A813)', 'CHAUFOUR à GAILLON', 'CHENARD (A29)', 'DOZULÉ', 'HEUDEBOUVILLE', 'INCARVILLE / A154', 'LA HAIE-TONDUE',
       'LA RIVIÈRE-SAINT-SAUVEUR (A29)', 'PLATEAU (A29)', 'POISSY / ORGEVAL à MANTES-SUD', "PONT L'EVÊQUE, DEAUVILLE (A132)", 'TANCARVILLE (A131)', 'TOUTAINVILLE', 'TROARN', 'CRIQUEBEUF à MAISON-BRÛLEE / ROUEN LES ESSARTS (A139)'}
# gares de bretelle posées au même endroit qu'une barrière de pleine voie, au prix différent
BRETELLES = {'COUTEVROULT', 'VILLEFRANCHE-VILLE', 'ST QUENTIN FAL. BRETELLE', 'CHIGNIN BRETELLE', 'ST MICHEL MAURIENNE ECH', 'LA BOISSE', 'GERZAT-VILLE'}
ouvert = {cle(r['name']): r for r in csv.DictReader(open(os.path.join(otd, 'parse', 'GLOBAL_toll_info.csv'), encoding='utf-8'), delimiter=';')}
PETITS = {'De', 'Du', 'Des', 'La', 'Le', 'Les', 'Sur', 'Sous', 'En', 'Aux', 'A', 'Et', 'S'}
CORRIGE = {'CURSEILLES EST OUEST A41N': 'Cruseilles (A41)', 'CURSEILLES EST OUEST A410': 'Cruseilles (A410)', 'L UNION': 'L’Union', 'PEAGE DE LA NEGRESSE': 'Biarritz La Négresse', 'ANCENIS PEAGE': 'Ancenis', 'SAINT EXUPERY': 'Saint-Exupéry'}
MOTS = {'Barriere': 'barrière', 'Bretelle': 'bretelle', 'St': 'Saint', 'Ste': 'Sainte', 'Fal\\.': 'Fallavier', 'Beziers': 'Béziers', 'Biere': 'Bière', 'Lancon': 'Lançon', 'Montelimar': 'Montélimar', 'Fecamp': 'Fécamp', 'Orleans': 'Orléans', 'Macon': 'Mâcon', 'Besancon': 'Besançon', 'Chambery': 'Chambéry', 'Corze': 'Corzé', 'Nimes': 'Nîmes', 'Sete': 'Sète', 'Lariviere': 'Larivière', 'Martres Artiere': 'Martres-d’Artière', 'Montlucon': 'Montluçon', 'Chatellerault': 'Châtellerault', 'Tours Centre': 'Tours', 'Alencon': 'Alençon', 'Vitre': 'Vitré', 'Germain les Vergnes?': 'Germain-les-Vergnes'}
def beau(n):                          # « TOURS CENTRE (MONNAIE) » → « Tours Centre (Monnaie) »
    if n in CORRIGE: return CORRIGE[n]
    n = re.sub(r"^PEAGE (DE |DU |D )", '', n); n = re.sub(r"\(p[ée]age d[e'’u] ?([^)]*)\)", r'(\1)', n)
    m = [w if re.fullmatch(r'\(?A\d+\)?|ZI|TGV', w) else w[0] + w[1:].title() if w[:1] == '(' else w.title() for w in re.split(r'(?<=[ \-/])', n)]
    t = ''.join(w.lower() if i and w.strip(' -/') in PETITS else w for i, w in enumerate(m))
    t = re.sub(r"'S\b", "'s", t).replace("'", '’'); t = re.sub(r'^(.*\b(\w+)) \(\2\)$', r'\1', t)
    for a, b in MOTS.items(): t = re.sub(rf'\b{a}\b', b, t)
    return t
fixes = [[n, pts, [cents(x) for x in p], *note] for n, pts, p, *note in C['fixes']]
# barrières à prix fixe de l'ASF, de Cofiroute, d'APRR et d'AREA
tarif = {cle(r['name']): [cents(r['price1']), cents(r['price2']), cents(r['price5'])] for r in csv.DictReader(open(os.path.join(otd, 'parse', 'GLOBAL_data_price_open.csv'), encoding='utf-8'), delimiter=';')}
tarif |= {cle(n): [cents(x) for x in p] for n, p in C['ouverts'].items()}
officiel = {tuple(cents(x) for x in (r[4], r[5], r[8])) for r in lignes(asf) if r[4] != '#N/A'}
sans = []
for n, p in tarif.items():
    o = ouvert.get(n)
    if not o or not o['lat']: sans.append(n); continue
    if o['operator_osm'] in ('ASF', 'Autoroutes du Sud de la France') and tuple(p) not in officiel: print('prix ASF différent du fichier officiel :', n, p)
    fixes.append([beau(n), [[round(float(o['lat']), 4), round(float(o['lon']), 4)]], p])
print('barrières fixes sans position :', sans)

index = {}
seules = {cle(n) for n in tarif} | {'BIARRITZ BARRIERE', 'BENESSE', 'MURET', 'THENON', 'THENON EST', 'L UNION', 'TOULOUSE EST', 'LESTELLE ST MARTORY', 'BIARRITZ ECHANGEUR'}
relies = {}
for a, b, *_ in D['fares']: relies[a] = relies.get(a, 0) + 1; relies[b] = relies.get(b, 0) + 1
for i, g in enumerate(D['gates']):
    if g[1] in A13 or g[2] is None: continue
    if cle(g[1]) in seules and relies.get(i, 0) <= 2: continue
    index[i] = gare(g[1], *C['deplace'].get(g[1], g[2:4]))
for a, b, c1, c2, c3, c4, c5, *_ in D['fares']:
    if a in index and b in index: prix(index[a], index[b], [c1, c2, c5])
nom = lambda n: next(i for i, g in enumerate(G) if g[0] == n)
for a, b, *p in C['paires']: prix(nom(a), nom(b), [cents(x) for x in p])

# Escota : A8, A50, A51, A52, A57. Les tronçons à barrière unique sont dans « fixes »
E = {n: gare(n, *p) for n, p in C['escota'].items()}
for _, a, _, b, c1, c2, _, _, c5 in lignes(escota):
    a, b = (unicodedata.normalize('NFD', x.strip()).encode('ascii', 'ignore').decode() for x in (a, b))
    if a in E and b in E: prix(E[a], E[b], [cents(c1), cents(c2), cents(c5)])

# A65 : ses gares, et le prolongement par l'A62 et l'A64 (un seul ticket)
A = C['alienor']; noms = list(A['gares']); N = {}
for n, o in A['gares'].items():
    if o: o = ouvert[cle(o)]; N[n] = gare(n + ' (A65)', float(o['lat']), float(o['lon']))
T = {}
for i in range(1, len(noms)):
    for j in range(i):
        p = [A[c][i - 1][j] for c in ('c1', 'c2', 'c5')]
        if None not in p: T[noms[i], noms[j]] = T[noms[j], noms[i]] = [cents(x) for x in p]
        if None not in p and noms[i] in N and noms[j] in N: prix(N[noms[i]], N[noms[j]], [cents(x) for x in p])
bout = {'LIMITE A62-A65': {}, 'LIMITE A64-A65': {}}
for _, a, _, b, *p in lignes(asf):
    for x, y in ((a, b), (b, a)):
        if x in bout and p[0] != '#N/A' and any(g[0] == y for g in G): bout[x][nom(y)] = [cents(p[k]) for k in (0, 1, 4)]
plus = lambda *l: [sum(x) for x in zip(*l)]
for n in N:
    for lim, ext in (('LIMITE A62-A65', 'LANGON'), ('LIMITE A64-A65', 'PAU')):
        if (n, ext) in T:
            for y, p in bout[lim].items(): prix(N[n], y, plus(p, T[n, ext]))
for x, p in bout['LIMITE A62-A65'].items():
    for y, q in bout['LIMITE A64-A65'].items():
        prix(x, y, plus(p, T['LANGON', 'PAU'], q))

groupes = [[n, [[la, lo, cents(a), cents(b), cents(c)] for la, lo, a, b, c in pts], [cents(x) for x in p], *([r[0] if r else '']), [cents(x) for x in r[1]] if len(r) > 1 and r[1] else None, r[2] if len(r) > 2 else 2]
           for n, pts, p, *r in C['groupes']]
# les gares sans aucun tarif ne servent à rien
util = {i for k in F for i in k}; garde = [i for i in range(len(G)) if i in util]; rang = {i: k for k, i in enumerate(garde)}
par = {}
for (a, b), p in sorted(F.items()): par.setdefault(rang[a], []).extend([rang[b], *p])
sortie = {'maj': '2026-06-01', 'gares': [[beau(G[i][0]), *G[i][1:], *([1] if G[i][0] in BRETELLES else [])] for i in garde], 'prix': [par.get(i, []) for i in range(len(garde))], 'fixes': fixes, 'groupes': groupes}
f = os.path.join(ici, 'peages.json')
json.dump(sortie, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(garde), 'gares,', len(F), 'tarifs,', len(fixes), 'barrières fixes,', len(groupes), 'groupes,', os.path.getsize(f) // 1024, 'Ko')
