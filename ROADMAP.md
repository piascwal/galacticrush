# Roadmap technique — Galactic Harvest

> Mise à jour v2.0.0 : le jeu est passé en 3D (three.js). Voir le [README](./README.md) pour l'architecture actuelle.

## 1. Constat de départ

Le jeu était un fichier unique `index.html` (~2200 lignes, HTML + CSS + JS
inline, aucun outil de build, aucun typage, aucun test). C'est un excellent format
pour prototyper vite, mais il devient risqué à faire évoluer : pas de garde-fou à la
compilation, tout changement de la logique économique (production, coûts, sauvegarde)
peut casser silencieusement une autre partie du fichier.

Objectif de ce document : définir une trajectoire **incrémentale** (pas de réécriture
big-bang) vers une stack qui apporte typage strict, tests, CI, et un chemin clair vers
une app mobile — sans jamais bloquer la publication de nouvelles fonctionnalités.

## 2. Stack cible

| Sujet      | Choix                                                                                    | Pourquoi                                                                                                                                                                 |
| ---------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Build      | **Vite**                                                                                 | zero-config, TS natif, dev server instantané, plugin PWA officiel                                                                                                        |
| Langage    | **TypeScript strict** (`strict: true`, `noUncheckedIndexedAccess`, `noImplicitOverride`) | le cœur du jeu est du calcul (coûts, taux, offline progress) — le typage évite la classe de bugs la plus fréquente dans ce genre d'idle game                             |
| UI         | **Svelte 5** (runes)                                                                     | compile vers du DOM proche de ce qui existait déjà, transitions intégrées, bundle minuscule (important pour le futur wrapping Capacitor) — voir discussion du 2026-08-20 |
| État       | store typé en classes `$state` (`gameState.svelte.ts`) + logique pure dans `economy.ts`  | permet de tester la logique indépendamment du DOM et de Svelte                                                                                                           |
| Style      | CSS global, une feuille par zone (`src/styles/`)                                         | pas besoin de Tailwind, le design system existant (`--accent`, `--energy`, etc.) est déjà cohérent ; CSS scopé par composant repoussé à plus tard                        |
| Tests      | **Vitest** (logique) — fait pour `economy.ts` ; Playwright (parcours clé) à ajouter      | la logique économique est la partie la plus fragile aux régressions                                                                                                      |
| Qualité    | ESLint (`typescript-eslint` strict + `eslint-plugin-svelte`) + Prettier — fait           | bloque les erreurs avant le commit ; `npm run lint` / `npm run format`                                                                                                   |
| CI         | GitHub Actions : lint + typecheck + test + build sur chaque push/PR — fait               | `ci.yml` (branches/PR) et `deploy.yml` (main, build + déploiement)                                                                                                       |
| Sauvegarde | schéma de save **versionné** + fonctions de migration                                    | indispensable dès qu'on change la forme du `GameState` en prod                                                                                                           |

## 3. Migration incrémentale

- **Étape 0 — fait** : dépôt Git, icônes (favicon + PWA + mobile), déploiement
  GitHub Pages via Actions.
- **Étapes 1 à 3 — fait** : Vite + Svelte 5 + TypeScript strict. Données de jeu
  typées (`PlanetDef`, `BuildingDef`, `RdDef`, ...), logique économique pure et
  testable dans `src/lib/state/economy.ts`, monolithe découpé en composants Svelte
  (`state/`, `systems/`, `components/`). Le CSS reste volontairement global (un seul
  `app.css`, fidèle à l'original) plutôt que scopé composant par composant, pour
  limiter le risque de régression visuelle sur ce premier passage.
- **Étape 4 — fait pour la logique économique** : `economy.test.ts` (Vitest, 17 tests)
  couvre les coûts, la production, l'autonomie, la valeur de clic et leurs
  interactions avec les bonus/recherches. Manque encore : tests e2e (Playwright) sur
  les parcours clés (achat, déblocage planète, victoire). Depuis la v2 : sauvegarde
  versionnée sur l'appareil, gains hors ligne et simulateur d'équilibrage, tous testés.
- **Étape 5 — fait** : `deploy.yml` (push sur `main`) et `ci.yml` (PR/branches) font
  tous les deux typecheck + lint + test + build avant de publier ou de merger.
- **Étape 6** : PWA complète via `vite-plugin-pwa` (service worker, cache offline,
  installable) — le manifest et les icônes sont déjà prêts pour ça.
- **Bonus non prévu initialement** : accessibilité clavier des éléments interactifs
  (cartes, onglets, astre cliquable — rôle ARIA + activation Entrée/Espace + Échap
  pour fermer les overlays), corrigée en même temps que le lint la révélait.

Chaque étape est un PR indépendant qui laisse le jeu jouable à tout moment.

## 4. Plan mobile

**Recommandation : Capacitor (Ionic)**, pas une réécriture React Native.

L'interface est en DOM et la planète en WebGL, deux choses que la WebView gère : l'empaqueter
avec Capacitor donne une app native quasi gratuite : même code, mêmes tests, accès aux
API natives (haptics, notifications, achats in-app) quand le besoin arrivera.
Point à surveiller sur de vrais appareils : la fluidité 3D (le jeu baisse déjà sa qualité
de rendu tout seul quand elle chute).

Étapes concrètes (une fois l'étape 5 ci-dessus faite, pour builder depuis `dist/`) :

1. `npm install @capacitor/core @capacitor/cli` puis `npx cap init`
2. `npx cap add ios` / `npx cap add android`
3. `capacitor.config.ts` → `webDir: 'dist'`
4. Génération des icônes/splash natifs via `@capacitor/assets`, à partir des sources
   déjà prêtes dans `public/icons/icon.svg` et `public/icons/icon-maskable.svg`
5. Remplacer `localStorage` par `@capacitor/preferences` pour une sauvegarde fiable
   côté natif (localStorage peut être purgé par l'OS sur mobile)
6. Distribution : TestFlight (iOS) et piste de test interne (Android), puis stores

## 5. Robustesse — points à corriger tôt

- CSP (`Content-Security-Policy`) : plus aucun asset externe ne la bloque.

## 6. Priorisation suggérée

1. ~~Étapes 1 → 2 (Vite + TS strict + données typées)~~ — fait.
2. ~~Étape 4 (tests sur la logique économique)~~ — fait pour `economy.ts`.
3. Étape 6 (PWA) + plan mobile Capacitor : quand le besoin "app mobile" devient concret.
4. Tests e2e (Playwright) sur les parcours clés, avant d'ajouter de grosses features.
