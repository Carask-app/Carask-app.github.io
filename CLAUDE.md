# Carask : consignes pour Claude

Ce dépôt est public : ne rien y écrire de privé ni aucun secret. Le rôle de
chaque fichier et la mise en service sont dans `README.md`.

## Plan du code

Pas d'étape de construction : modules JavaScript chargés directement. Seul
`app.js` est gros (140 000 caractères) : **ne pas le lire en entier**. Pas de
numéro de ligne ici, ils changent à chaque version.

```bash
grep -n '^/\* -----' app.js                    # sommaire à jour
section(){ awk -v t="$1" 'index($0,"/* -----")==1{p=index($0,t)>0} p' app.js; }
section 'Papiers' | cut -c1-600                # une section, lignes coupées
```

`cut` sert à repérer. Avant de modifier une ligne, la lire en entier. Ne jamais
ouvrir en entier `peages/peages.json`, `peages/villes.json` ni `catalogue/`.

| Sujet | Où | Repères |
| --- | --- | --- |
| Contenu des pages | `app.js`, `Pages` | `pages`, `listes`, `route`, `rendre` |
| Formulaires et enregistrement | `app.js`, `Formulaires` | `formes`, `ouvrir`, `enreg`, `ecrire` |
| Boutons | `app.js`, `Actions` | `actions`, attribut `data-do` |
| Choix du véhicule | `app.js`, `Choix du véhicule` ; `catalogue.js` | `ouvrirChoix`, `chercher` |
| Bande d'alerte, rappels constructeur | `app.js`, `Bande d'alerte` ; `campagnes.js` | `dessineBande`, `alertesVues` |
| Graphiques, dépenses, consommation | `app.js`, `Graphiques` ; `calculs.js` | `courbe`, `conso`, `frais` |
| Papiers (carte grise, permis…) | `app.js`, `Papiers` | `blocPapiers`, `ajouterPapiers` |
| Rappels, contrôle technique, pneus hiver | `calculs.js` | `rappels`, `controle`, `pneusHiver`, `alertesAFaire` |
| Trajet et péages | `itineraire.js`, `peages/calcul.js` | `calculerTrajet`, `peages` |
| Stations et prix du carburant | `carburants.js` | `chercherLieu`, `prixAutour` |
| Lecture d'une facture | `facture.js` | `lireFichier`, `analyser` |
| Dossier de revente | `app.js`, `Dossier de revente` ; `pdf.js` | `creerDossier`, `dossier` |
| Photos des véhicules | `photos.js`, `dessin.js` | `photo`, `chercher` |
| Compte, synchronisation, factures, notifications | `plateforme.js` | `db`, `synchro`, `factures`, `activerNotif` |
| Serveur | `supabase/` | `al_sync`, `al_alertes_a_envoyer` |

### Données

- Cinq collections : `vehicules`, `entretiens`, `garages`, `releves`,
  `planifies`. Le détail des champs est dans `README.md`, partie « Fiches ».
- Sur l'appareil, une clé par fiche : `al-d:<collection>/<id>`. Lire dans `D`
  (`calculs.js`), écrire seulement par `db` (`plateforme.js`) : c'est lui qui
  marque la fiche à envoyer.
- Une nouvelle collection s'ajoute dans `COLS`, dans `D` et dans la table
  `al_items` (`supabase/schema.sql`).

### Pièges connus

- À chaque publication, monter le numéro `carask-N` de `sw.js`, sinon les
  applis ouvertes ne se mettent pas à jour. Un nouveau fichier de l'appli
  s'ajoute aussi à la liste de `sw.js`. Inutile pour ce fichier-ci.
- Tout texte venu d'ailleurs passe par `esc()` avant d'être affiché.
- La politique de sécurité (balise CSP de `index.html`) bloque tout nouveau
  site : l'y ajouter si besoin.
- iPhone : passer par `iphone.js` pour les fichiers et les images. Pas de
  `(?<!…)` dans les expressions régulières, l'appli ne s'ouvrirait plus sur un
  iOS ancien.
- Ne jamais inventer un prix, un tarif de péage ou une référence de pièce.
  Sources et limites des péages : `peages/LICENCES.md`.
- L'ancien dépôt privé `lobrask/carask` date du 28 décembre 2026 : ne pas
  partir de lui.

## Essais

Ne pas appeler en boucle les services publics (Valhalla, Géoplateforme,
Wikimedia, Opendatasoft) ni Supabase : enregistrer une réponse sur le disque et
la relire à chaque passage.

Si une section ou un fichier est ajouté ou renommé, mettre ce plan à jour dans
la même demande.
