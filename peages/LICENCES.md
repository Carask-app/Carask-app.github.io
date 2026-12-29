# Péages et itinéraires : sources

`peages.json` est fabriqué par `fabriquer.py` à partir de :

| Contenu | Source | Licence |
|---|---|---|
| Tarifs de gare à gare 2026 (APRR, AREA, ASF, Cofiroute, Sanef, Sapn) et position des gares | [peages-france](https://github.com/HollyFredD/peages-france), relevé des grilles officielles des sociétés d'autoroute | ODbL 1.0, © les contributeurs d'OpenStreetMap ; gares : ministère de la Transition écologique, ODC-BY |
| Position des gares, liste des barrières à prix fixe | [OpenTollData](https://github.com/louis2038/OpenTollData) | ODbL 1.0, © les contributeurs d'OpenStreetMap |
| Escota (A8, A50, A51, A52, A57), contrôle de l'ASF | Fichiers de tarifs publiés par VINCI Autoroutes, 2026 | Tarifs publics |
| Barrières à prix fixe APRR et AREA, tunnel Maurice-Lemaire | « Péage à système ouvert », APRR-AREA, 1er février 2026 | Tarifs publics |
| A13, A14 | Pages « péage » de Sanef et Sapn, décembre 2026 | Tarifs publics |
| A28 (Alis), A41 (Adelac), A63 (Atlandes), A65 (A'liénor), A79 (Aliae), A88 (Alicorne), A150 (Albéa), A355 (Arcos), viaduc de Millau | Arrêté du 28 janvier 2026, Journal officiel du 30 janvier 2026, texte 37 | Texte officiel |
| A40 (ATMB) | Tarifs publiés par ATMB au 1er février 2026 | Tarifs publics |
| A69 (Atosca) | Tarifs annoncés à l'ouverture, novembre 2026 (presse) | Tarifs publics |
| Ponts de Normandie et de Tancarville | CCI Seine Estuaire, 1er mai 2026 ; gratuits pour les motos | Tarifs publics |
| Tunnels du Mont-Blanc et du Fréjus | Tarifs 2026 côté France, relayés par le Touring Club Suisse | Tarifs publics |
| Tunnel du Puymorens, périphérique nord de Lyon, tunnel Prado-Carénage | tolls.eu, février 2026 (source secondaire) | Tarifs publics |

`peages.json` est une base dérivée : elle est distribuée sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

`villes.json` : villes hors de France, d'après [GeoNames](https://www.geonames.org/) (CC BY 4.0), fabriqué par `villes.cjs`.

Services interrogés pendant l'utilisation :

- adresses et itinéraire de secours : [Géoplateforme](https://geoservices.ign.fr/), IGN, gratuite et sans clé ;
- magasins, cinémas, hôtels, monuments et autres lieux : jeux [« données OSM »](https://public.opendatasoft.com/explore/?q=osm-france) d'Opendatasoft, © les contributeurs d'OpenStreetMap (ODbL), France seulement ;
- route et gares franchies : [Valhalla](https://valhalla.openstreetmap.de/), serveur public de FOSSGIS, données © les contributeurs d'OpenStreetMap (ODbL). Au plus une demande par seconde et par appareil, seulement quand la personne calcule un trajet.

## Limites

- Tarifs sans abonnement ni réduction. Les péages qui changent selon l'heure (A14, A355, Duplex A86, A1) sont comptés à un seul prix, signalé dans l'appli quand l'écart est important.
- Une gare franchie sans tarif connu est chiffrée au prix moyen du kilomètre et marquée « estimé ».
- Rien n'est compté hors de France.
- À refaire à chaque hausse : 1er février en général, mais aussi 1er janvier (Duplex A86), 1er mai (ponts) ou 1er juin (ASF). `surveiller.py` compare les grilles en ligne à celles de `grilles.json` ; `fabriquer.py` refait `peages.json`.
