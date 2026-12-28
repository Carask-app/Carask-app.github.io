#!/usr/bin/env python3
"""Refait enseignes.json : {enseigne: [numéros officiels des stations]}.
Usage : python3 enseignes/fabriquer.py osm.json flux.json opendatasoft.json
  osm.json : enseignes.json de https://github.com/cyrilbelorge-collab/pleindujour-enseignes (OpenStreetMap, ODbL)
  flux.json : export JSON (id) du jeu prix-des-carburants-en-france-flux-instantane-v2 de data.economie.gouv.fr
  opendatasoft.json : export JSON (id, brand) du jeu prix_des_carburants_j_7 de public.opendatasoft.com
Le rapprochement se fait par numéro. Si les deux sources se contredisent, la station reste sans enseigne et l'appli montre son adresse."""
import json, os, re, sys, unicodedata
osm, flux, ods = (json.load(open(f, encoding='utf-8')) for f in sys.argv[1:4])
VAGUE = re.compile(r"^(indépendant|station( |-)?(service|libre|marché|essence|carburant)|carburants? services?$|station d'avit|contact$|sans )", re.I)
NOMS = {'VITO': 'Vito', 'Huit à 8': '8 à Huit', 'Cora': 'Carrefour', 'Leclerc': 'E.Leclerc', 'E.Leclerc Carburant': 'E.Leclerc', 'ENI': 'Eni', 'Système U': 'Station U', 'Supermarché Match': 'Match', 'Station-Service Cora': 'Carrefour', 'Supermarchés Spar': 'Spar', 'Mousquetaire': 'Intermarché'}
GROUPES = [('total', 'elan'), ('esso',), ('stationu', 'superu', 'hyperu', 'uexpress', 'utile', 'marcheu'), ('intermarche', 'netto', 'mousquetaire', 'roady', 'bricomarche'), ('carrefour', '8ahuit', 'proxi'), ('avia',), ('auchan', 'simply'), ('spar', 'casino', 'geant', 'petitcasino')]
def cle(s): return re.sub('[^a-z0-9]', '', unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower())
def groupe(s):
    k = cle(s)
    return next((i for i, g in enumerate(GROUPES) if k.startswith(g)), k[:6])
def propre(s):
    s = NOMS.get((s or '').strip(), (s or '').strip())
    return '' if VAGUE.match(s) else s
autre = {str(int(x['id'])): propre(x.get('brand')) for x in ods}
r, contradictions = {}, 0
for i in sorted({int(x['id']) for x in flux}):
    a, b = propre(osm.get(str(i))), autre.get(str(i), '')
    if a and b and groupe(a) != groupe(b):
        contradictions += 1
        continue
    if a or b: r.setdefault(a or b, []).append(i)
r = dict(sorted(r.items(), key=lambda x: (-len(x[1]), x[0])))
json.dump(r, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'enseignes.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(flux), 'stations,', sum(map(len, r.values())), 'avec enseigne,', contradictions, 'contradictoires')
