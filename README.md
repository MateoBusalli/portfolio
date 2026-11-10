# Portfolio · Matéo Busalli

Portfolio personnel présentant mon parcours en cybersécurité : expériences, projets, investigations OSINT/DFIR et CV.

Le site est conçu comme un **dossier d'enquête interactif**, version sombre : noir chaud, encre ivoire, rouge tampon. Séquence de boot, graphe d'analyse de liens animé réagissant à la souris, textes qui se « déchiffrent », pièces numérotées, tampons, et un terminal caché (touche `T`).

### Accès
En ligne sur [intelith.com](https://intelith.com/) et [intelith.fr](https://intelith.fr/) (domaine personnel).

### Pages
- `index.html` · accueil : présentation, expérience, projets marquants, compétences, formation
- `projects.html` · projets détaillés (sécurité, développement & data, hackathons)
- `investigations.html` · investigations, avec l'étude de cas `investigations/epitech-leak-jan2026.html`
- `cv.html` · CV consultable et téléchargeable
- `contact.html` · formulaire de contact (Formspree)

### Stack
- HTML5 / CSS3 (design system maison, un seul `css/main.css`, zéro framework)
- JavaScript vanilla, zéro dépendance :
  - `js/main.js` · boot, curseur réticule, scramble, reveals au scroll, transitions de page, horloge, menu
  - `js/graph.js` · constellation de nœuds façon graphe OSINT (canvas 2D, pseudo-3D)
  - `js/terminal.js` · terminal interactif (commandes bilingues, historique, easter eggs)
  - `js/i18n.js` · bilingue FR/EN
- Formspree pour le formulaire de contact
- Polices Archivo (variable, axe de largeur) & IBM Plex Mono (Google Fonts)

### Caractéristiques
- Responsive, bilingue français / anglais
- Respect de `prefers-reduced-motion` (animations, canvas et boot désactivés)
- Canvas en pause hors écran / onglet masqué
- `?noboot=1` pour sauter la séquence de boot (debug)

### Auteur
**Matéo Busalli**
