export type Localized<T = string> = { fr: T; en: T }

export interface ExperienceItem {
  id: string
  role: Localized
  org: Localized
  date: Localized
  bullets: Localized<string[]>
  tags?: Localized<string[]>
}

export interface ProjectItem {
  id: string
  category: "security" | "dev" | "hackathons"
  featured?: boolean
  title: Localized
  context: Localized
  summary: Localized
  description: Localized
  tags: Localized<string[]>
  github?: string
  /** rapport complet lisible dans le portable (appli Rapport) */
  report?: boolean
}

export interface SkillGroup {
  id: string
  title: Localized
  items: Localized<string[]>
}

export interface EducationItem {
  title: Localized
  detail: Localized
  date: Localized
}

export const PROFILE = {
  name: "Matéo Busalli",
  email: "redacted@example.invalid",
  github: "https://github.com/MateoBusalli",
  linkedin: "https://www.linkedin.com/in/mateo-busalli",
  location: { fr: "Montpellier, France", en: "Montpellier, France" },
  role: {
    fr: "Étudiant en cybersécurité à Epitech",
    en: "Cybersecurity student at Epitech",
  },
  bio: {
    fr: "Spécialisé en cybersécurité (DFIR, OSINT, SecOps). Je développe des outils d'analyse de sécurité (SAST/DAST, détection, observabilité) et je documente des investigations OSINT dans un cadre strictement légal.",
    en: "Focused on cybersecurity (DFIR, OSINT, SecOps). I build security tooling (SAST/DAST analysis, detection, observability) and document OSINT investigations within a strictly legal framework.",
  },
  availability: {
    fr: "Recherche un stage en cybersécurité / forensic (4 à 5 mois) à partir d'avril 2027.",
    en: "Looking for a 4–5 month cybersecurity / forensics internship starting April 2027.",
  },
}

export const EXPERIENCES: ExperienceItem[] = [
  {
    id: "aer",
    role: {
      fr: "Assistant pédagogique (AER) · Bénévolat",
      en: "Teaching Assistant (AER) · Volunteer",
    },
    org: { fr: "Epitech Montpellier", en: "Epitech Montpellier" },
    date: { fr: "sept. – oct. 2026", en: "Sept – Oct 2026" },
    bullets: {
      fr: [
        "Encadrement d'une piscine, session intensive de programmation en C.",
        "Accompagnement méthodologique : aider les étudiants à chercher et déboguer en autonomie.",
        "Sensibilisation à la sécurité des postes laissés déverrouillés.",
      ],
      en: [
        "Supervised a 'piscine', an intensive C programming bootcamp.",
        "Methodological mentoring: helping students troubleshoot and research autonomously.",
        "Workstation security awareness regarding unlocked sessions.",
      ],
    },
    tags: {
      fr: ["C", "Pédagogie", "Sensibilisation sécurité"],
      en: ["C", "Teaching", "Security awareness"],
    },
  },
  {
    id: "septeo",
    role: {
      fr: "Développeur SecOps · Stage",
      en: "SecOps Developer · Internship",
    },
    org: {
      fr: "SEPTEO · Sophia Antipolis (à distance)",
      en: "SEPTEO · Sophia Antipolis (remote)",
    },
    date: { fr: "juin – juil. 2026", en: "June – July 2026" },
    bullets: {
      fr: [
        "Développement full stack, seul et de bout en bout, d'un outil d'analyse SAST et DAST agentique.",
        "IA utilisée comme juge pour écarter les faux positifs.",
        "Rapport à deux niveaux : synthèse accessible aux non-initiés et volet technique avec correctifs.",
        "Chaîne de traçabilité et d'intégrité : hachage du rapport et du code analysé (copié uniquement, jamais exécuté ni modifié).",
      ],
      en: [
        "Solo end-to-end full-stack development of an agentic SAST and DAST analysis tool.",
        "AI-as-a-judge pipeline to filter out false positives.",
        "Two-tier report: executive summary for non-specialists and technical remediation section.",
        "Traceability and integrity chain: hashing of the report and analyzed code (copied only, never executed or modified).",
      ],
    },
    tags: {
      fr: ["SAST", "DAST", "DevSecOps", "IA"],
      en: ["SAST", "DAST", "DevSecOps", "AI"],
    },
  },
  {
    id: "hospitality",
    role: {
      fr: "Technicien informatique · CDD",
      en: "IT Technician · Fixed-term contract",
    },
    org: {
      fr: "Septeo Hospitality (ex-Sequoiasoft) · Sophia Antipolis",
      en: "Septeo Hospitality (formerly Sequoiasoft) · Sophia Antipolis",
    },
    date: { fr: "juillet 2023", en: "July 2023" },
    bullets: {
      fr: [
        "Équipe infrastructure : maintenance du parc, support et interventions sur site.",
        "Migration Microsoft Azure (SSO) de l'ensemble des postes Windows.",
        "Formation en cybersécurité auprès d'un membre expérimenté de l'équipe cyber du groupe Septeo.",
      ],
      en: [
        "Infrastructure team: fleet maintenance, user support and on-site interventions.",
        "Microsoft Azure (SSO) migration across the Windows workstation fleet.",
        "Cybersecurity training alongside a senior member of the Septeo Group security team.",
      ],
    },
    tags: {
      fr: ["Azure SSO", "Windows", "Support"],
      en: ["Azure SSO", "Windows", "Support"],
    },
  },
  {
    id: "qualiconsult",
    role: {
      fr: "Assistant contrôleur technique BTP · Stage",
      en: "Technical Inspection Assistant · Internship",
    },
    org: { fr: "Qualiconsult · Valbonne", en: "Qualiconsult · Valbonne" },
    date: { fr: "février 2022", en: "February 2022" },
    bullets: {
      fr: [
        "Contrôle du respect des normes sur chantiers, inspection de plans et rédaction de comptes rendus.",
        "Réunions avec architectes, chefs de chantier et autres intervenants.",
      ],
      en: [
        "On-site standards compliance checks, blueprint inspection and technical reporting.",
        "Coordination meetings with architects, site managers and stakeholders.",
      ],
    },
  },
]

export const PROJECTS: ProjectItem[] = [
  {
    id: "sast-dast",
    category: "security",
    featured: true,
    title: {
      fr: "Analyseur SAST / DAST agentique",
      en: "Agentic SAST / DAST Analyzer",
    },
    context: { fr: "SEPTEO · 2026", en: "SEPTEO · 2026" },
    summary: {
      fr: "Outil d'analyse de sécurité développé de A à Z en stage : IA en juge des faux positifs, rapport à deux niveaux et intégrité garantie par hachage.",
      en: "Security analysis tool built from scratch during my internship: AI false-positive triage, two-tier reporting and cryptographic integrity hashing.",
    },
    description: {
      fr: "Outil full stack développé seul en stage : analyse statique et dynamique de code, IA en juge des faux positifs et rapport à deux niveaux de lecture. Chaîne d'intégrité par hachage : le code analysé n'est jamais exécuté ni modifié, uniquement copié.",
      en: "Full-stack tool built solo during an internship: static and dynamic code analysis, AI as a false-positive judge and a two-tier report. Integrity chain via hashing: analyzed code is never executed nor modified, only copied.",
    },
    tags: {
      fr: ["SAST", "DAST", "DevSecOps", "IA"],
      en: ["SAST", "DAST", "DevSecOps", "AI"],
    },
  },
  {
    id: "sentinel-x",
    category: "security",
    featured: true,
    title: { fr: "Sentinel X", en: "Sentinel X" },
    context: { fr: "Epitech · équipe de 3", en: "Epitech · team of 3" },
    summary: {
      fr: "Plateforme d'observabilité et de détection d'incidents reposant sur Wazuh, Prometheus et Grafana.",
      en: "Observability and incident-detection platform built on Wazuh, Prometheus and Grafana.",
    },
    description: {
      fr: "Plateforme d'observabilité et de détection d'incidents : collecte et corrélation d'événements avec Wazuh, métriques via Prometheus et tableaux de bord Grafana.",
      en: "Observability and incident-detection platform: event collection and correlation with Wazuh, metrics via Prometheus and Grafana dashboards.",
    },
    tags: {
      fr: ["Wazuh", "Prometheus", "Grafana", "Détection"],
      en: ["Wazuh", "Prometheus", "Grafana", "Detection"],
    },
  },
  {
    id: "epitech-leak",
    category: "security",
    featured: true,
    title: {
      fr: "Fuite revendiquée visant Epitech",
      en: "Claimed Epitech Data Leak Analysis",
    },
    context: {
      fr: "Investigation · janv. 2026",
      en: "Investigation · Jan 2026",
    },
    summary: {
      fr: "Analyse OSINT d'une fuite revendiquée sur Breachforums : vecteur Azure AD / Graph API, hypothèses techniques et plan de remédiation.",
      en: "OSINT analysis of a leak claimed on Breachforums: Azure AD / Graph API vector, technical hypotheses and remediation plan.",
    },
    description: {
      fr: "Étude de cas complète d'une fuite revendiquée : reconstruction du vecteur Azure AD B2B / Graph API, indicateurs forensiques et plan de réponse à incident en 3 phases.",
      en: "Full case study of a claimed leak: Azure AD B2B / Graph API vector reconstruction, forensic indicators and a 3-phase incident-response plan.",
    },
    tags: {
      fr: ["OSINT", "DFIR", "Azure AD"],
      en: ["OSINT", "DFIR", "Azure AD"],
    },
    report: true,
  },
  {
    id: "hack-juice",
    category: "security",
    title: { fr: "Hack & Juice", en: "Hack & Juice" },
    context: { fr: "Epitech · CTF", en: "Epitech · CTF" },
    summary: {
      fr: "1er campus et 15e au classement général sur OWASP Juice Shop (+50 challenges).",
      en: "1st on campus and 15th overall on OWASP Juice Shop (50+ challenges).",
    },
    description: {
      fr: "Compétition sur OWASP Juice Shop : 1er de mon campus et 15e au classement général. Plus de 50 challenges résolus sur 9 catégories OWASP (injections, authentification cassée, exposition de données, crypto…).",
      en: "OWASP Juice Shop competition: 1st on my campus and 15th overall. Over 50 challenges solved across 9 OWASP categories (injection, broken auth, data exposure, crypto…).",
    },
    tags: { fr: ["OWASP", "Web", "CTF"], en: ["OWASP", "Web", "CTF"] },
    github: "https://github.com/MateoBusalli/Hack-Juice",
  },
  {
    id: "cti-dashboard",
    category: "security",
    title: { fr: "CTI Dashboard", en: "CTI Dashboard" },
    context: { fr: "Projet personnel", en: "Personal project" },
    summary: {
      fr: "Plateforme de Threat Intelligence : 9 flux open source agrégés, assistant IA local en RAG.",
      en: "Threat Intelligence platform: 9 open-source feeds aggregated, local RAG AI assistant.",
    },
    description: {
      fr: "Agrège et recherche des données de menace (OTX, VirusTotal, URLhaus, ThreatFox, MalwareBazaar, CISA KEV, NVD, CERT-FR, Feodo Tracker) dans Elasticsearch. Tableau d'investigation en graphe, frise chronologique et assistant IA (inférence locale Ollama) branché en RAG sur les données ingérées.",
      en: "Aggregates and searches threat data (OTX, VirusTotal, URLhaus, ThreatFox, MalwareBazaar, CISA KEV, NVD, CERT-FR, Feodo Tracker) in Elasticsearch. Graph investigation board, timeline view and an AI assistant (local Ollama inference) using RAG over the ingested data.",
    },
    tags: {
      fr: ["CTI", "FastAPI", "Elasticsearch", "RAG"],
      en: ["CTI", "FastAPI", "Elasticsearch", "RAG"],
    },
    github: "https://github.com/MateoBusalli/CTI-Dashboard",
  },
  {
    id: "argus",
    category: "security",
    title: { fr: "ARGUS", en: "ARGUS" },
    context: { fr: "Projet personnel", en: "Personal project" },
    summary: {
      fr: "Console de reconnaissance faciale en direct (InsightFace / ArcFace), interface web locale.",
      en: "Live facial-recognition console (InsightFace / ArcFace), local web UI.",
    },
    description: {
      fr: "Identification en direct depuis une caméra à partir d'une bibliothèque de photos. Détection et reconnaissance InsightFace (ArcFace), anti-spoofing optionnel, mode LAN en HTTPS avec jeton d'accès pour utiliser la caméra d'un téléphone comme capteur.",
      en: "Live identification from a camera against a photo library. InsightFace (ArcFace) detection and recognition, optional anti-spoofing, LAN mode over HTTPS with an access token to use a phone camera as the sensor.",
    },
    tags: {
      fr: ["Python", "Vision", "ONNX", "OSINT"],
      en: ["Python", "Vision", "ONNX", "OSINT"],
    },
    github: "https://github.com/MateoBusalli/argus",
  },
  {
    id: "pyreline",
    category: "dev",
    title: { fr: "Pyreline", en: "Pyreline" },
    context: { fr: "Jeu WebGL", en: "WebGL game" },
    summary: {
      fr: "Jeu three.js : contenir des feux de forêt procéduraux avec une unité de camions-citernes.",
      en: "three.js game: contain procedural wildfires with a squad of tanker trucks.",
    },
    description: {
      fr: "Monde procédural infini (plaines, forêts, montagnes), propagation du feu poussée par le vent, renforts pilotés par IA, vue aérienne avec Canadair et hélicoptère. 100 % côté client.",
      en: "Infinite procedural world (fields, forests, mountains), wind-driven fire spread, AI-controlled reinforcements, aerial view with water bombers and helicopters. Fully client-side.",
    },
    tags: {
      fr: ["three.js", "WebGL", "Procédural"],
      en: ["three.js", "WebGL", "Procedural"],
    },
    github: "https://github.com/MateoBusalli/pyreline",
  },
  {
    id: "legrandbluff",
    category: "dev",
    title: { fr: "Le Grand Bluff", en: "Le Grand Bluff" },
    context: { fr: "Jeu pixel-art", en: "Pixel-art game" },
    summary: {
      fr: "Casino 8-bit sans argent réel : blackjack, roulette, hold'em (duel en ligne), slots. ~74 ko.",
      en: "8-bit casino, no real money: blackjack, roulette, hold'em (online duel), slots. ~74 KB.",
    },
    description: {
      fr: "Zéro asset externe : police bitmap dessinée en code, sons synthétisés en Web Audio, sprites procéduraux. Hold'em contre le patron ou en duel en ligne, progression persistante.",
      en: "Zero external assets: bitmap font drawn in code, sounds synthesized with Web Audio, procedural sprites. Hold'em against the boss or in an online duel, persistent progression.",
    },
    tags: {
      fr: ["TypeScript", "Canvas", "Web Audio"],
      en: ["TypeScript", "Canvas", "Web Audio"],
    },
    github: "https://github.com/MateoBusalli/legrandbluff",
  },
  {
    id: "nethunter",
    category: "security",
    title: {
      fr: "Multitool Kali NetHunter",
      en: "Kali NetHunter Mobile Lab",
    },
    context: { fr: "OnePlus 6", en: "OnePlus 6" },
    summary: {
      fr: "Plateforme de tests sécurité mobile sur OnePlus 6 (LineageOS, Magisk, NetHunter).",
      en: "Mobile security lab on a OnePlus 6 (LineageOS, Magisk, NetHunter).",
    },
    description: {
      fr: "Transformation d'un OnePlus 6 en plateforme de sécurité mobile : LineageOS, root Magisk, kernel NetHunter et chroot Kali. Scan réseau, Wi-Fi en mode monitor et tests HID, exclusivement sur mes propres appareils.",
      en: "Turned a OnePlus 6 into a mobile security lab: LineageOS, Magisk root, NetHunter kernel and Kali chroot. Network scanning, Wi-Fi monitor mode and HID testing, strictly on my own devices.",
    },
    tags: {
      fr: ["Kali Linux", "Android", "Réseau"],
      en: ["Kali Linux", "Android", "Network"],
    },
  },
  {
    id: "recon-cli",
    category: "security",
    title: { fr: "Outil de reconnaissance", en: "Reconnaissance CLI Tool" },
    context: { fr: "Python", en: "Python" },
    summary: {
      fr: "CLI Python pour la découverte de sous-domaines et noms d'utilisateurs via wordlists.",
      en: "Python CLI for discovering subdomains and usernames from wordlists.",
    },
    description: {
      fr: "Outil en Python de découverte de sous-domaines et de noms d'utilisateurs à partir de wordlists, avec une interface en ligne de commande complète.",
      en: "Python tool for discovering subdomains and usernames from wordlists, with a complete command-line interface.",
    },
    tags: {
      fr: ["Python", "CLI", "OSINT"],
      en: ["Python", "CLI", "OSINT"],
    },
  },
  {
    id: "etodo",
    category: "dev",
    title: { fr: "ETodo", en: "ETodo" },
    context: { fr: "Full-stack", en: "Full-stack" },
    summary: {
      fr: "Application de gestion de tâches full-stack avec JWT, API REST et Docker Compose.",
      en: "Full-stack task manager with JWT auth, REST API and Docker Compose.",
    },
    description: {
      fr: "Application de gestion de tâches full-stack : authentification JWT, CRUD complet et API REST, le tout conteneurisé avec Docker Compose.",
      en: "Full-stack task-management app: JWT authentication, full CRUD and REST API, containerized with Docker Compose.",
    },
    tags: {
      fr: ["React", "Node.js", "MariaDB", "Docker"],
      en: ["React", "Node.js", "MariaDB", "Docker"],
    },
    github: "https://github.com/MateoBusalli/Etodo",
  },
  {
    id: "tardis",
    category: "dev",
    title: { fr: "SNCF Tardis", en: "SNCF Tardis" },
    context: { fr: "Data / ML", en: "Data / ML" },
    summary: {
      fr: "Analyse et prédiction des retards ferroviaires par modèles de régression.",
      en: "Train delay analysis and prediction using regression models.",
    },
    description: {
      fr: "Analyse des retards de trains et prédiction à partir de données historiques : visualisation, statistiques et modèles de régression (Linear, Random Forest, Gradient Boosting).",
      en: "Train-delay analysis and prediction from historical data: visualization, statistics and regression models (Linear, Random Forest, Gradient Boosting).",
    },
    tags: {
      fr: ["Python", "Scikit-Learn", "Streamlit"],
      en: ["Python", "Scikit-Learn", "Streamlit"],
    },
    github: "https://github.com/MateoBusalli/Tardis",
  },
  {
    id: "parcoursup",
    category: "dev",
    title: {
      fr: "Base de données Parcoursup",
      en: "Parcoursup Database",
    },
    context: { fr: "SQL / Data", en: "SQL / Data" },
    summary: {
      fr: "Base SQL (~36 000 entrées) avec interface web de tri et filtrage réalisée pour mon lycée.",
      en: "SQL database (~36,000 entries) with a web search and filtering interface built for my high school.",
    },
    description: {
      fr: "Base de données rassemblant les statistiques Parcoursup (~36 000 entrées), avec une interface web de tri et de filtrage par critères, réalisée pour mon lycée. Données issues de fichiers .xlsx converties en .csv.",
      en: "Database gathering Parcoursup statistics (~36,000 entries), with a web interface for sorting and filtering by criteria, built for my high school. Data converted from .xlsx to .csv.",
    },
    tags: {
      fr: ["Python", "SQL", "Data"],
      en: ["Python", "SQL", "Data"],
    },
  },
  {
    id: "act-in-space",
    category: "hackathons",
    title: { fr: "ACT IN SPACE", en: "ACT IN SPACE" },
    context: { fr: "Cannes · CNES / ESA", en: "Cannes · CNES / ESA" },
    summary: {
      fr: "Hackathon de 24 h autour des technologies spatiales et pitch devant jury.",
      en: "24-hour hackathon around space technologies and jury pitch.",
    },
    description: {
      fr: "Hackathon de 24 h organisé par le CNES et l'ESA : conception d'un projet autour des technologies spatiales et pitch devant un jury.",
      en: "24-hour hackathon run by CNES and ESA: designing a project around space technologies and pitching it to a jury.",
    },
    tags: {
      fr: ["Innovation", "Travail en équipe"],
      en: ["Innovation", "Teamwork"],
    },
  },
  {
    id: "jam-papyrus",
    category: "hackathons",
    title: { fr: "JAM x Papyrus", en: "JAM x Papyrus" },
    context: { fr: "Epitech Nice · 2e place", en: "Epitech Nice · 2nd place" },
    summary: {
      fr: "Platform fighter multijoueur sous Unity récompensé d'une 2e place.",
      en: "Multiplayer platform fighter built in Unity, awarded 2nd place.",
    },
    description: {
      fr: "Game jam récompensée d'une 2e place : développement d'un platform fighter multijoueur sous Unity, en temps limité et en équipe.",
      en: "Game jam awarded 2nd place: building a multiplayer platform fighter in Unity, under time pressure and as a team.",
    },
    tags: {
      fr: ["Unity", "C#", "Game dev"],
      en: ["Unity", "C#", "Game dev"],
    },
  },
]

/* Note : C volontairement retiré de l'onglet Développement */
export const SKILL_GROUPS: SkillGroup[] = [
  {
    id: "security",
    title: { fr: "Sécurité", en: "Security" },
    items: {
      fr: [
        "SAST / DAST",
        "OSINT",
        "DevSecOps",
        "Wazuh · Prometheus · Grafana",
        "Kali Linux",
        "Forensic (bases)",
      ],
      en: [
        "SAST / DAST",
        "OSINT",
        "DevSecOps",
        "Wazuh · Prometheus · Grafana",
        "Kali Linux",
        "Forensics (basics)",
      ],
    },
  },
  {
    id: "dev",
    title: { fr: "Développement", en: "Development" },
    items: {
      fr: ["Python", "Java", "SQL", "JavaScript", "HTML / CSS"],
      en: ["Python", "Java", "SQL", "JavaScript", "HTML / CSS"],
    },
  },
  {
    id: "systems",
    title: { fr: "Systèmes & outils", en: "Systems & tools" },
    items: {
      fr: ["Linux", "Windows", "Android", "Azure (SSO)", "Git"],
      en: ["Linux", "Windows", "Android", "Azure (SSO)", "Git"],
    },
  },
  {
    id: "languages",
    title: { fr: "Langues", en: "Languages" },
    items: {
      fr: ["Français (natif)", "Anglais (TEPITECH 885/990)"],
      en: ["French (native)", "English (TEPITECH 885/990)"],
    },
  },
]

export const EDUCATION: EducationItem[] = [
  {
    title: {
      fr: "Bachelor Informatique · Epitech",
      en: "Bachelor in Computer Science · Epitech",
    },
    detail: {
      fr: "Spécialité cybersécurité · 2e année à Montpellier (1re année à Nice)",
      en: "Cybersecurity major · 2nd year in Montpellier (1st year in Nice)",
    },
    date: { fr: "Depuis 2025", en: "Since 2025" },
  },
  {
    title: {
      fr: "Baccalauréat général, mention bien",
      en: "French Baccalauréat, Mention Bien",
    },
    detail: {
      fr: "Lycée Fénelon, Grasse · spécialités NSI & AMC (anglais)",
      en: "Lycée Fénelon, Grasse · NSI & AMC (English) majors",
    },
    date: { fr: "2025", en: "2025" },
  },
]

export const CERTIFICATIONS = [
  { src: "/images/secnumacademie.png", alt: "SecNumAcadémie · ANSSI" },
  { src: "/images/pix.png", alt: "PIX" },
  { src: "/images/logo-cefr.png", alt: "CEFR English" },
]
