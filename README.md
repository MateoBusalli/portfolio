# Portfolio · Matéo Busalli

Portfolio personnel présentant mon parcours en cybersécurité : expériences, projets, investigations OSINT/DFIR et CV.

Identité visuelle « studio minimal » sombre (noir neutre profond, typo Inter, accent bleu discret, halos de lumière), avec une signature technique : le hero est un **graphe d'analyse de liens en 3D** (Three.js), orbitable à la souris, dont les nœuds lumineux sont cliquables et mènent aux sections du site. Un terminal caché reste accessible (touche `T`).

### Accès
En ligne sur [mateobusalli.fr](https://mateobusalli.fr/) (GitHub Pages, déployé par Actions à chaque push sur `main`).

### Stack
- **React 19 + TypeScript + Vite** · SPA avec React Router (fallback 404 pour GitHub Pages)
- **Tailwind CSS 4 + shadcn/ui** · tokens re-thémés sur l'identité maison (`src/index.css`)
- **Three.js + react-three-fiber + drei** · scène 3D chargée en lazy (chunk séparé, le site ne l'attend pas)
- Bilingue FR/EN (`src/context/i18n.tsx`), contenu centralisé dans `src/data/portfolio.ts`
- Formspree pour le formulaire de contact

### Structure
- `src/pages/` · Accueil (hero 3D), Projets, Investigations (+ étude de cas), CV, Contact
- `src/components/three/NetworkScene.tsx` · constellation 3D (hubs navigables, impulsions, auto-rotation)
- `src/components/` · Navbar, Footer, TerminalDialog, Reveal, Scramble, SectionHead, PageShell

### Développement
```bash
npm install
npm run dev       # serveur de développement
npm run build     # tsc + vite build → dist/
npm run preview   # prévisualisation du build
```

### Caractéristiques
- Respect de `prefers-reduced-motion` (scène 3D et animations désactivées)
- Scène en pause hors écran, DPR plafonné, géométries instanciées
- Responsive ; sur mobile la scène est décorative (le scroll n'est pas détourné)

### Auteur
**Matéo Busalli**
