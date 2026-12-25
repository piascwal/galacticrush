# Galactic Harvest

Jeu clicker/idle spatial en 3D : on colonise cinq mondes, de la Lune à Titan, jusqu'à les rendre autonomes.

▶️ https://piascwal.github.io/galacticrush/

## Principe

- **Taper** la planète extrait la ressource du monde et charge le réacteur (×1, ×1,5, ×2, ×3), jusqu'à la surcharge (×4).
- **Maintenir et glisser** fait tourner la planète ; **pincer** rapproche.
- Les **filons** violets affleurent régulièrement, parfois sur la face cachée : une flèche au bord du globe indique où tourner.
- Les bâtiments sont posés au sol, les rovers roulent, les dirigeables volent et les stations sont en orbite réelle, donc
  masquées quand elles passent derrière.
- Atteindre l'objectif de chaque bâtiment rend le monde **autonome** : +25 % de production pour tout l'empire. Cinq mondes
  autonomes = victoire.

Toutes les commandes (gestes et clavier) sont dans Réglages > Commandes.

## Direction artistique

Trois mots : **réel, silencieux, habité**.

- « Instrumentation de bord » : encre presque noire, os clair et une seule couleur vive, celle du monde affiché (`--accent`).
- Typographie : Saira, dont la largeur variable marque la hiérarchie.
- Un seul soleil, en haut à gauche de l'image ; la nuit révèle les lumières des colonies.
- Vraies cartes planétaires (voir [CREDITS.md](./public/textures/CREDITS.md)), bâtiments modelés en code avec un même jeu de
  matériaux. Icônes Lucide. Aucun emoji.

## Architecture

```
src/
  lib/data/        contenu : mondes, bâtiments, recherches, bonus
  lib/state/       règles pures et testées (économie, réacteur, sauvegarde), état de la partie et de la session
  lib/scene/       three.js : director (chef d'orchestre), worldView, harvesting, cinématiques, carte, modèles
  lib/systems/     son, clavier, version, classement, vignettes
  lib/components/  interface Svelte
  styles/          une feuille par zone de l'interface
```

L'équilibrage est gardé par `src/lib/state/balance.test.ts`, qui simule des joueurs entiers : environ 50 minutes pour finir avec
un joueur moyen, sans longue attente. Tout changement de coût ou de production doit garder ce test au vert.

Conventions : fichiers de moins de 300 lignes, version de `package.json` incrémentée à chaque livraison (elle s'affiche sur
l'écran titre et sert au bandeau de mise à jour).

## Développement

```bash
npm install
npm run dev         # serveur de dev
npm run check       # typecheck (svelte-check + tsc)
npm run test        # tests unitaires (Vitest)
npm run lint        # ESLint + Prettier --check
npm run format      # Prettier --write
npm run build       # build de production dans dist/
```

L'ancienne version monolithique (avant migration Vite/Svelte) reste disponible pour
référence dans [legacy/galactic-harvest-classic.html](./legacy/galactic-harvest-classic.html).

## Déploiement

Chaque push sur `main` déclenche le workflow `.github/workflows/deploy.yml`, qui
build le projet et publie `dist/` sur GitHub Pages.

À faire une seule fois côté GitHub : **Settings → Pages → Source: GitHub Actions**
(indispensable depuis l'introduction de l'étape de build — un déploiement "Deploy from
a branch" servirait le code source non compilé).

## Roadmap

La suite technique (PWA, portage mobile) est dans [ROADMAP.md](./ROADMAP.md).
