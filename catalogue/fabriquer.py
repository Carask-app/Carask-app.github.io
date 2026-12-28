#!/usr/bin/env python3
"""Fabrique catalogue.json à partir de VehiclesDB (CC BY 4.0) : python3 fabriquer.py <dossier de vehiclesdb>
Garde les modèles présents en Europe et assez courants, remet les noms en français et complète ce qui manque pour la France.
Résultat : {type: [[marque, courante, [[modèle, 1re année, dernière année, carrosserie], ...]], ...]}, modèles du plus au moins courant."""
import json, math, pathlib, re, sys, unicodedata

SRC, ICI = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parent
PAYS = {'lu', 'es', 'nl', 'de', 'ch', 'gb', 'fi', 'no', 'ie'}
AMENAGEURS = 'adria adriatik autoroller auto-roller benimar burstner bürstner capron carado carioca carthago challenger chausson cristall dethleffs elnagh eura euramobil exsis fiat/ frankia giottiline globebus globecar globetrotter hobby hymer hymermobil itineo knaus laika lmc mclouis mobilvetta orbiter pilote pössl possl rapido rimor roller sunlight swift sun tabbert tec theault trigano weinsberg westfalia winnebago advantage concorde liberty niesmann karmann-mobil la welcome'.split()
MARQUES = {'Moto-Guzzi': 'Moto Guzzi', 'Fantic Motor': 'Fantic', 'Velosolex': 'Solex', 'Qjmotor': 'QJ Motor', 'Cfmoto': 'CFMoto', 'Livewire': 'LiveWire', 'Vinfast': 'VinFast', 'De Lorean': 'DeLorean'}
SANS = {'212', 'Mcc', 'Micro Compact Car', 'Vm', 'Mgxpower', 'Toth Es Fiai', 'Nilsson', 'Zenos', 'Eriba', 'Roelofsen', 'Hvm', 'Stx', 'Spier', 'Saxas', 'Santana', 'Humbaur', 'Equi-Trek', 'Freight Rover', 'Aixam', 'Ligier', 'Microcar', 'Efun', 'Bisan-Lifan', 'Rhon', 'Rewaco', 'Boom', 'Sakura', 'Mutt', 'Velca', 'Hero', 'Maeving', 'Vanden Plas', 'Carbodies', 'Bravia', 'Deepal', 'Denza', 'Think', 'International', 'Ravon', 'Skywell', 'Livan', 'Togg', 'Asia', 'Bond', 'Edsel', 'Imperial', 'Standard', 'Bristol', 'Singer', 'Riley', 'Hillman', 'Humber', 'Wolseley', 'Sunbeam'}
CYCLOS = {'Aprilia', 'Beta', 'Derbi', 'Fantic Motor', 'Gilera', 'Honda', 'Keeway', 'Kymco', 'Malaguti', 'Mash', 'Niu', 'Peugeot', 'Piaggio', 'Rieju', 'Sachs', 'Segway', 'Sherco', 'Silence', 'Simson', 'Super Soco', 'Sur-Ron', 'Suzuki', 'SYM', 'Talaria', 'TGB', 'Tomos', 'Velosolex', 'Vespa', 'Vmoto', 'Yadea', 'Yamaha', 'Zundapp', 'Puch', 'Generic', 'CPI', 'Lambretta'}
COURANTES = {
  'auto': 'Renault,Peugeot,Citroën,Dacia,Volkswagen,Toyota,Audi,BMW,Mercedes-Benz,Ford,Opel,Fiat,Nissan,Hyundai,Kia,SEAT,Škoda,Mini',
  'utilitaire': 'Renault,Peugeot,Citroën,Fiat,Ford,Mercedes-Benz,Volkswagen,Opel,Iveco,Nissan,Toyota,Dacia',
  'moto': 'Yamaha,Honda,BMW,Kawasaki,Suzuki,Triumph,Ducati,KTM,Harley-Davidson,Piaggio,Peugeot,MBK,Vespa,Kymco,SYM,Aprilia,Royal Enfield,Husqvarna',
  'sanspermis': 'Aixam,Ligier,Microcar,Chatenet,Citroën,Bellier'}
# noms à corriger ou à retirer (None), par marque
NOMS = {
  'Renault': {'5': 'R5', '4': 'R4', '19': 'R19', '21': 'R21', '16': 'R16', '12': 'R12', '9': 'R9', '8': 'R8', '25': 'R25', '11': 'R11', '18': 'R18', '17': 'R17', '14': 'R14', '15': 'R15', '20': 'R20', '30': 'R30', '6': 'R6', '10': 'R10', '4 Tl': None, 'Gordini': None, 'Gta': 'Alpine GTA', 'Alpine': None, 'Captur E Tech': None, 'Rt 6844': None, 'Thalia': None, 'Zoe': 'ZOE'},
  'Peugeot': {'Ion': 'iOn', '106 Xsi': None, '505 Sr': None, '203 C': None, '280 L': None, 'Pilote': None, 'Horizon': 'Talbot Horizon'},
  'Citroën': {'Xm': 'XM', 'Ax': 'AX', 'Gsa': 'GSA', 'Lna': 'LNA', '11 Bl': None, '11B': None, '290': None, '11': 'Traction 11', '15': 'Traction 15', 'Id 19 P': None, 'I D': None, 'ID19': 'ID 19', 'ID20': 'ID 20', 'DSUPER5': None, 'C-Elysee': 'C-Élysée', 'Clever': None, 'E-Mehari': 'E-Méhari', 'Spacetourer': 'SpaceTourer', 'C4 Spacetourer': 'C4 SpaceTourer', 'Relay': None, 'Dispatch': None, 'Ak': None, 'Ami': 'Ami', '280 L': None, '230': None, '244': None, '250': None},
  'Volkswagen': {'Up': 'Up!', 'E-Up !': 'e-Up!', 'Beetle': 'Coccinelle', 'Variant': None, '253': None, 'Vw 1500': None, '23': None, 'Id.buzz 4MOTION Lr': None, 'Rabbit': None, 'Lt': 'LT', 'Derby': None, '1200': None, '1500': None, '1600': None},
  'Ford': {'L T D': None, 'Mustang-289': None, 'A': None, 'Street Ka': 'StreetKa', 'Custom': None, 'Country': None, 'Shelby': None, 'Gpw': None, 'Eddehs 120': None, 'Galaxie': None, 'E150': None, 'E-350': None, '17 M': None, 'Consul': None, 'F1': None, 'TT': None, 'Aa': None, 'Connect': None, 'Raptor': None, 'Lightning': None, 'Pick Up': None, 'Zephyr': None, 'Zodiac': None, 'Corsair': None},
  'Fiat': {'500 L': '500L', '230': None, '290': None, '244': None, '280': None, '1500': None, 'Coupe': 'Coupé', 'P200': None, '124 Spider 2000': None, '1100': None, '2300': None, '500 Abarth': None, '600e': '600e', 'Abarth 500': None, 'Abarth 124 Spider': None, 'Adria Twin': None},
  'Nissan': {'350 Z': '350Z', '370 Z': '370Z', 'Patrol Gr': 'Patrol GR', 'Infiniti': None, 'Rogue': None, 'Altima': None, 'Versa': None, 'Stagea': None, 'Laurel': None, 'Elgrand': None},
  'Mercedes-Benz': {'Cl': 'Classe CL', 'Clc': 'CLC', 'L': None, 'Mb': None, 'Mercedes': None, 'W': None, 'Benz': None, 'Diesel': None, 'O': None, 'Lp': None, 'AMG': None, 'Sedan': None, 'Hymermobil': None, 'Daimler': None, 'Electric': None, 'Metris': None, 'Maybach': None},
  'BMW': {'Mini': None, 'Mini Cooper': None, 'Mini One': None, 'X-Reihe': None, 'Active': None, 'Z Series': None, 'M Roadster': 'Z3 M', 'Alpina': None, '3.0S': None, 'Cooper': None, 'Cooper-S': None, 'Z-3 Roadster': None},
  'Audi': {'89': None, 'Cabrio': None, '100 Cs': None, '100 LS': None, 'Coupe': 'Coupé', 'E-Tron': 'e-tron'},
  'Toyota': {'Bz4x': 'bZ4X', 'Gr Yaris': 'GR Yaris', 'Fj Cruiser': 'FJ Cruiser', 'Mark': None, 'Land Cruiser V8': None, 'J9': None},
  'Mini': {'Convertible': 'Cabrio', 'Jcw': 'John Cooper Works', 'Jcw E': None, '1000': None}, 'Hyundai': {'Santa FE': 'Santa Fe', 'Grand Santa FE': 'Grand Santa Fe', 'Coupe': 'Coupé'},
  'Škoda': {'Peaq 90': 'Peaq', 'Peaq 90X': None, '120 L': '120'}, 'MG': {'T F': 'TF'}, 'Honda': {'Civic 4D': None, 'Civic 3': None, 'Civic 5': None, 'Cr': None}, 'DS': {'N 7': None},
  'Tesla': {}, 'Suzuki': {}, 'Opel': {'Frontera Electric': None, 'Corsa Electric': None, 'Combo Electric': None, 'Vivaro Electric': None, 'Movano Electric': None, 'Frontera Sport': None, 'Olympia': None, 'Gt': 'GT', '290': None, 'Vauxhall': None}, 'Smart': {'City': None}}
TOUT_SIGLE = {'Mg': 'MG', 'Gt': 'GT', 'Gts': 'GTS', 'Gtv': 'GTV', 'Mito': 'MiTo', 'Crv': 'CR-V', 'Cr-V': 'CR-V', 'Hr-V': 'HR-V', 'Zr-V': 'ZR-V', 'Fr-V': 'FR-V', 'Cr-Z': 'CR-Z', 'Crx': 'CRX', 'Nsx': 'NSX', 'Rx-7': 'RX-7', 'Rx-8': 'RX-8', 'Asx': 'ASX', 'Xf': 'XF', 'Xk': 'XK'}
# noms de vente en France absents des registres étrangers, ou qui y portent un code (années seulement quand elles sont sûres)
AJOUTS = {
  'auto': {'Renault': ['Super 5', 'Grand Scénic', 'Grand Modus', 'Mégane CC', 'Rapid', 'Twizy'], 'Peugeot': ['Expert Tepee', 'Partner Tepee', '301', 'E-208', 'E-2008', 'E-3008', 'E-308', 'E-5008', '207 CC', '206 CC', '307 CC', '308 CC', '104', '305'], 'Citroën': ['Grand C4 Picasso', 'Grand C4 SpaceTourer', '2CV', 'Ami 6', 'Traction', 'DS4', 'Jumpy', 'Acadiane'], 'Dacia': ['Sandero Stepway', 'Logan MCV', 'Lodgy Stepway', 'Dokker'], 'DS': ['DS 3 Crossback', 'DS 4', 'DS 7 Crossback'], 'Simca': ['1000', '1100', 'Aronde', '1307'], 'Talbot': ['Horizon', 'Samba', 'Solara'], 'Alpine': ['A110', 'A290', 'A310', 'A610']},
  'utilitaire': {'Renault': ['Kangoo Express', 'Express', 'Estafette'], 'Peugeot': ['Partner', 'Expert', 'Boxer'], 'Citroën': ['Berlingo', 'Jumpy', 'Jumper', 'C15'], 'Dacia': ['Dokker Van']},
  'moto': {
    'MBK': ['Booster', 'Nitro', 'Ovetto', 'Stunt', 'Mach G', 'Spirit', 'Skyliner', 'Skycruiser', 'Flipper', 'Flame', 'Thunder', 'Doodo', 'Cityliner', 'Evolis', 'X-Limit', 'X-Power', '51', 'Magnum'],
    'Peugeot': ['103', 'Kisbee', 'Ludix', 'Speedfight', 'Trekker', 'Vivacity', 'Tweet', 'Django', 'Citystar', 'Satelis', 'Metropolis', 'Pulsion', 'XP400', 'XPS', 'XR7', 'Streetzone', 'Buxy', 'Zenith', 'Jet Force', 'Belville', 'LXR', 'Elystar'],
    'Motobécane': ['AV 88', 'Mobylette 51', 'M7'], 'Solex': ['3800', '2200'],
    'Honda': ['Forza 125', 'Forza 250', 'Forza 300', 'Forza 350', 'Forza 750', 'X-ADV 750', 'CB125R', 'CB300R', 'CB500F', 'CB500X', 'CB500 Hornet', 'CB600F Hornet', 'CB650F', 'CB650R', 'CB750 Hornet', 'CB1000 Hornet', 'CB1000R', 'NX500', 'NC700X', 'NC750X', 'NC750S', 'XL750 Transalp', 'CRF1000L Africa Twin', 'CRF1100L Africa Twin', 'CMX500 Rebel', 'CMX1100 Rebel', 'SH 125', 'SH 150', 'SH 300', 'SH 350', 'PCX 125', 'ADV 350', 'Vision 50', 'Vision 110', 'S-Wing 125', 'Swing 125', 'Pantheon 125', 'Silver Wing 600', 'Integra 750', 'CBR125R', 'CBR500R', 'CBR650F', 'CBR650R', 'CBR1000RR Fireblade', 'CBR1000RR-R Fireblade', 'CB125F', 'CBF125', 'CBF500', 'CBF600', 'CBF1000', 'Varadero 125', 'XL1000V Varadero', 'ST1100 Pan European', 'ST1300 Pan European', 'MSX125 Grom', 'Monkey 125', 'Dax 125', 'Super Cub C125'],
    'Yamaha': ['BW’s', 'Aerox', 'Neo’s', 'Slider', 'DT 50', 'TZR 50', 'XMAX 125', 'XMAX 250', 'XMAX 300', 'XMAX 400', 'TMAX 500', 'TMAX 530', 'TMAX 560', 'NMAX 125', 'Tricity 125', 'Tricity 300', 'X-City 125', 'Cygnus 125', 'XJ6 Diversion', 'XTZ1200 Super Ténéré', 'Ténéré 700', 'MT-125', 'YZF-R125'],
    'Piaggio': ['Zip', 'Typhoon', 'NRG', 'Liberty', 'Fly', 'MP3 125', 'MP3 250', 'MP3 300', 'MP3 400', 'MP3 500', 'MP3 530', 'Beverly 125', 'Beverly 300', 'Beverly 350', 'Beverly 400', 'Beverly 500', 'Medley 125', 'X8', 'X9', 'X10', 'X-Evo', 'Ciao', '1'],
    'Vespa': ['Primavera 50', 'Primavera 125', 'Sprint 50', 'Sprint 125', 'LX 50', 'LX 125', 'S 50', 'S 125', 'GTS 125', 'GTS 250', 'GTS 300', 'GTV 300', 'PX 125', 'PX 150', 'PK 50', 'ET2', 'ET4 125', 'Elettrica', '946'],
    'Derbi': ['Senda', 'GPR 50', 'GPR 125', 'Atlantis', 'Boulevard'], 'Rieju': ['MRT 50', 'MRT 125', 'MRX', 'SMX', 'RS3 50', 'Tango'], 'Beta': ['RR 50', 'RR 125', 'RR 300', 'RR 390', 'Evo', 'Xtrainer'], 'Sherco': ['HRD 50', 'SE-R 50', 'SM-R 50', 'SE-R 125', 'SM-R 125', 'SE 300', 'ST 300'],
    'Aprilia': ['RS 50', 'SX 50', 'RX 50', 'RS 125', 'SX 125', 'RX 125', 'SR 50', 'SR GT 125', 'RS 457', 'RS 660', 'Tuono 660', 'Tuareg 660', 'Tuono V4', 'RSV4', 'Shiver 750', 'Shiver 900', 'Dorsoduro 750', 'Dorsoduro 900', 'Pegaso 650', 'SRV 850'],
    'Gilera': ['Runner', 'Stalker', 'SMT 50', 'RCR 50', 'Nexus 500', 'Fuoco 500', 'GP 800'],
    'Kymco': ['Agility 50', 'Agility 125', 'Like 50', 'Like 125', 'People 125', 'Downtown 125', 'Downtown 350', 'X-Town 125', 'Xciting 400', 'AK 550', 'Dink 125', 'Super Dink 125', 'DTX 125'],
    'SYM': ['Orbit 50', 'Fiddle 50', 'Fiddle 125', 'Jet 14 125', 'Symphony 125', 'Joymax 125', 'Cruisym 125', 'Cruisym 300', 'Maxsym 400', 'Maxsym TL', 'Jet X 125'],
    'Suzuki': ['Burgman 125', 'Burgman 200', 'Burgman 400', 'Burgman 650', 'V-Strom 650', 'V-Strom 800', 'V-Strom 1000', 'V-Strom 1050', 'GSX-R 125', 'GSX-R 600', 'GSX-R 750', 'GSX-R 1000', 'GSX-S 125', 'GSX-S 750', 'GSX-S 1000', 'GSX-8S', 'GSX-8R', 'Bandit 600', 'Bandit 650', 'Bandit 1200', 'Bandit 1250', 'Gladius 650', 'SV 650', 'SV 1000', 'Hayabusa', 'Katana'],
    'BMW': ['C 400 GT', 'C 400 X', 'C 600 Sport', 'C 650 GT', 'CE 04', 'CE 02', 'F 650 GS', 'F 700 GS', 'F 750 GS', 'F 800 GS', 'F 800 R', 'F 850 GS', 'F 900 GS', 'F 900 R', 'F 900 XR', 'G 310 GS', 'G 310 R', 'K 1200 S', 'K 1300 S', 'K 1600 GT', 'K 1600 GTL', 'R nineT', 'R 12', 'R 18', 'R 850 R', 'R 1100 GS', 'R 1100 RT', 'R 1150 GS', 'R 1150 R', 'R 1150 RT', 'R 1200 GS', 'R 1200 GS Adventure', 'R 1200 R', 'R 1200 RS', 'R 1200 RT', 'R 1250 GS', 'R 1250 GS Adventure', 'R 1250 R', 'R 1250 RT', 'R 1300 GS', 'R 1300 RT', 'S 1000 R', 'S 1000 RR', 'S 1000 XR'],
    'Mash': ['Fifty 50', 'Seventy Five 125', 'Two Fifty', 'Five Hundred', 'Six Hundred', 'Black Seven 125', 'Dirt Track 125', 'X-Ride 650'], 'Archive': ['Café Racer 125', 'Scrambler 125'], 'Orcal': ['Astor 125', 'Sirio 125'], 'Quadro': ['350S', 'S4', 'Qooder'], 'Zontes': ['125 U', '310 T', '350 T', '350 E']},
  'sanspermis': {
    'Aixam': ['City', 'Coupé', 'Crossline', 'Crossover', 'Minauto', 'GTO', 'Scouty', 'A.721', 'A.741', 'A.751', 'Roadline', '400', '500', 'Mega'], 'Ligier': ['JS50', 'JS50 L', 'JS60', 'JS RC', 'Myli', 'IXO', 'X-Too', 'X-Too R', 'X-Too S', 'X-Too Max', 'Nova', 'Ambra', 'Be Up', 'Pulse 4'],
    'Microcar': ['M.Go', 'M8', 'Dué', 'MC1', 'MC2', 'Virgo', 'F8C', 'Cargo'], 'Chatenet': ['CH22', 'CH26', 'CH28', 'CH30', 'CH32', 'CH40', 'CH46', 'Barooder', 'Media', 'Speedino', 'Stella'],
    'Citroën': ['Ami', 'My Ami Buggy', 'My Ami Cargo'], 'Fiat': ['Topolino'], 'Opel': ['Rocks-e'], 'Bellier': ['Jade', 'Opale', 'Docker', 'B8', 'VX'], 'JDM': ['Abaca', 'Albizia', 'Aloès', 'Roxsy', 'Titane', 'Xheos'], 'Casalini': ['M10', 'M12', 'M14', 'M20', 'Sulky', 'Ydea'], 'Renault': ['Twizy 45'], 'Mobilize': ['Duo 45'], 'Estrima': ['Birò'], 'Grecav': ['Eke', 'Sonique']}}
FORME = {'suv': 'suv', 'sedan': 'berline', 'wagon': 'break', 'sedan|wagon': 'berline', 'hatchback': 'citadine', 'pickup': 'utilitaire', 'hatchback|wagon': 'citadine'}
SUV = re.compile(r'^(2008|3008|5008|4007|4008|E-2008|E-3008|E-5008|Captur|Kadjar|Koleos|Austral|Symbioz|Arkana|Duster|Bigster|C3 Aircross|C4 Aircross|C5 Aircross|ë-C3 Aircross|C-Crosser|DS 7.*|DS 3 Crossback|T-Roc|T-Cross|Tiguan.*|Taigo|Tayron|Touareg|ID\.4|ID\.5|Q\d.*|SQ\d|RSQ\d|X\d|iX\d?|XM|GL[A-Z]|EQ[ABC]|ML|GL|Kuga|Puma|EcoSport|Edge|Explorer|Qashqai|Juke|X-Trail|Ariya|Murano|Pathfinder|Patrol.*|Terrano|RAV4|C-HR|Yaris Cross|Corolla Cross|Highlander|Land Cruiser.*|Tucson|Kona|Santa Fe|Bayon|ix35|ix20|Sportage|Sorento|Stonic|Niro|XCeed|EV9|Ateca|Arona|Tarraco|Formentor|Terramar|Kodiaq|Karoq|Kamiq|Enyaq.*|Elroq|Yeti|Mokka|Crossland.*|Grandland.*|Frontera|Antara|500X|Renegade|Compass|Avenger|Cherokee|Grand Cherokee|Wrangler|Vitara|Grand Vitara|S-Cross|SX4.*|Ignis|Jimny|XC\d+|EX\d+|Countryman|Model [XY]|CX-\d+|CR-V|HR-V|ZR-V|Forester|XV|Crosstrek|Macan|Cayenne|Stelvio|Tonale|Junior|ZS|HS|EHS|Evoque|Defender|Discovery.*|Range Rover.*|Freelander|Levante|Grecale|Urus|[EF]-Pace|I-Pace|ASX|Outlander|Eclipse Cross|Pajero.*|UX|NX|RX|LBX)$')

plat = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())

def charge(genre):
  d = json.loads((SRC / 'catalog' / genre / 'models.json').read_text())
  makes = json.loads((SRC / 'catalog' / genre / 'makes.json').read_text()) if (SRC / 'catalog' / genre / 'makes.json').exists() else []
  noms = {m.get('id') or m.get('slug'): m['name'] for m in (makes if isinstance(makes, list) else makes.get('makes', []))}
  for m in d if isinstance(d, list) else d['models']:
    rangs = [math.log(v['rank']) for c, v in (m.get('popularity') or {}).get('by_country', {}).items() if c in PAYS]
    vus = len({a['country'] for a in m.get('availability', [])} & PAYS)
    note = (sum(rangs) / len(rangs) if rangs else 9) + max(0, 4 - vus) * .7
    a = m.get('registration_years') or {}
    yield noms.get(m['make_id'], m['make_id']), m['name'], note, a.get('first'), a.get('last'), '|'.join(m.get('body_types') or [])

def nettoyer(marque, n, genre):
  if n in NOMS.get(marque, {}) and genre != 'moto': n = NOMS[marque][n]
  if not n: return None
  if n.split()[0].lower() in AMENAGEURS and marque != 'Swift' and n not in ('Swift', 'Swift Sport', 'Rapid'): return None
  if marque == 'Mercedes-Benz':
    if re.fullmatch(r'\d{3}( [CDT])?', n) and n not in ('190', '190 D', '200 D', '220 D', '240 D', '250 D', '300 D') : return None
    n = re.sub(r'^([A-Z])-Class$', r'Classe \1', n); n = {'ML': 'Classe M (ML)'}.get(n, n)
  if marque == 'BMW': n = re.sub(r'^(\d) Series$', r'Série \1', n)
  if marque == 'Peugeot': n = re.sub(r'^E-(?=[\dRT])', 'e-', n)
  if marque == 'Mazda': n = n.replace('MAZDA', 'Mazda')
  if genre == 'utilitaire' and re.search(r'/|\d{3}[LST]\b|Van \d|Sleepers|Elddis|Bailey|Auto Trail|Swift|Doublecabine|Business|Multi-?[Cc]ab|Jpm|Euro \d|N1$|Kerstner|^\d{3} |Dh 2|4MOTION|Turbo$', n): return None
  if marque == 'Lexus' and re.fullmatch(r'[A-Z]{2} ?\d{3}\w*', n): return None
  if genre == 'moto':
    if re.fullmatch(r'([A-Z]{2}\d\d|\d[A-Z]{2}|[A-Z]{3}\d{3,4}[A-Z]?-\S+|MTN\w+|MT[TMX]\d+\w*|MXT\w+|MW\d+|\d{2,4}|[A-Z][a-z]{1,2})', n): return None
    if marque == 'Harley-Davidson':
      n = re.sub(r'^(?:FL|FX|VRSC|XLH?\d+)\w*(?:/\w+)? (?=[A-Z][a-z])', '', n, flags=re.I)
      if re.fullmatch(r'(FL|FX|VRSC|XG|WL)\S*( 103)?|XLH?|XL\d+[A-Z]*|XL Sportster.*', n, re.I): return None
    if marque == 'BMW':
      if re.fullmatch(r'(R1[1-3]\d0|K1[1-6]\d0|F[7-9]\d0|S1000|M1000|G\d+|C400|C1-200|247E)', n): return None
      n = re.sub(r'^([RKFSMGC]) ?(\d{2,4})(?=[A-Z])', r'\1 \2 ', n); n = re.sub(r'^([RKFSMGC])(\d{2,4})\b', r'\1 \2', n)
    if marque == 'Suzuki':
      if re.fullmatch(r'(U[A-Z]|GSX-?R?|GSF|GSR|DL|AN|SV|VL|VS|VZ|LS|SFV|TL|DR-Z)\d+[A-Z]*\d*', n) and re.search(r'^U|\d(A|U|SA|XA|FA|KA|GLP|Z|ZA|T|X|RA|UF|C|N|S-?[XSTW])\d*$', n): return None
      n = re.sub(r'^DL(\d+)$', r'V-Strom \1', n); n = re.sub(r'^AN(\d+)$', r'Burgman \1', n); n = re.sub(r'^GSF(\d+)$', r'Bandit \1', n); n = re.sub(r'^GSF(\d+)S$', r'Bandit \1 S', n)
      n = {'GSX1300R': 'Hayabusa', 'SFV650': 'Gladius 650', 'SV650S': 'SV 650 S'}.get(n, n)
      if re.match(r'(GSX-S\d+[A-Z]|GSX-R\d+[A-Z]|GSX R|GSF|NP4)', n): return None
    if marque == 'Piaggio' and re.match(r'(Vespa|[CM]\d\d$|C80|Ciao |P\d+|PX|T5|SKR|New |Nrg|Typhoon \d|ZIP\d|FLY\d)', n): return None
    if marque == 'Vespa' and re.match(r'(SI25|Ciao)', n): return None
    if marque == 'Peugeot' and re.fullmatch(r'[ABST]1|FB50.*|102SP|XP6|Fight|.*Naked', n): return None
    if marque == 'SYM' and re.match(r'([A-Z]{2}\d|JET4RX|MIO|JET\d|G5J|Symnh|Adxtg|GTS125I)', n): return None
    if marque == 'Yamaha' and re.match(r'(YN50|ESS|CS50|FZ6S-R|Neo\'s Ubs|1U6|XC115|X$|R$)', n): return None
    if marque == 'Honda':
      if re.fullmatch(r'(AD0 9|EVP.*|NCZ.*|NPS50|SRX50|Z125MA|C125A?|CBR600R3.*|CBR1000S.*|.*Z50J|NSC50 2WH|ATC.*|GL1800[A-Z]+|.*P\.EUROPEAN|CB750KZ|CB750G|600V|Cb Seven Fifty)', n): return None
      if re.fullmatch(r'(AFS|ANC|ANF|EVF|FES|FSH|GLR|NES|NHX|NSA|NSC|NSS|PES|SES|SCV|SGX|WW|FJS|SJ|SFX)\w+', n): return None
      n = re.sub(r'^([A-Z]{2,4}\d{2,4}[A-Z]{0,2}?)(AC|AD|DE|A|D)\d?$', r'\1', n)
    if marque == 'Yamaha': n = re.sub(r'^((?:FJR|XVS|XV|XVZ|TDM|YP|XT)\d+[RZ]?)(AE?|AS|CU|E)$', r'\1', n)
  return TOUT_SIGLE.get(n, n)

SEUIL = {'car': 7.65, 'van': 6.9, 'motorcycle': 8.2, 'moped': 7.4}
VANS = set('Renault,Peugeot,Citroën,Fiat,Ford,Mercedes-Benz,Volkswagen,Opel,Iveco,Nissan,Toyota,Dacia,MAN,Isuzu,Mitsubishi,Mitsubishi Fuso,Maxus,Land Rover,Hyundai,Kia,Piaggio,Goupil,Škoda,SEAT,Mazda,Suzuki,Dodge,Chevrolet,GMC,Ram,DFSK,Jeep,SsangYong,KGM,INEOS,LDV,Alke,Farizon,Vauxhall,Daihatsu,Mini'.split(','))
sortie = {'auto': {}, 'utilitaire': {}, 'moto': {}, 'sanspermis': {}}
for genre, cible in (('car', 'auto'), ('van', 'utilitaire'), ('motorcycle', 'moto'), ('moped', 'moto')):
  for marque, n, note, a, b, corps in charge(genre):
    if note > SEUIL[genre] or marque in SANS or (genre == 'moped' and marque not in CYCLOS) or (genre == 'van' and marque not in VANS): continue
    marque = MARQUES.get(marque, marque)
    n = nettoyer(marque, n, cible)
    if not n: continue
    l = sortie[cible].setdefault(marque, {}); k = plat(n) or n
    if k in l:
      x = l[k]; x[1] = min(x[1], note); x[2] = min(filter(None, (x[2], a)), default=None); x[3] = max(filter(None, (x[3], b)), default=None)
    else: l[k] = [n, note, a, b, corps]
for cible, marques in AJOUTS.items():
  for marque, noms in marques.items():
    l = sortie[cible].setdefault(marque, {})
    for i, n in enumerate(noms):
      if cible == 'sanspermis': note = i / 100
      else: note = 6.9 + i / 100
      k = plat(n)
      if k in l: l[k][0] = n
      else: l[k] = [n, note, None, None, '']
fin = {}
for cible, marques in sortie.items():
  cour = COURANTES[cible].split(','); r = []
  for marque, l in marques.items():
    noms = sorted(l.values(), key=lambda x: x[1]); garde = []
    for x in noms:
      # une finition du même modèle n'est pas un modèle
      if cible in ('auto', 'utilitaire') and x[1] > 6.95 and x[4] is not None and x[2] is not None and any(x[0].startswith(y[0] + ' ') and len(y[0]) > 1 for y in garde): continue
      garde.append(x)
    f = lambda x: 'suv' if cible == 'auto' and SUV.match(x[0]) else FORME.get(x[4], '') if cible == 'auto' else ''
    if cible == 'moto' and marque not in cour and marque not in AJOUTS['moto'] and len(garde) < 2: continue
    if not garde: continue
    r.append([marque, cour.index(marque) + 1 if marque in cour else 0, [[x[0], x[2] or 0, x[3] or 0, f(x)] for x in garde]])
  r.sort(key=lambda m: plat(m[0])); fin[cible] = r
manque = {c: [m for m in COURANTES[c].split(',') if m not in {x[0] for x in fin[c]}] for c in fin}
assert not any(manque.values()), manque
(ICI / 'catalogue.json').write_text(json.dumps(fin, ensure_ascii=False, separators=(',', ':')))
print({c: (len(l), sum(len(m[2]) for m in l)) for c, l in fin.items()})
