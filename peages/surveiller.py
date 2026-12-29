#!/usr/bin/env python3
"""Compare les grilles officielles des péages à celles qui ont servi à fabriquer peages.json.

    python3 peages/surveiller.py             # rien n'est modifié
    python3 peages/surveiller.py --retenir   # après une mise à jour vérifiée : retient les grilles en ligne

Sortie : 0 rien n'a changé, 3 une grille a changé ou est nouvelle, 2 une grille est illisible (elle n'est jamais supposée inchangée).
Ne couvre pas les tarifs recopiés à la main (A14, A28, A40, A41, A63, A65, A79, A88, A150, A355, A69, ponts, tunnels, Millau) : voir LICENCES.md.
"""
import concurrent.futures, datetime, hashlib, json, os, re, sys, urllib.error, urllib.parse, urllib.request

ETAT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'grilles.json')
VINCI = 'https://public-content.vinci-autoroutes.com/PDF/'
PAGES = ['https://voyage.aprr.fr/tarifs-de-peage', 'https://www.autoroutes.sanef.com/fr/grilles-tarifs-de-peage']
an = datetime.date.today().year

def lire(u):
    q = urllib.request.Request(urllib.parse.quote(u, safe=':/?&=%'), headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(q, timeout=40) as r: return r.read()

def grilles(page):
    """les fichiers proposés par une page officielle, sans ceux des années passées"""
    t = lire(page).decode('utf-8', 'replace')
    l = {urllib.parse.urljoin(page, urllib.parse.unquote(x)) for x in re.findall(r'href="([^"]+\.(?:pdf|txt|csv))"', t, re.I)}
    l = {u for u in l if any(re.search(rf'/{a}-\d\d/', u) for a in (an - 1, an, an + 1)) and re.search('tarif|grille|syst', u, re.I)}
    if not l: raise ValueError('aucune grille trouvée dans la page')
    recent = max(re.search(r'/(\d{4})-\d\d/', u)[1] for u in l)
    return {u for u in l if f'/{recent}-' in u}

def empreinte(u):
    b = lire(u)
    if u.endswith('.pdf') and not b.startswith(b'%PDF') or len(b) < 2000: raise ValueError('le fichier reçu n’est pas une grille')
    return hashlib.sha256(b).hexdigest()

def essayer(f, x):
    try: return f(x), None
    except urllib.error.HTTPError as e: return None, e.code
    except Exception as e: return None, str(e) or type(e).__name__

connu = json.load(open(ETAT, encoding='utf-8')) if os.path.exists(ETAT) else {}
change, illisible, vu = [], [], {}
with concurrent.futures.ThreadPoolExecutor(6) as ex:
    urls = {VINCI + 'Tarifs-peage-asf/Tarifs_ASF.txt', VINCI + 'Tarifs-peage-Escota/Tarifs_ESCOTA.txt'}
    for p, (l, e) in zip(PAGES, ex.map(lambda p: essayer(grilles, p), PAGES)):
        if e: illisible.append((p, e)); urls |= {u for u in connu if urllib.parse.urlsplit(u).netloc == urllib.parse.urlsplit(p).netloc}
        else: urls |= l
    # le guide de Cofiroute porte l'année dans son nom
    guide = lambda a: f'{VINCI}Tarifs-peage-Cofiroute/Cofiroute-Guide-tarifaire-{a}.pdf'
    guides = [guide(a) for a in (an + 1, an, an - 1)]; trouve = False
    for u, (h, e) in zip(guides, ex.map(lambda u: essayer(empreinte, u), guides)):
        if trouve: break
        if h: vu[u] = h; trouve = True
        elif e != 404: illisible.append((u, e)); trouve = True
    if not trouve: illisible.append((guides[1], 'introuvable'))
    urls = sorted(urls)
    for u, (h, e) in zip(urls, ex.map(lambda u: essayer(empreinte, u), urls)):
        if h: vu[u] = h
        else: illisible.append((u, e))
for u, h in sorted(vu.items()):
    m = 'inchangée' if connu.get(u) == h else 'CHANGÉE' if u in connu else 'NOUVELLE'
    if m != 'inchangée': change.append(u)
    print(f'{m:10} {u}')
for u, e in illisible: print(f'ILLISIBLE  {u} ({e})')
if '--retenir' in sys.argv:
    hotes = {urllib.parse.urlsplit(u).netloc for u, _ in illisible}
    garde = {u: h for u, h in connu.items() if urllib.parse.urlsplit(u).netloc in hotes}
    json.dump({**garde, **vu}, open(ETAT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True); print('grilles retenues')
sys.exit(3 if change else 2 if illisible else 0)
