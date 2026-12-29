# Carask

Suivi des entretiens du parc automobile familial : véhicules, entretiens, pièces, garages, factures, planning avec alertes.

- `index.html`, `style.css`, `app.js` : écrans. `plateforme.js` : données locales, compte, synchronisation, factures, notifications. Aucune étape de construction.
- `ton.js` : affichage clair ou sombre, selon l'appareil ou le choix fait dans « Mon compte ».
- `images/` et `police/` : photos d'ambiance libres de droits et police Archivo, voir `images/LICENCES.md`.
- `maj.js` : mise à jour automatique. **À chaque publication, monter le numéro `carask-N` de `sw.js`** : c'est lui qui prévient les applis déjà ouvertes, qui se rechargent dès que rien n'est en cours de saisie.
- `iphone.js` : ce que Safari fait autrement (installation, partage de fichiers, photos HEIC).
- `calculs.js` : contrôle technique, rappels, dépenses, consommation et alertes, sans affichage. `pdf.js` : dossier de revente.
- `facture.js` et `lecture/` : lecture d'une facture sur l'appareil (Tesseract et pdf.js, chargés à la demande, licences dans `lecture/LICENCES.md`).
- `campagnes.js` : rappels de sécurité, d'après Safety Gate (Commission européenne, CC0) servi par Opendatasoft. Seuls la marque et le modèle sont envoyés.
- `catalogue.js` et `catalogue/` : listes de marques et de modèles, d'après VehiclesDB (CC BY 4.0, voir `catalogue/LICENCES.md`). Pour les refaire : `python3 catalogue/fabriquer.py <copie du dépôt vehiclesdb>`.
- `carburants.js` : prix des stations, d'après le fichier de l'État (data.economie.gouv.fr, Licence Ouverte 2.0). La ville écrite ou la position arrondie à un kilomètre part seulement quand la personne cherche.
- `enseignes/` : enseigne de chaque station par numéro officiel, d'après OpenStreetMap (ODbL, voir `enseignes/LICENCE.md`).
- `pieces.js` : pièces courantes par famille, selon le type et l'énergie du véhicule et liens pour trouver une référence. Les références affichées sont seulement celles notées par la personne.
- `robots.js` : contrôle anti-robot de Cloudflare (Turnstile) à la connexion et à l'inscription, chargé seulement sur cette page et seulement si `TURNSTILE_CLE` est remplie dans `config.js`.
- `config.js` : adresse et clé **publique** Supabase, clé publique des notifications.
- `supabase/schema.sql` : tables, fonctions et droits. `supabase/functions/alertes` : envoi des alertes.

## Mise en service

1. Exécuter `supabase/schema.sql` dans le projet Supabase (`yoszqnmfkfqxertgrggf`).
2. Déployer la fonction `alertes` sans vérification automatique du jeton (elle le vérifie elle-même). Aucun secret à saisir.
3. Exécuter `supabase/alertes.sql` : il crée le code d'appel dans Vault et programme un appel toutes les 5 minutes. Au premier appel, la fonction crée la paire de clés des notifications et la range dans Vault.
4. Reporter la clé publique (`al_vapid_publique` dans Vault) dans `config.js`. Ne jamais publier les deux autres.
5. Dans Supabase, Authentication : mettre l'adresse du site dans les adresses de retour autorisées.

## Photos des véhicules
`photos.js` montre la photo choisie par la personne, sinon une photo libre du modèle trouvée sur Wikimedia Commons (auteur et licence affichés sur la fiche), sinon le dessin de `dessin.js`. La recherche envoie seulement la marque, le modèle et l'année à Wikimedia.

## Fiches
- `vehicules` : `papiers` (carte grise, assurance ; le permis de conduire, rangé dans un véhicule, est montré dans tous), rangés comme les factures ; `trajets` (favoris) ; `hiver` (rappel des pneus hiver : `fait`, `non`).
- `releves` : un relevé avec `qte` est un plein ou une recharge.
- `planifies` : `ech` marque une échéance (assurance, crédit), `auto` une alerte cachée créée par l'appli pour un rappel ou un contrôle technique. Le serveur envoie toutes celles dont l'heure `quand` est venue.

## Droits
© 2026 Lob. Tous droits réservés : voir [LICENSE.md](LICENSE.md). Le code est visible, il n'est pas libre à réutiliser.
