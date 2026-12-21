# Seven Truth — Site public (`site-public/`)

Site vitrine et réservation client de **Seven Truth** (Thiès, Sénégal), indépendant de l'espace interne.

## Commandes

```bash
cd site-public

# Développement (port 3001 pour cohabiter avec l'espace interne sur 3000)
pnpm dev

# Vérification TypeScript strict & Build de production
pnpm typecheck
pnpm build
pnpm start

# Parcours E2E Playwright, captures 375/768/1024/1440 px, reduced-motion et mode sans JS
pnpm test:e2e

# Audit Lighthouse Mobile (Performance, Accessibilité, Bonnes pratiques, SEO)
node scripts/run-mobile-lighthouse.mjs http://127.0.0.1:3001/
```

Consultez [`NOTE_DE_LIVRAISON.md`](./NOTE_DE_LIVRAISON.md) pour la liste des contenus temporaires à remplacer dans [`content/site-data.ts`](./content/site-data.ts) et le détail des choix de design.
