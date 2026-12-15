# Seven Truth — Espace interne

Application interne de gestion du label musical et média **Seven Truth** (Thiès, Sénégal) : administration, tableau de bord direction (lecture seule), réservations de salles avec contrainte d'exclusion Postgres, parc matériel, registre financier immuable, projets des équipes et journal d'audit.

---

## 1. Stack technique & décisions d'architecture

- **Framework** : Next.js 15 (App Router) + TypeScript strict (`strict: true`, `noUncheckedIndexedAccess: true`).
- **Base de données** : Neon Postgres serverless via `@neondatabase/serverless` (`Pool` WebSocket pour les transactions ACID).
  - *Décision locale* : un pont WebSocket-vers-TCP léger (`scripts/ws-pg-proxy.ts`) et un orchestrateur (`scripts/local-pg.ts`) permettent d'exécuter les tests d'intégration et E2E localement avec `@neondatabase/serverless` (`Pool`) sur PostgreSQL standard, tout en conservant le connecteur Neon natif en production.
- **ORM & migrations** : Drizzle ORM + `drizzle-kit` (`lib/db/migrations/`).
- **Authentification** : Auth.js v5 (`next-auth` Credentials, Argon2id via `@node-rs/argon2`), sessions stockées en base dans la table `sessions`, cookies `httpOnly`, `sameSite=lax`, `secure` en production.
- **Stockage objet** : `@vercel/blob` en production (`BLOB_READ_WRITE_TOKEN`), avec repli automatique hors-webroot (`.storage/`) servi par URL signée HMAC-SHA256 et validation des octets magiques (JPEG, PNG, WebP, PDF ; rejet explicite des exécutables).
- **UI & Système de design** : Tailwind CSS v4 + [`tailwind.config.ts`](./tailwind.config.ts) + [`app/globals.css`](./app/globals.css), composants réutilisables dans [`components/ui/`](./components/ui/), `motion/react` (`MotionConfig reducedMotion="user"`), Recharts (courbes sobres sans remplissage), polices Anton / Inter / JetBrains Mono, palette papier crème (`#FAF7F0`), noir encre (`#111111`), rouge signature (`#D7261E`).
- **Note de design & Captures visuelles** :
  - Note de direction artistique (2 pages, choix & retraits anti-IA) : [`docs/NOTE_DE_DESIGN.md`](./docs/NOTE_DE_DESIGN.md).
  - Captures multi-écrans automatisées (`375px`, `768px`, `1440px`) : [`docs/captures/`](./docs/captures/).
  - Rapport Lighthouse : [`docs/lighthouse-report.json`](./docs/lighthouse-report.json).
- **Exports** : CSV UTF-8 natif (avec protection contre l'injection de formules) et PDF généré côté serveur via `@react-pdf/renderer`.
- **Tests** : Vitest (unitaires + intégration Postgres) et Playwright (parcours des 6 rôles).

---

## 2. Variables d'environnement

Copiez `.env.example` vers `.env.local` et renseignez :

```env
DATABASE_URL="postgresql://neondb_owner:...@ep-...-pooler...neon.tech/neondb?sslmode=require"
AUTH_SECRET="<clé aléatoire >= 32 caractères : openssl rand -base64 32>"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
BLOB_READ_WRITE_TOKEN=""
SEED_ADMIN_EMAIL="admin@seventruth.sn"
SEED_ADMIN_PASSWORD="<mot de passe admin initial>"
RESEND_API_KEY=""
EMAIL_FROM="Seven Truth <ne-pas-repondre@seventruth.sn>"
CRON_SECRET=""
```

---

## 3. Installation, migrations, seed et exécution

```bash
# 1. Installer les dépendances
pnpm install

# Option A (Local sans Neon Cloud) : démarrer Postgres local + pont WebSocket Neon (auto-migré et seedé)
pnpm db:local

# Option B (Neon Cloud) : appliquer les migrations Drizzle + seed sur votre DATABASE_URL Neon
pnpm db:migrate
pnpm db:seed

# Générer les charges fixes du mois courant (idempotent)
pnpm db:recurring

# Lancer le serveur (développement ou production après pnpm build)
pnpm dev
```

---

## 4. Tests & vérification

```bash
# Vérification TypeScript strict
pnpm typecheck

# Build de production Next.js
pnpm build

# Tests unitaires (permissions RBAC, FCFA/Dakar, validation fichiers, horaires)
pnpm test:unit

# Tests d'intégration base de données (triggers immuables, GiST, clôture, Wave unique)
pnpm test:db

# Suite Vitest complète
pnpm test

# Tests E2E Playwright (parcours complet des 6 rôles + console sans erreur)
pnpm test:e2e

# Test de sauvegarde & restauration pg_dump / pg_restore
pnpm tsx scripts/verify-backup-restore.ts
```

---

## 5. Matrice des routes par rôle

Toutes les routes vérifient la session en base et les droits via `can(user, action, resource)` dans `lib/permissions.ts` côté serveur.

| Route | `admin` | `patron` | `influenceur` | `photo_video` | `monteur` | `infographe` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| `/login`, `/forgot-password`, `/reset-password` | Public | Public | Public | Public | Public | Public |
| `/dashboard` | Redirige `/admin` | Redirige `/patron` | Redirige `/my` | Redirige `/my` | Redirige `/my` | Redirige `/my` |
| `/admin` (Vue complète + alertes) | Lecture | 403 | 403 | 403 | 403 | 403 |
| `/admin/users` (Comptes & invitations) | Lecture / Écriture | 403 | 403 | 403 | 403 | 403 |
| `/admin/audit` (Journal d'audit) | Lecture | 403 | 403 | 403 | 403 | 403 |
| `/admin/settings` (Tarifs, horaires, catégories) | Lecture / Écriture | 403 | 403 | 403 | 403 | 403 |
| `/patron` (Dashboard transparence) | Lecture | Lecture seule | 403 | 403 | 403 | 403 |
| `/finance` (Saisie, contre-passation, clôture) | Lecture / Écriture | 403 | 403 | 403 | 403 | 403 |
| `/api/exports/csv` & `/api/exports/pdf` | Lecture / Export | Lecture / Export | 403 | 403 | 403 | 403 |
| `/reservations` (Calendrier salles) | Lecture / Écriture + prix | Lecture seule + prix | 403 | Lecture / Écriture (sans prix) | 403 | 403 |
| `/equipment` (Matériel, sorties, retours) | Lecture / Écriture / Inventaire | Lecture seule + prix | 403 | Sortie / Retour (sans prix) | 403 | 403 |
| `/projects` (Projets, tâches, livrables) | Tous domaines | Lecture seule | Domaine `influence` | Domaine `photo_video` | Domaine `montage` | Domaine `graphisme` |
| `/content` (Calendrier TikTok/YouTube) | Lecture / Écriture | Lecture seule | Lecture / Écriture | 403 | 403 | 403 |
| `/my` (Mes tâches & mon planning) | Personnel | — | Personnel | Personnel | Personnel | Personnel |
| `/api/public/catalog` (Site vitrine phase 2) | Public (salles & packs publics uniquement) | Public | Public | Public | Public | Public |

---

## 6. Politique de sauvegarde Neon (PITR & branches)

1. **Point-in-time Recovery (PITR)** : Neon conserve l'historique WAL continu permettant de restaurer une branche à n'importe quelle seconde sur la fenêtre de rétention du plan (7 à 30 jours).
2. **Branchement instantané avant migration** : avant toute migration critique en production, créer une branche Neon (`neon branches create --name pre-migration-YYYYMMDD`) afin de pouvoir revenir instantanément à l'état antérieur ou tester la migration sans risque.
3. **Export logique chiffré hebdomadaire** : `pg_dump -Fc` exécuté vers un stockage hors-site ; la restauration complète (incluant triggers d'immuabilité et contrainte GiST) est vérifiable à tout moment via `pnpm tsx scripts/verify-backup-restore.ts`.
