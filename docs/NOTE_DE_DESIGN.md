# Note de design — Seven Truth (Espace interne)

**Projet** : Espace interne du label musical et studio média Seven Truth (Thiès, Sénégal)  
**Périmètre actuel** : Espace interne uniquement (`connexion`, `dashboard patron`, `pilotage admin`, `espaces équipe`, `salles`, `matériel`, `finances`, `audit`). *Le site vitrine public est volontairement mis en pause jusqu'à l'ouverture de sa phase dédiée.*

---

## Page 1 — Parti pris éditorial et choix structurants

### 1. Ancrer un outil métier dans la culture d'un label musical à Thiès

Un logiciel interne de studio d'enregistrement et de production média ne doit ressembler ni à une banque en ligne générique, ni à un modèle SaaS californien. Chez **Seven Truth**, on manipule des sessions de voix, des plateaux multi-caméras, des cautions de matériel optique et des encaissements en francs CFA (espèces, Wave, Orange Money).

Nous avons emprunté le vocabulaire graphique des **pochettes de vinyle 33 tours** et des **fiches techniques d'atelier** :
- **Grille éditoriale apparente** : filets continus de `1px` noir encre (`#111111`) qui structurent l'écran en cellules franches plutôt qu'en boîtes flottantes.
- **Numérotation de chapitres** (`01 / RECETTES`, `02 / DÉPENSES`, `03 / SOLDE NET`, `01 / MES TÂCHES`) composée en chasse fixe, comme les pistes d'une face de disque ou les repères d'une feuille de studio.
- **Mot-symbole typographique** : `SEVEN TRUTH` composé directement en **Anton**, sans mascotte ni pictogramme superflu.

### 2. Discipline chromatique : trois teintes et une seule gamme neutre

Toute la palette repose sur quatre registres déclarés dans [`tailwind.config.ts`](../tailwind.config.ts) et [`:root`](../app/globals.css) :
1. **Papier crème (`#FAF7F0`)** : surface principale, chaleureuse et non éblouissante lors d'une consultation prolongée sur téléphone ou en cabine sombre.
2. **Noir encre (`#111111`)** : texte principal, filets structurants, courbe des recettes et états actifs (contraste **17,4:1** sur papier crème).
3. **Rouge signature (`#D7261E`)** : réservé exclusivement à **l'unique action principale de l'écran**, aux alertes opérationnelles (retards matériel, cautions non restituées, mois verrouillé) et à la courbe des dépenses. Il ne couvre jamais de grands aplats.
4. **Famille unique de gris chauds (`#F5F1E6` à `#36332E`)** : sous-couches papier et textes secondaires. Le gris secondaire `#5C584F` maintient un contraste vérifié de **6,4:1** (supérieur au seuil WCAG AA de 4,5:1), et `#36332E` atteint **11,2:1** (WCAG AAA).

### 3. Hiérarchie typographique à échelle fermée

Trois polices, chacune cantonnée à un rôle exclusif sur l'échelle stricte `12, 14, 16, 20, 28, 40, 64, 96 px` :
- **Anton** : titres de pages et grands indicateurs financiers du mois (`40px` sur mobile, `64px` sur grand écran) pour une lecture en moins de trois secondes. Jamais utilisée pour des paragraphes, des boutons ou des en-têtes de tableau.
- **Inter** : texte d'interface, libellés de formulaires, navigation et intitulés de tâches (`14px` et `16px`).
- **JetBrains Mono (`tabular-nums`)** : montants entiers en `FCFA` alignés à droite, références Wave / Orange Money, horodatages `Africa/Dakar` et numéros de série.

### 4. Lecture en trois secondes et règle d'une seule action principale

- **Dashboard Patron (`/patron`)** : strictement en lecture seule. L'ouverture affiche immédiatement les trois chiffres du mois (Recettes, Dépenses, Solde net) et leur variation par rapport à la période précédente. La répartition par moyen de paiement utilise des **barres horizontales** (lisibles d'un coup d'œil sur téléphone), suivies de **courbes sobres sans remplissage** pour l'évolution temporelle. Les boutons d'export certifié (CSV et PDF) ferment la page en bas de document, sans concurrencer la lecture des chiffres.
- **Pilotage Admin (`/admin`)** : une seule action principale en haut à droite (*« Saisir une écriture financière »*), quatre compteurs mensuels, et une **colonne dédiée aux alertes** à droite pour traiter immédiatement les anomalies.
- **Espaces Équipe (`/my`)** : ouverture directe sur `01 / MES TÂCHES` et `02 / MON PLANNING`, suivis des projets du domaine. Aucune donnée financière n'est transmise par le serveur.

---

## Page 2 — Ce qui a été retiré (et pourquoi) + Responsive & Mouvement

### 5. Inventaire des tics « template / IA » éliminés

| Avant (réflexe générique / IA) | Après (système Seven Truth) | Pourquoi ce retrait améliore l'outil |
| --- | --- | --- |
| Ombres portées diffuses (`box-shadow` floues) et cartes surélevées au survol (`y: -2px`) | Filets continus `1px solid #111111` à plat sur papier `#FAF7F0` | Évite l'aspect « widget SaaS » et renforce la rigueur d'un grand-livre comptable et d'une pochette imprimée. |
| Badges tricolores « feu routier » (vert émeraude, jaune moutarde, rouge) | Monochrome encre/papier (`#111111` / `#FAF7F0`) + rouge `#D7261E` uniquement pour les sorties et alertes | Préserve l'unité chromatique de la marque sans transformer le tableau de bord en sapin de Noël. |
| En-tête vitré translucide (`backdrop-blur-sm` / effet glassmorphism) | Bandeau franc `#FAF7F0` bordé d'un filet encre net | Plus lisible, plus rapide au rendu mobile et fidèle au support papier. |
| Graphique en barres épaisses ou aires colorées sous courbe | `LineChart` à deux courbes nettes (`2px`, `#111111` et `#D7261E`) sans remplissage | Permet de comparer immédiatement le croisement recettes/dépenses sans bruit visuel. |
| Animation ressort (`type: 'spring'`) sur l'onglet actif et élévation au survol des cartes | Courbe de décélération douce `cubic-bezier(0.22, 1, 0.36, 1)` entre `200ms` et `450ms`, sans rebond | Un outil consulté vingt fois par jour doit répondre avec calme et précision, jamais rebondir. |
| Multiples boutons d'action en haut du dashboard admin et exports tout en haut du dashboard patron | Une seule action principale par écran ; exports CSV/PDF sobres placés en pied de compte rendu patron | Clarifie la hiérarchie visuelle et respecte l'ordre naturel de lecture (consulter, vérifier, puis exporter). |
| Tableaux larges forcés en défilement horizontal sur smartphone (`375px`) | Bascule automatique en **listes de cartes éditoriales** sous `768px` (montant et catégorie en premier) | Le patron consulte les chiffres depuis son téléphone à Thiès : tout est lisible verticalement à une main, sans zoom ni scroll latéral. |

### 6. Conception mobile-first (`375px` → `768px` → `1024px` → `1440px`)

1. **Zéro débordement horizontal** : `overflow-x: clip` sur `html` et `body`, conteneurs fluides et vérification automatisée par Playwright à `375px`, `768px` et `1440px` (`scrollWidth <= innerWidth`).
2. **Double navigation mobile ergonomique** : sous `1024px`, l'espace interne combine une **barre inférieure fixe** (4 destinations principales du rôle connecté + bouton *« Plus »*) et un **menu plein écran** typographique en Anton donnant accès à l'ensemble des modules autorisés.
3. **Cibles tactiles** : champs et boutons respectent une hauteur minimale confortable (`44px` sur les contrôles principaux) avec un anneau `:focus-visible` immédiat en rouge `#D7261E` (`2px`, décalage `2px`) pour la navigation clavier.

### 7. Politique d'animation et sobriété énergétique

- **Outil unique dans l'espace interne** : `motion/react` encadré par `<MotionConfig reducedMotion="user">`.
- **Règle de coupure** : lorsque le système ou le navigateur signale `prefers-reduced-motion: reduce`, toutes les transitions de liste, jauges et changements de page s'arrêtent instantanément pour afficher l'état final sans délai.
