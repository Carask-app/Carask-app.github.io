#!/usr/bin/env python3
"""Fabrique catalogue.json et versions/*.json.

  python3 fabriquer.py <vehiclesdb> <ademe.json> <dossier rdw> <openvehicle.db> <df_VEH0220.csv> <df_VEH0270.csv> <open-ev-data/src>

Modèles : complements-auto.txt et complements-moto.txt (type|Marque|Modèle=autre écriture/autre écriture,...), à compléter à la main.
Les registres servent à classer les modèles du plus au moins courant, à trouver leurs années et à décrire leurs versions.
Une version n'est écrite que si un registre la contient : aucune n'est inventée.

catalogue.json : {type: [[marque, rang, versions ? 1 : 0, [[modèle, 1re année, dernière année, carrosserie, autres écritures], ...]], ...]}
versions/<type>-<marque>.json : {modèle: [[nom, énergie, ch, 1re année, dernière année, 1 si le nom n'a été vu qu'au Royaume-Uni], ...]}, énergie = rang dans ENERGIES (app.js), années à 0 si elles ne sont pas connues."""
import collections, csv, json, math, pathlib, re, sqlite3, sys, unicodedata

VDB, ADEME, RDW, OVD, GB, GB_NEUFS, EV = map(pathlib.Path, sys.argv[1:8]); ICI = pathlib.Path(__file__).parent
PAYS = {'lu', 'es', 'nl', 'de', 'ch', 'gb', 'fi', 'no', 'ie'}
ESSENCE, DIESEL, HYBRIDE, ELEC, GPL, E85, AUTRE = range(7)
TYPES = ['auto', 'utilitaire', 'moto', 'quad', 'sanspermis', 'campingcar']
COURANTES = {
  'auto': 'Renault,Peugeot,Citroën,Dacia,Volkswagen,Toyota,Audi,BMW,Mercedes-Benz,Ford,Opel,Fiat,Nissan,Hyundai,Kia,SEAT,Škoda,Mini,Suzuki,Volvo',
  'utilitaire': 'Renault,Peugeot,Citroën,Fiat,Ford,Mercedes-Benz,Volkswagen,Opel,Iveco,Nissan,Toyota,Dacia',
  'moto': 'Yamaha,Honda,BMW,Kawasaki,Suzuki,Triumph,Ducati,KTM,Harley-Davidson,Piaggio,Peugeot,MBK,Vespa,Kymco,SYM,Aprilia,Royal Enfield,Husqvarna',
  'quad': 'Yamaha,Polaris,Can-Am,CFMoto,Kymco,Honda,Suzuki,Kawasaki,TGB,Linhai',
  'sanspermis': 'Aixam,Ligier,Microcar,Chatenet,Citroën,Bellier',
  'campingcar': 'Pilote,Challenger,Chausson,Rapido,Hymer,Bürstner,Adria,Carado,Sunlight,Dethleffs,Fiat,Volkswagen'}
ALIAS = json.loads((ICI / 'marques.json').read_text())
SUV = re.compile(r'^(2008|3008|5008|4007|4008|E-2008|E-3008|E-5008|Captur|Kadjar|Koleos|Austral|Symbioz|Arkana|Rafale|Duster|Bigster|C3 Aircross|C4 Aircross|C5 Aircross|ë-C3 Aircross|C-Crosser|DS 7.*|DS 3 Crossback|T-Roc|T-Cross|Tiguan.*|Taigo|Tayron|Touareg|ID\.4|ID\.5|Q\d.*|SQ\d|RSQ\d|X\d|iX\d?|XM|GL[A-Z]|EQ[ABC]|ML|GL|Kuga|Puma|EcoSport|Edge|Explorer|Qashqai|Juke|X-Trail|Ariya|Murano|Pathfinder|Patrol.*|Terrano|RAV4|C-HR|Yaris Cross|Corolla Cross|Highlander|Land Cruiser.*|Tucson|Kona|Santa Fe|Bayon|ix35|ix20|Sportage|Sorento|Stonic|Niro|XCeed|EV9|Ateca|Arona|Tarraco|Formentor|Terramar|Kodiaq|Karoq|Kamiq|Enyaq.*|Elroq|Yeti|Mokka.*|Crossland.*|Grandland.*|Frontera|Antara|500X|Renegade|Compass|Avenger|Cherokee|Grand Cherokee|Wrangler|Vitara|Grand Vitara|S-Cross|SX4.*|Ignis|Jimny|XC\d+|EX\d+|Countryman|Model [XY]|CX-\d+|CR-V|HR-V|ZR-V|Forester|XV|Crosstrek|Macan|Cayenne|Stelvio|Tonale|Junior|ZS|HS|EHS|Evoque|Defender.*|Discovery.*|Range Rover.*|Freelander|Levante|Grecale|Urus|[EF]-Pace|I-Pace|ASX|Outlander|Eclipse Cross|Pajero.*|UX|NX|RX|LBX|Atto \d|Seal U.*)$')
FORME = {'suv': 'suv', 'sedan': 'berline', 'wagon': 'break', 'sedan|wagon': 'berline', 'hatchback': 'citadine', 'pickup': 'utilitaire', 'hatchback|wagon': 'citadine'}

plat = lambda s: re.sub(r'[^a-z0-9+#]', '', unicodedata.normalize('NFD', str(s).lower().replace('ø', 'o')).encode('ascii', 'ignore').decode())
cle = lambda m: ALIAS.get(plat(m), plat(m))
chevaux = lambda kw: round(kw * 1.35962)

def lire():
  L = {t: {} for t in TYPES}
  for f in ('complements-auto.txt', 'complements-moto.txt'):
    for l in (ICI / f).read_text().splitlines():
      if not l or l[0] == '#': continue
      t, marque, corps = l.split('|', 2)
      for x in corps.split(','):
        nom, _, autres = x.partition('=')
        L[t].setdefault(marque, {}).setdefault(nom.strip(), []).extend(y.strip() for y in autres.split('/') if y.strip())
  return L

MOTS = re.compile(r'[^\W_]+|\+|#')
class Trouve:
  """Reconnaît le modèle le plus long au début d'une désignation ; rend (modèle, reste de la désignation)."""
  def __init__(s, modeles, marque):
    s.d, s.m = {}, plat(marque)
    for n, autres in modeles.items():
      for x in [n, *autres]: s.d.setdefault(plat(x), n)
    for n in modeles: s.d[plat(n)] = n
  def __call__(s, t):
    t = t.strip()
    for p in ('NOUVELLE ', 'NOUVEAU ', 'NOUVEL ', 'NEW ', 'ALL NEW '):
      if t.upper().startswith(p) and plat(t) not in s.d: t = t[len(p):]
    k = plat(t)
    if k.startswith(s.m) and k != s.m and s.m != 'mini':
      for i in range(1, len(t) + 1):
        if plat(t[:i]) == s.m:
          if len(s.m) > 2 or not t[i:i + 1].isalnum(): t = t[i:].strip(' -')
          break
    for e in reversed([m.end() for m in MOTS.finditer(t)]):
      n = s.d.get(plat(t[:e]))
      if n:
        # « SWIFT SPORT » est une écriture de Swift : « SPORT » fait partie de la version
        p = plat(n); i = next((i for i in range(1, e) if plat(t[:i]) == p), e) if plat(t[:e]).startswith(p) else e
        return n, t[i:].strip(' -_./')
    c = plat(t)
    for i in range(len(c) - 1, 2, -1):  # code suivi de lettres : XL750C, CB500FA
      if c[:i] in s.d and c[i - 1].isdigit() and c[i].isalpha():
        j = next(j for j in range(1, len(t) + 1) if plat(t[:j]) == c[:i])
        return s.d[c[:i]], t[j:].strip(' -_./')
    return None, t

LISTE = lire()
CHERCHE = {t: {cle(m): (m, Trouve(x, m)) for m, x in M.items()} for t, M in LISTE.items()}
LISTE_K = [(t, m, n) for t, M in LISTE.items() for m, x in M.items() for n in x]
VU = collections.Counter(); ANNEES = {}; CORPS = {}; VERSIONS = collections.defaultdict(dict)

def reconnait(types, marque, nom):
  """Tous les types où la désignation est reconnue : un Trafic se vend en voiture et en utilitaire."""
  p = cle(marque)
  if p == 'piaggio' and nom.upper().startswith(('VESPA', 'GILERA')): p, nom = nom.split()[0].lower(), nom.split(' ', 1)[-1]
  r = []
  for t in types:
    if p in CHERCHE[t]:
      m, f = CHERCHE[t][p]; n, reste = f(nom)
      if n: r.append(((t, m, n), reste))
  return r

def annees(k, a, b):
  x = ANNEES.setdefault(k, [a, b]); x[0] = min(x[0], a); x[1] = max(x[1], b)

SIGLES = {'GTI', 'GTD', 'GTE', 'GTS', 'RS', 'ST', 'STI', 'AMG', 'VTS', 'VTI', 'HDI', 'TDI', 'TDCI', 'DCI', 'TCE', 'TSI', 'TFSI', 'FSI', 'CDI', 'CDTI', 'JTD', 'MPI', 'VVT', 'BVA', 'DSG', 'EDC', 'ABS', 'SW', 'CC', 'SLINE', 'VTC', 'AWD', 'ESP', 'WRC', 'OPC', 'GSI', 'TDI', 'GLX', 'GLS', 'GTR', 'GT', 'LWB', 'SWB', 'BVR', 'DCT', 'CVT', 'EAT6', 'EAT8', 'THP', 'BHDI', 'JTDM', 'TDDI', 'TDV6', 'SDV6', 'SRT', 'GPL', 'GNV', 'MHEV', 'PHEV', 'TDS', 'GTV', 'XSI', 'GRD', 'STD', 'SRI', 'CRDI', 'CGI', 'KOMP', 'DTI', 'DI-D', 'DID', 'TBI', 'TD5', 'SDI', 'SPG', 'CTDI', 'I-CTDI', 'I-DTEC', 'VTEC', 'HSE', 'SVR', 'SE', 'XDRIVE', 'BLUEHDI'}
JOLI = {'XDRIVE': 'xDrive', 'SDRIVE': 'sDrive', 'BLUEHDI': 'BlueHDi', 'HDI': 'HDi', 'EHDI': 'e-HDi', 'E-HDI': 'e-HDi', 'DCI': 'dCi', 'TCE': 'TCe', 'PURETECH': 'PureTech', 'ECOBOOST': 'EcoBoost', 'TDCI': 'TDCi', 'CRDI': 'CRDi', 'I-DTEC': 'i-DTEC', 'I-CTDI': 'i-CTDi', 'DI-D': 'DI-D', 'QUATTRO': 'quattro', '4MOTION': '4Motion', '4MATIC': '4Matic', 'JTDM': 'JTDm', 'MULTIJET': 'MultiJet', 'TWINAIR': 'TwinAir', 'E-TECH': 'E-Tech', 'BUSINESS': 'Business', 'GTI': 'GTI', 'AIR': 'Air', 'MAX': 'Max', 'YOU': 'You', 'ONE': 'One', 'ICE': 'Ice', 'PRO': 'Pro', 'TOP': 'Top', 'FUN': 'Fun', 'GT-LINE': 'GT-Line', 'ST-LINE': 'ST-Line', 'R-LINE': 'R-Line', 'N-LINE': 'N Line', 'E-TRON': 'e-tron'}
def mot(w):
  u = w.upper()
  if u in JOLI: return JOLI[u]
  if w != u: return w  # la casse d'origine est voulue
  if u in SIGLES or len(u) < 4 or not u.replace('-', '').isalpha() or not re.search('[AEIOUY]', u): return u
  return '-'.join(x.capitalize() for x in u.split('-'))

RETIRE = re.compile(r'\(\s*\d+(?:[.,]\d+)?\s*(?:ch|cv)?[^)]*\)|\(?\b\d+\s*(?:ch|cv)\b\)?|\b\d\s*/\s*\d\s*(?:P|PL|PORTES|PLACES)\b|\b\d\s?-?(?:P|PL|PTES|PORTES|PLACES|PORTIERES)\b\.?|\b[1-2]\dp\b|\bPneus?.*$|\b\d{2,3}\s?(?:g|gr)(?:/km)?\b|\bBV?M\s?[4-7]?V?\b|\bBV\s?[4-7]\b|\bBV[4-7]M\b|\bFAP\b|\bDPF\b|\bEURO\s?\d\w?\b|\bE[456]\b|\bSTART\s?[&/]?\s?STOP\b|\bSTOP\s?(?:&|/|AND)?\s?START\b|\bS&S\b|\bS/S\b|\bSTT\b|\bCG\b|\bNOUV(?:ELLE|EAU|EL)\b|\bVP\b|\bN1\b|\bM1\b|\bECO\s?[2²]\b|\b\d{3}/\d{2}\b.*$|\b\d (?:RAPPORTS|VITESSES)\b|\bMY\s?\d+\b|\bJANTES.*$|\bDIRECTION ASSISTEE\b|\bBOITE MECANIQUE\b|\bBOÎTE MÉCANIQUE\b', re.I)
CARROSSIER = re.compile(r'\b(?:TERBERG|OLMEDO|FOCACCIA|WAV|AUTOSCUOLA|FCA ITALY|COMM?\b|COMMERCIAL|TRIPOD|BIERMAN|BRIK|TRIBUS|VINK|KIRCHHOFF|GRUAU|DANGEL|HYMER|PILOTE|RAPIDO|BURSTNER|DETHLEFFS|ADRIA|CARTHAGO|WESTFALIA|PARAVAN|VEIGEL|LIBERTY|AMBULANCE|MOBILITY|PIMAS|KLUBB|REIMO|TPMR|LIJKWAGEN|ROLSTOEL\w*|TAXI|BINZ|PEARLE|SNOEKS|ORTEC|BRABUS|KREMER)\b', re.I)
ACCENTS = {ord(a): b for a, b in {'‚': 'é', 'Œ': 'î', 'Š': 'è', '\x90': 'É', '\ufffd': 'É', '…': 'à', '‡': 'ç', 'ˆ': 'ê'}.items()}  # vieux fichiers de l'ADEME
def net(t):
  if 'Ã' in t:  # texte UTF-8 relu comme du latin
    try: t = t.encode('cp1252').decode('utf-8')
    except UnicodeError: pass
  t = RETIRE.sub(' ', t.replace('’', "'").translate(ACCENTS).replace('COUP?', 'COUPÉ'))
  t = re.sub(r'\b(\d)[.,](\d)\s?[Ll](?:itres?)?\b', r'\1.\2', t); t = re.sub(r'\b(\d),(\d)\b', r'\1.\2', t)
  t = re.sub(r'\b(\d\.\d)([A-Za-z])', r'\1 \2', t)
  t = re.sub(r'\bBVA\s?\d?\b|\bAUTOMATIQUE\b|\bAUTOMATIC\b|\bAUTOMAAT\b', 'BVA', t, flags=re.I)
  t = re.sub(r'\b(?:U9|E2|S6|KAT|CAT|INJ|INCL|BEV)\b', ' ', t)  # normes et codes d'homologation
  t = re.sub(r'\(\s*\)|["*;_]', ' ', t)
  t = re.sub(r'\s+[/+&-]+(?=\s|$)|(?<=\s)[/+&.,-]+\s', ' ', ' ' + t + ' ')
  if t.count('(') != t.count(')'): t = re.sub('[()]', ' ', t)
  l = []
  for w in t.split():
    w = mot(w)
    if not l or w.lower() != l[-1].lower(): l.append(w)
  return ' '.join(l).strip(' -/.,+&!')

FRANCAIS = collections.defaultdict(set)  # mots des désignations françaises, par marque
FAITS = collections.defaultdict(dict)  # ce qu'un registre dit d'un modèle même sans nom de version : (énergie, ch, cm³) → [nombre, années]
CYLINDRES = collections.defaultdict(collections.Counter)
BANDES = collections.defaultdict(collections.Counter)  # tranche de cylindrée du registre britannique, quand rien de plus précis n'existe
def version(k, nom, energie, ch, a, b, source, poids=1):
  if CARROSSIER.search(nom): return
  if len(nom) > 60: nom = nom[:60].rsplit(' ', 1)[0]
  c = (plat(nom), energie, ch); v = VERSIONS[k]
  if c in v:
    x = v[c]; x[3], x[4] = (min(x[3], a), max(x[4], b)) if a and x[3] else (x[3] or a, x[4] or b); x[5].add(source); x[6] += poids
  else: v[c] = [nom, energie, ch, a, b, {source}, poids]

# ---------- ADEME : désignations commerciales françaises ----------
def energie_ademe(e):
  e = e.upper()
  if '+ELEC' in e or 'ELEC+' in e or e in ('EH', 'GH', 'EE', 'GL'): return HYBRIDE
  if e in ('EL', 'ELECTRIC'): return ELEC
  if e in ('GO', 'GAZOLE'): return DIESEL
  if e in ('FE', 'SUPERETHANOL'): return E85
  if 'GP' in e or 'G.P.L' in e: return GPL
  if 'GN' in e: return AUTRE
  return ESSENCE
for an, marque, _, nom, e, kw, boite, _ in json.loads(ADEME.read_text()):
  if re.search(r'[A-Z]\d{3}\.\d', nom): continue
  e = energie_ademe(e); m = re.search(r'\b(\d{2,4})\s?ch\b', nom, re.I)
  # la puissance d'un hybride ou d'un électrique n'est pas comparable d'un registre à l'autre : seulement si elle est écrite
  ch = int(m[1]) if m else chevaux(kw) if kw and e not in (HYBRIDE, ELEC) else 0
  for k, reste in reconnait(['auto', 'utilitaire'], marque, nom):
    if CARROSSIER.search(reste): continue
    r = net(reste)
    if k[1] == 'Dacia': r = re.sub(r'^[1-3] ', '', r)  # Sandero 2 dCi
    if boite.startswith('A') and not re.search(r'BVA|DSG|EDC|tronic|EAT|DCT|CVT|BVR|PDK|DKG|Powershift|EGS|BMP|Quickshift', r, re.I): r = (r + ' BVA').strip()
    annees(k, an, an); version(k, r, e, ch, an, an, 'ademe'); VU[k] += 3; FRANCAIS[k[1]].update(map(plat, r.split()))

# ---------- RDW : tout ce qui est immatriculé aux Pays-Bas, anciennes et motos comprises ----------
def moteur(m):
  f = {x['f']: x for x in m if x['f']}
  if not f: return None
  if 'Elektriciteit' in f: return (HYBRIDE if len(f) > 1 and 'Waterstof' not in f else ELEC, 0)
  x = f.get('Benzine') or f.get('Diesel') or next(iter(f.values()))
  p = float(x['p'] or 0)
  return ({'Benzine': ESSENCE, 'Diesel': DIESEL, 'LPG': GPL, 'Alcohol': E85}.get(x['f'], AUTRE), chevaux(p) if p >= 1 else 0)
ENTREE = {'auto': ['auto', 'utilitaire', 'sanspermis'], 'van': ['utilitaire', 'auto'], 'moto': ['moto', 'quad'], 'brom': ['moto', 'sanspermis', 'quad'], 'drie': ['quad', 'moto', 'sanspermis']}
MOT_NL = re.compile(r'\b(?:KW|PK|DEURS|AUT|GESLOTEN|OPEN|WAGEN|BESTEL|DUBBELE|CABINE|LAADBAK|ZIJSPAN|KIPPER|CHASSIS|NEDERLAND|UITV\w*|TYPE|SERIE|REEKS)\b', re.I)
ANNEES_NL = {}
def bornes(c):
  """Premières et dernières années de vente : un import ou une date mal saisie (moins de 2 % de la meilleure année) ne compte pas."""
  seuil = max(c.values()) * .02; l = [a for a, n in c.items() if n >= seuil]; return min(l), min(max(l), 2026)
VENDU = {1149: 12, 1148: 12, 1248: 13, 1749: 18, 1849: 19}  # cylindrées que les constructeurs arrondissent autrement
cylindree = lambda cc: VENDU.get(cc, round(cc / 100))
litres = lambda c: f'{c / 10:.1f}'
brut = collections.defaultdict(lambda: [0, collections.Counter(), collections.Counter()])
for genre, types in ENTREE.items():
  for x in json.loads((RDW / f'{genre}.json').read_text()):
    if 'a' not in x or 'b' not in x: continue
    n = int(x['n']); an = {int(y): c for y, c in (x.get('y') or {x['a'][:4]: 1, x['b'][:4]: 1}).items() if int(y) >= 1900}
    for k, reste in reconnait(types, x['merk'], x.get('handelsbenaming', '')):
      if not an: continue
      VU[k] += n
      ANNEES_NL.setdefault(k, collections.Counter()).update(an)
      cc = int(x.get('cilinderinhoud') or 0); r = '' if MOT_NL.search(reste) or CARROSSIER.search(reste) else net(reste)
      if re.search(r'[/,;:]|\d{4,}|^\W', r) or len(r) > 28 or len(r.split()) > 4: r = ''
      if types[0] in ('moto', 'quad'):
        r = re.sub(r'\([^)]*\)|\b' + re.escape(str(cc)) + r'\b', ' ', r)
        r = ' '.join(w for w in r.split() if len(w) > 2 or w.upper() in {'SP', 'SE', 'GT', 'RR', 'RS', 'RT', 'LT', 'LE', 'SM', 'XT', 'GS', 'GP', 'EX', 'II', 'R'})
      if genre in ('auto', 'van') and cc >= 500:
        r = re.sub(r'\b\d\.\d\b', '', r).strip()
      for m in x['m']:
        q = moteur(m)
        if not q and genre in ('moto', 'brom') and cc: w = FAITS[k].setdefault((ESSENCE, 0, cc), [0, collections.Counter()]); w[0] += n / len(x['m'])
        if not q: continue
        w = FAITS[k].setdefault((*q, cc), [0, collections.Counter()]); w[0] += n / len(x['m']); w[1].update(an)
        z = brut[(k, plat(re.sub(r'\s+', ' ', r)), q[0], q[1], cylindree(cc) if genre in ('auto', 'van') else cc)]
        z[0] += n / len(x['m']); z[1].update(an); z[2][re.sub(r'\s+', ' ', r)] += n
# modèles rares, un seul exemplaire parfois : deuxième relevé, moteur seulement
rares = RDW / 'rares.json'
for x in json.loads(rares.read_text()) if rares.exists() else []:
  if 'a' not in x: continue
  n = int(x['n']); an = collections.Counter({int(x['a'][:4]): 1, int(x['b'][:4]): 1})
  for k, _ in reconnait(ENTREE[x['genre']], x['merk'], x.get('handelsbenaming', '')):
    cc = int(x.get('cilinderinhoud') or 0); q = moteur(x['m'][0]) or ((ESSENCE, 0) if cc and k[0] in ('moto', 'quad') else None)
    if not q: continue
    VU[k] += n; ANNEES_NL.setdefault(k, collections.Counter()).update(an)
    w = FAITS[k].setdefault((*q, cc), [0, collections.Counter()]); w[0] += n
    if not cc and int(x.get('aantal_cilinders') or 0) > 1: CYLINDRES[k][(q[0], int(x['aantal_cilinders']))] += n
plus = collections.Counter()
for (k, *_), z in brut.items(): plus[k] = max(plus[k], z[0])
for (k, _, e, ch, c), (n, an, noms) in brut.items():
  a, b = bornes(an)
  if ch < (8 if k[0] in ('auto', 'utilitaire') else 2): ch = 0
  deux = k[0] in ('moto', 'quad', 'sanspermis'); r = noms.most_common(1)[0][0]
  if deux:
    if n < 2 and VU[k] > 10: continue
    if not r and n < .02 * plus[k]: continue
    nom = ' '.join(filter(None, [r, f'{c} cm³' if c and str(c) not in k[2] + r else '']))
  else:
    if n < (5 if r else 8) and VU[k] > 60: continue
    nom = ' '.join(filter(None, [litres(c) if 5 <= c < 90 else '', r]))
  version(k, nom, e, ch, a, b, 'rdw', n)

# ---------- openvehicle-data : voitures neuves de 2019 à 2025 ----------
base = sqlite3.connect(OVD)
NRJ = {'petrol': ESSENCE, 'diesel': DIESEL, 'hybrid': HYBRIDE, 'phev': HYBRIDE, 'electric': ELEC, 'lpg': GPL, 'cng': AUTRE, 'hydrogen': AUTRE, 'other': AUTRE}
for marque, modele, f, cc, kw, a, b in base.execute("select b.name, m.name, e.fuel, e.displacement_cc, e.power_kw, min(v.year_from), max(coalesce(v.year_to, v.year_from)) from variants v join generations g on g.id = v.generation_id join models m on m.id = g.model_id join brands b on b.id = m.brand_id join engines e on e.id = v.engine_id group by 1, 2, 3, 4, 5"):
  e = NRJ[f]; gaz = 'GNV' if f == 'cng' else ''
  for k, reste in reconnait(['auto', 'utilitaire'], marque, modele):
    annees(k, a, b); version(k, ' '.join(filter(None, [litres(cylindree(cc)) if cc else '', net(reste), gaz])), e, chevaux(kw) if kw and e not in (HYBRIDE, ELEC) else 0, a, b, 'ovd')

# ---------- Registre britannique : finitions, électriques et motos ----------
FR_GB = {'AUTO': 'BVA', 'S-A': 'BVA', 'SEMI-AUTO': 'BVA', 'LNCH': 'LAUNCH', 'SRS': 'SERIES', 'LNG': 'LONG', 'RNGE': 'RANGE', 'PERFORM': 'PERFORMANCE', 'ED': 'EDITION', 'PREM': 'PREMIUM', 'QUAT': 'QUATTRO', 'EV': '', 'PHEV': '', 'HEV': '', 'MHEV': '', 'ISG': '', 'BASE': '', 'D-QUE': 'DYNAMIQUE', 'EXCLUSIV': 'EXCLUSIVE'}
NRJ_GB = {'PETROL': ESSENCE, 'DIESEL': DIESEL, 'BATTERY ELECTRIC': ELEC, 'GAS': GPL, 'FUEL CELL ELECTRIC': AUTRE}
def lignes_gb(f):
  with open(f, encoding='cp1252', newline='') as g:
    l = csv.DictReader(g); ans = [c for c in l.fieldnames if c.isdigit()]
    for x in l:
      if x['Model'] != 'MODEL MISSING' and x['BodyType'] in ('Cars', 'Light goods vehicles', 'Motorcycles') and x['Fuel'] != 'OTHER FUEL TYPES':
        yield (x['BodyType'], x['Make'], x['Model'], x['Fuel']), int(x['EngineSizeSimple']) if x['EngineSizeSimple'].isdigit() else 0, {int(a): int(x[a]) for a in ans if x[a].isdigit() and int(x[a])}
NEUFS = collections.defaultdict(collections.Counter); PARC = collections.defaultdict(collections.Counter)
for c, _, v in lignes_gb(GB_NEUFS): NEUFS[c].update(v)
for c, cc, v in lignes_gb(GB): PARC[c][cc] += max(v.values(), default=0)
KAWA = {'ABS', 'SE', 'RS', 'SP', 'ST', 'LTD', 'GTR', 'SX', 'RR', 'KRT', 'TR', 'CAFE', 'R', 'X', 'S', 'L', 'H2', 'PLUS', 'SR', 'EX'}
def sans_code(marque, t):
  """Retire les codes d'usine et de millésime collés aux noms des motos : « Z900 FRFBN », « 125 DUKE 23 »."""
  if marque == 'Kawasaki': t = ' '.join(w for w in t.split() if w in KAWA or not re.fullmatch(r'[A-Z]{1,5}\d?[A-Z]{0,3}', w) or len(re.findall('[AEIOUY]', w)) > 1 and len(w) > 4)
  if marque in ('KTM', 'Husqvarna', 'Gas Gas', 'Husaberg', 'Beta', 'Sherco', 'Rieju'): t = re.sub(r'\b(?:[01]\d|2[0-6])\b(?!/)', ' ', t)
  if marque == 'Suzuki': t = re.sub(r'\b[A-Z]{1,4}([KLM]\d)\b', r'\1', t); t = re.sub(r'\b(?:R[A-Z]|RZ)\b(?=.*\b[KLM]\d)', ' ', t)
  return t.strip()
def dedans(marque, nom):
  """Moto dont le nom de vente suit le code d'usine : « GSX 800 RQM3 GSX-8S »."""
  p = cle(marque)
  if p not in CHERCHE['moto']: return []
  m, f = CHERCHE['moto'][p]; j = [x.span() for x in MOTS.finditer(nom)]
  for long in range(len(j) - 1, 0, -1):
    for i in range(1, len(j) - long + 1):
      t = plat(nom[j[i][0]:j[i + long - 1][1]]); n = f.d.get(t)
      if n and len(t) >= 5 and re.search('[a-z]', t): return [(('moto', m, n), nom[j[i + long - 1][1]:].strip(' -_./()'))]
  return []
anglais = collections.defaultdict(lambda: [0, collections.Counter(), collections.Counter()])
for (corps, marque, nom, f), ccs in PARC.items():
  n = sum(ccs.values()); e = NRJ_GB.get(f, HYBRIDE)
  if n < 1: continue
  marque = re.sub(r' \(.*', '', marque)
  for k, reste in (dedans(marque, nom) if corps == 'Motorcycles' else []) or reconnait({'Cars': ENTREE['auto'], 'Motorcycles': ['moto', 'quad', 'sanspermis']}.get(corps, ENTREE['van']), marque, nom):
    if CARROSSIER.search(reste): continue
    deux = k[0] in ('moto', 'quad', 'sanspermis'); bande = ccs.most_common(1)[0][0]
    # la cylindrée britannique est une tranche de 100 cm³ : elle n'est écrite que si le registre néerlandais n'en connaît qu'une dans cette tranche
    vues = collections.Counter()
    for (e2, _, cc), (m, _) in FAITS[k].items():
      if cc and bande and math.ceil(cc / 100) * 100 == bande and (e2 == e or HYBRIDE in (e, e2)): vues[cc if deux else cylindree(cc)] += m
    exact = next((c for c, m in vues.items() if m >= .9 * sum(vues.values())), 0)
    if deux: reste = sans_code(k[1], reste)
    r = net(' '.join(FR_GB.get(w, w) for w in re.sub(r'\((?!\d+KW)[^)]*\)', ' ', reste).split()))
    if deux:
      r = ' '.join(w for w in r.split() if w != str(exact)); connu = True
      nom2 = ' '.join(filter(None, [r, f'{exact} cm³' if exact and str(exact) not in k[2] + r else '']))
    else:
      r = re.sub(r'\b\d\.\d\b', '', r).strip() if exact else r; connu = all(plat(w) in FRANCAIS[k[1]] or w in ('BVA', 'AWD', 'RWD') for w in r.split())
      nom2 = ' '.join(filter(None, [litres(exact) if exact and e != ELEC else '', r]))
    if not VU[k]: VU[k] = 1
    if bande: BANDES[k][(e, bande)] += ccs[bande]
    z = anglais[(k, plat(nom2), e, connu)]; z[0] += n; z[1].update(NEUFS[(corps, marque, nom, f)]); z[2][nom2] += n
    w = FAITS[k].setdefault((e, 0, exact if deux else 0), [0, collections.Counter()]); w[0] += n * .05
sans_nom = {k for k in LISTE_K if not any(re.search(r'[^\W\d]{2}', x[0].replace('cm³', '')) for x in VERSIONS.get(k, {}).values())}
groupes = collections.defaultdict(list)
for (k, _, e, connu), z in anglais.items(): groupes[k].append((z[0], e, connu, z[1], z[2].most_common(1)[0][0]))
for k, l in groupes.items():
  deux = k[0] in ('moto', 'quad', 'sanspermis'); l.sort(key=lambda x: (-x[0], x[4])); haut = l[0][0]; elec = any(x[1] == ELEC and x[5] != {'ovd'} and x[0] for x in VERSIONS.get(k, {}).values()); pris = 0
  for n, e, connu, an, nom in l:
    if not nom: continue
    if not deux:
      if k not in sans_nom and not (e == ELEC and not elec):
        # le modèle a déjà ses versions françaises : seulement les finitions vendues depuis 2016 dont tous les mots existent en France
        if not connu or n < 100 or sum(m for a, m in an.items() if a >= 2016) < .3 * n or not re.search(r'[^\W\d]{2}', nom): continue
      elif n < .002 * haut: continue
      if pris >= 60: continue
    elif n < .003 * haut or pris >= 40: continue
    pris += 1; a = [a for a, m in an.items() if m >= .02 * max(an.values())]; a, b = (min(a), max(a)) if a else (0, 0)
    if a == 2015 or sum(an.values()) < .3 * n: a = b = 0  # peu d'immatriculations récentes : des imports, pas des années de vente. le fichier commence en 2015 : vendue avant aussi, sans date connue
    if a: annees(k, a, b)
    version(k, nom, e, 0, a, b, 'gb' if connu else 'gb seul', n)

# ---------- open-ev-data : variantes et batteries des électriques ----------
for f in sorted(EV.glob('*/*/base.json')):
  base_ev = json.loads(f.read_text())
  if base_ev.get('vehicle_type', 'passenger_car') != 'passenger_car': continue
  for g in sorted(f.parent.glob('[0-9]*/*.json')):
    d = json.loads(g.read_text()); an = int(g.parent.name); v = (d.get('variant') or {}).get('name') or ''; t = (d.get('trim') or {}).get('name') or ''
    b = d.get('battery') or {}; kwh = b.get('pack_capacity_kwh_net') or b.get('pack_capacity_kwh_gross')
    nom = ' '.join(dict.fromkeys([x for x in (t if t not in ('Base', 'Standard') and plat(t) not in plat(v) else '', v) if x])); nom = re.sub(r'\b[\d.]+ ?kWh\b', '', nom).strip()
    nom = ' '.join(filter(None, [nom, f'{kwh:g} kWh'.replace('.', ',') if kwh else '']))
    if not nom: continue
    for k, reste in reconnait(['auto'], base_ev['make']['name'], base_ev['model']['name']):
      if reste and plat(reste) not in ('', 'ev', 'etech', 'electric'): continue
      version(k, nom, ELEC, 0, an, an, 'oev', 1)

# ---------- VehiclesDB : années, carrosseries et marques rares ----------
RARES = collections.defaultdict(dict)
for genre, types in (('car', ENTREE['auto']), ('van', ENTREE['van']), ('motorcycle', ENTREE['moto']), ('moped', ENTREE['brom'])):
  dossier = VDB / 'catalog' / genre; noms = {m['id']: m['name'] for m in json.loads((dossier / 'makes.json').read_text())}
  for m in json.loads((dossier / 'models.json').read_text()):
    marque = noms[m['make_id']]; an = m.get('registration_years') or {}; vus = len({a['country'] for a in m.get('availability', [])} & PAYS)
    for k, _ in reconnait(types, marque, m['name']):
      if plat(k[2]) == plat(m['name']):
        VU[k] += 5 * vus
        if an.get('first'): annees(k, an['first'], an.get('last') or an['first'])
        CORPS.setdefault(k, '|'.join(m.get('body_types') or []))

for k, c in ANNEES_NL.items():
  a, b = bornes(c)
  if k not in ANNEES: ANNEES[k] = [a, b]
  elif k[0] in ('auto', 'utilitaire'): annees(k, a, b)

# ---------- Modèles que les registres rangent sous un autre nom ----------
# (marque, modèle) ← (marque, modèle du registre), énergie, mots attendus dans la version, années
EMPRUNTS = {
  ('Peugeot', 'e-308'): (('Peugeot', '308'), ELEC, '', None), ('Peugeot', 'e-3008'): (('Peugeot', '3008'), ELEC, '', None), ('Peugeot', 'e-2008'): (('Peugeot', '2008'), ELEC, '', None),
  ('BMW', 'Série 2 Gran Coupé'): (('BMW', 'Série 2'), None, r'Gran ?Coup', None), ('BMW', 'Série 2 Gran Tourer'): (('BMW', 'Série 2'), None, r'Gran ?Tourer', None), ('BMW', 'Série 6 Gran Turismo'): (('BMW', 'Série 6'), None, r'\bGT\b|Turismo', None),
  ('Renault', 'Super 5'): (('Renault', '5'), None, '', (1984, 1997)), ('Fiat', 'Tipo (1988)'): (('Fiat', 'Tipo'), None, '', (1987, 1996)), ('Autobianchi', 'Y10'): (('Lancia', 'Y10'), None, '', None),
  ('Citroën', 'C4 (1928)'): (('Citroën', 'C4'), None, '', (1928, 1935)), ('Peugeot', '301 (1932)'): (('Peugeot', '301'), None, '', (1932, 1937)), ('Jaguar', 'S-Type (1963)'): (('Jaguar', 'S-Type'), None, '', (1963, 1969)), ('Saab', '95 (1959)'): (('Saab', '95'), None, '', (1959, 1979)),
  ('Simca', 'Bagheera'): (('Matra', 'Bagheera'), None, '', None), ('Talbot', 'Matra Bagheera'): (('Matra', 'Bagheera'), None, '', None), ('Simca', 'Rancho'): (('Matra', 'Rancho'), None, '', None)}
for (m, n), ((m2, n2), e, mots, an) in EMPRUNTS.items():
  k, k2 = ('auto', m, n), ('auto', m2, n2); assert n in LISTE['auto'].get(m, {}), (m, n)
  for c, x in VERSIONS.get(k2, {}).items():
    if (e is None or x[1] == e) and re.search(mots, x[0], re.I) and (not an or x[3] and an[0] <= x[3] and x[4] <= an[1]): VERSIONS[k].setdefault(c, [*x[:5], set(x[5]), x[6]]); VU[k] += 1

# ---------- Écriture ----------
CC = re.compile(r'(?<![\d.])\d\.\d(?!\d)')
def garder(k):
  """Versions à montrer : cylindrée ajoutée aux noms français quand elle est certaine, doublons réunis."""
  l = list(VERSIONS.get(k, {}).values()); auto = k[0] in ('auto', 'utilitaire', 'campingcar')
  nus = [x for x in l if re.fullmatch(r'\d\.\d', x[0])]
  if auto:
    for x in l:
      if 'ademe' in x[5] and x[1] != ELEC and not CC.search(x[0]) and not re.search(r'\d{4}', x[0]):
        c = {y[0] for y in nus if y[1] == x[1] and (not x[2] or not y[2] or abs(y[2] - x[2]) <= 1) and y[3] - 1 <= x[3] and y[4] + 1 >= x[4]}
        if len(c) == 1: x[0] = f'{c.pop()} {x[0]}'.strip()
  l = [[*x[:5], set(x[5]), x[6]] for x in l]; dites = [x for x in l if 'ademe' in x[5]]; r = {}
  for x in sorted(l, key=lambda x: -x[6]):
    if not x[2] and (not x[0] or any(y is not x and y[2] and y[0] == x[0] and y[1] == x[1] for y in l)): continue
    if not auto and not x[0] and any(y is not x and y[1] == x[1] and abs(y[2] - x[2]) <= 2 for y in l if 'cm³' in y[0]): continue
    if auto and 'ademe' not in x[5] and re.fullmatch(r'\d\.\d|', x[0]):
      if any(y[1] == x[1] and x[2] and abs(y[2] - x[2]) <= 1 and y[3] - 1 <= x[3] and y[4] + 2 >= x[4] for y in dites): continue
      if x[1] in (HYBRIDE, ELEC) and any(y[1] == x[1] for y in dites): continue
    # à un cheval près, c'est la même version écrite par deux registres
    ecart = next((d for d in ((0, 1, -1) if auto else (0, 1, -1, 2, -2)) if (plat(x[0]), x[1], x[2] + d) in r), None)
    if ecart is None: r[(plat(x[0]), x[1], x[2])] = x
    else:
      y = r[(plat(x[0]), x[1], x[2] + ecart)]
      y[3], y[4] = (min(y[3], x[3]), max(y[4], x[4])) if y[3] and x[3] else (y[3] or x[3], y[4] or x[4])
  if not r:
    # aucun nom de version connu : le moteur tel que le registre le décrit
    faits = {c: x for c, x in FAITS.get(k, {}).items() if c[0] == ELEC or c[1] >= (8 if auto else 2) or c[2] >= (500 if auto else 1)}; total_f = sum(x[0] for x in faits.values())
    for (e, ch, cc), (n, an) in faits.items():
      if n < .02 * total_f: continue
      if ch < (8 if auto else 2): ch = 0
      nom = 'Moteur électrique' if e == ELEC else (f'{litres(cylindree(cc))}' if auto and cc >= 500 else f'{cc} cm³' if cc else '')
      if nom or ch: r[(nom, e, ch)] = [nom, e, ch, 0, 0, {'rdw'}, n]
    if not r:
      for (e, c), n in CYLINDRES.get(k, {}).items(): r[(c, e, 0)] = [f'{c} cylindres', e, 0, 0, 0, {'rdw'}, n]
    if not r:
      for (e, haut), n in BANDES.get(k, {}).items():
        if n < .05 * sum(BANDES[k].values()): continue
        bas = {50: 0, 125: 100, 150: 125}.get(haut, haut - 100) if not auto else haut - 100
        dit = next((int(x) for x in re.findall(r'\d{2,4}', k[2]) if bas < int(x) <= haut), 0)
        nom = f'{dit} cm³' if dit else f'{max(bas, 100) / 1000:.1f} à {haut / 1000:.1f}' if auto and haut >= 700 else f'{bas + 1} à {haut} cm³'
        r[(nom, e, 0)] = [nom, e, 0, 0, 0, {'gb'}, n]
    for c in [c for c in r if not c[2] and any(o[0] == c[0] and o[1] == c[1] and o[2] for o in r)]: del r[c]
  return sorted(r.values(), key=lambda x: (-x[4], x[1], x[2], x[0].lower()))
fin, total, avec, nb = {}, collections.Counter(), collections.Counter(), collections.Counter()
(ICI / 'versions').mkdir(exist_ok=True)
for f in (ICI / 'versions').glob('*.json'): f.unlink()
for t in TYPES:
  cour = COURANTES[t].split(','); r = []
  for marque, M in LISTE[t].items():
    noms = sorted(M, key=lambda n: -VU[(t, marque, n)]); V = {}; l = []
    for n in noms:
      k = (t, marque, n); a, b = ANNEES.get(k, (0, 0)); d = re.search(r'\((\d{4})\)$', n)
      total[t] += 1; v = garder(k)
      if v: V[n] = [x[:5] + ([1] if x[5] == {'gb seul'} else []) for x in v]; avec[t] += 1; nb[t] += len(v)
      forme = ('suv' if SUV.match(n) else FORME.get(CORPS.get(k, ''), '')) if t == 'auto' else ''
      ligne = [n, a, b, forme, [x for x in dict.fromkeys(M[n]) if plat(x) != plat(n)]]
      while not ligne[-1] and len(ligne) > 1: ligne.pop()
      l.append(ligne)
    if V: (ICI / 'versions' / f'{t}-{plat(marque)}.json').write_text(json.dumps(V, ensure_ascii=False, separators=(',', ':')))
    r.append([marque, cour.index(marque) + 1 if marque in cour else 0, 1 if V else 0, l])
  r.sort(key=lambda m: plat(m[0])); fin[t] = r
  assert set(cour) <= {m[0] for m in r}, (t, set(cour) - {m[0] for m in r})
(ICI / 'catalogue.json').write_text(json.dumps(fin, ensure_ascii=False, separators=(',', ':')))
if len(sys.argv) > 8:  # liste des modèles sans version, pour les compléter
  pathlib.Path(sys.argv[8]).write_text(json.dumps([[*k, VU[k], ANNEES.get(k, [0, 0]), [[*c, x[0]] for c, x in FAITS.get(k, {}).items()]] for k in LISTE_K if not garder(k)], ensure_ascii=False))
for t in TYPES: print(f'{t}: {len(fin[t])} marques, {total[t]} modèles, {avec[t]} avec versions ({avec[t] / total[t]:.0%}), {nb[t]} versions, {sum(VU[k] for k in LISTE_K if k[0] == t and garder(k)) / max(1, sum(n for k, n in VU.items() if k[0] == t)):.1%} des immatriculations, jamais vus : {sum(not VU[(t, m, n)] for m, M in LISTE[t].items() for n in M)}')
