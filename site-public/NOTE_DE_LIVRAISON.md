# Note de livraison — Site public Seven Truth (`site-public/`)

**Projet** : Site vitrine public de **Seven Truth** (Thiès, Sénégal)  
**Architecture** : Application Next.js 15 indépendante dans [`site-public/`](./), séparée de l'espace interne.

---

## 1. Identité visuelle & règles respectées

- **Palette stricte** : blanc `#FFFFFF`, rouge `#D7261E`, noir `#111111` et gris neutres (aucun crème ni beige, aucun dégradé criard ni halo).
- **Typographie** : `Anton` (titres), `Inter` (texte courant), `JetBrains Mono` (chiffres et dates).
- **Rayons & espacements** : `14 px` sur les cartes, images et bloc de contact ; `120 px` entre sections sur desktop (`72 px` sur mobile).
- **Règles rédactionnelles** : 100 % en français, zéro tiret long (`—` ou `--`), zéro prix inventé, zéro faux chiffre (`[À FOURNIR]`), zéro faux témoignage affiché.

---

## 2. Structure en 10 sections (dans l'ordre)

1. **En-tête et hero scindé** : badge « Studio et label à Thiès », `<h1>` en deux lignes, bouton « Discutons de votre projet », visuel studio (`[Vidéo hero à fournir]`) + disque vinyle 3D au scroll sur desktop (`<= 900 px` : bouton menu rond en haut à droite).
2. **Qui nous sommes** : mise en page magazine + bande d'images défilante avec pause au survol.
3. **Chiffres** : 4 tuiles rouges `#D7261E` (`[À FOURNIR]`, compteur animé uniquement lorsqu'une valeur numérique est fournie).
4. **Services** : accordéon 4 pôles avec icône `+` pivotant à `45°` et image fixe à droite sur desktop (au-dessus sur mobile).
5. **Projets** : cartes empilées au scroll (`sticky`) en alternance blanc/rouge, ratio `21/8` sur desktop et `16/10` sur mobile (`[Projet à fournir]`).
6. **Témoignages** : double bande inverse prête pour les avis réels ; aucune fausse carte affichée tant que les témoignages ne sont pas fournis.
7. **Location de matériel** : catalogue filtrable par catégorie, sans prix inventés, bouton « Demander un devis » pré-remplissant le formulaire de contact.
8. **Seven Truth Digital & Senludo** : grille des 7 services digitaux validés + bloc rouge **Senludo** (`https://www.senludo.com/`, logo officiel, capture en jeu dans un cadre téléphone, boutons App Store / Google Play désactivés « Bientôt disponible » tant que le statut n'est pas « Disponible »).
9. **FAQ** : colonne gauche sticky + accordéon Radix à droite (`[Réponse à valider avant mise en ligne]`).
10. **Contact** : bloc rouge `#D7261E` à coins arrondis `14 px`, bouton « Écrire sur WhatsApp » **désactivé** tant que le numéro officiel n'est pas validé, et formulaire avec case de consentement explicite (`POST /api/contact`).
11. **Pied de page** : logo officiel `Seven Truth`, liens rapides, mentions légales et mention technique **Seven Truth Digital**.

---

## 3. Contenus à fournir avant mise en ligne

Centralisés dans [`content/site-data.ts`](./content/site-data.ts) :
- Vidéo ou photo hero officielle (`[Vidéo hero à fournir]`).
- Photo de l'équipe au travail (`[Photo à fournir : Équipe au travail]`) et photos définitives des machines et services.
- Chiffres réels des 4 tuiles (`METRICS_TILES`).
- Projets réels et citations clients (`PROJECTS_STACK` et `REAL_TESTIMONIALS`).
- Adresse exacte à Thiès, numéro de téléphone et numéro WhatsApp officiel (`whatsappValidated: true`).
- Liens App Store / Google Play et statut définitif de **Senludo** (`SENLUDO_SHOWCASE`).
- Réponses validées de la FAQ et `NINEA`/`RCCM` dans [`app/mentions-legales/page.tsx`](./app/mentions-legales/page.tsx).

---

## 4. Résultats mesurés sur build de production & relecture externe

- **Build & TypeScript** : `pnpm build && pnpm typecheck` validés (0 erreur, `181 kB` First Load JS).
- **Tests E2E Playwright (`4/4` réussis)** :
  - Vérification des 10 sections, zéro tiret long, zéro prix inventé, WhatsApp désactivé, pré-remplissage devis, formulaire avec consentement, routes SEO (`/sitemap.xml`, `/robots.txt`, `/opengraph-image`, `/mentions-legales`) et `0` erreur console.
  - Captures multi-écrans (`375 px`, `768 px`, `1024 px`, `1440 px`) dans [`docs/captures/`](./docs/captures/) avec `0` débordement horizontal.
  - `prefers-reduced-motion: reduce` et navigation **sans JavaScript** (`POST /api/contact` natif) validés.
- **Scores Lighthouse mobile (build de production, mesurés tels quels)** :
  - Performance : **73 / 100** (`LCP 2,6 s`, `CLS 0`, `FCP 1,7 s`)
  - Accessibilité : **95 / 100**
  - Bonnes pratiques : **100 / 100**
  - SEO : **92 / 100**
  - Rapport complet : [`docs/lighthouse-mobile.json`](./docs/lighthouse-mobile.json).
- **Relecture visuelle externe** : validée par un relecteur indépendant sur les captures `375w`, `768w`, `1024w` et `1440w` (verdict « Non, ne ressemble pas à un modèle ou à une IA » ; ajustements appliqués sur le passage en carte verticale à `768 px` pour la location et le cadrage du vinyle 3D à `1024 px`).
