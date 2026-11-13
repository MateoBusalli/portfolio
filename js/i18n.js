/* Bilingue FR/EN.
   Le HTML est rédigé en français (source). On capture chaque original
   au chargement ; seules les traductions anglaises sont définies ici.
   Expose window.I18N { current, set, toggle } + événement 'langchange'. */
(function () {
    'use strict';

    var EN = {
        // Navigation / commun
        'nav.home': 'Home',
        'nav.projects': 'Projects',
        'nav.investigations': 'Investigations',
        'nav.cv': 'Resume',
        'nav.contact': 'Contact',
        'footer.copy': '© 2026 Matéo Busalli · Montpellier, France',
        'common.readMore': 'Open the file',
        'common.readCase': 'Read the analysis',
        'common.teamwork': 'Teamwork',

        // UI / habillage
        'ui.status': 'Available from April 2027',
        'ui.scroll': 'Scroll',
        'ui.termHint': 'press <kbd>T</kbd> for the terminal',
        'hero.role': 'Role',
        'hero.roleVal': 'Cybersecurity student · Epitech',
        'hero.focus': 'Focus areas',
        'hero.loc': 'Location',
        'hero.langs': 'Languages',
        'hero.avail': 'Availability',
        'hero.availVal': 'Internship · April 2027',
        'cta.big': 'Let’s work <span class="acc">together</span>.',
        'footer.integrity': 'Designed and hand-coded · no framework, no template',
        'case.kicker': 'Case study · DFIR',

        // Accueil
        'home.title': 'Matéo Busalli',
        'home.eyebrow': 'Cybersecurity · DFIR · SecOps',
        'home.lead': 'Computer science student at Epitech, cybersecurity major. I build security tooling (SAST/DAST analysis, detection, observability) and run documented OSINT investigations within a strictly legal framework.',
        'home.availability': 'Available for a cybersecurity / forensics internship, 4 to 5 months, from April 2027',
        'home.ctaProjects': 'View projects',
        'home.ctaContact': 'Get in touch',
        'home.expEyebrow': 'Background',
        'home.expTitle': 'Experience',
        'exp.septeo.role': 'SecOps Developer · internship',
        'exp.septeo.remote': '(remote)',
        'exp.septeo.date': 'June – July 2026',
        'exp.septeo.b1': 'Full-stack development, alone and end to end, of an agentic SAST and DAST analysis tool.',
        'exp.septeo.b2': 'AI used as a judge to discard false positives.',
        'exp.septeo.b3': 'Two-tier report: a summary accessible to non-specialists and an expert section with the fixes to apply.',
        'exp.septeo.b4': 'Traceability and integrity chain: hashing of the report and of the analyzed code; the code is never executed nor modified, only copied.',
        'exp.aer.role': 'Teaching assistant (AER) · volunteer',
        'exp.aer.date': 'Sept. – Oct. 2026',
        'exp.aer.b1': 'Supervision of a "piscine", an intensive C programming bootcamp.',
        'exp.aer.b2': 'Methodological guidance: helping students figure out where to look, without giving them the answers.',
        'exp.aer.b3': 'Raising awareness about the security of unlocked workstations.',
        'exp.aer.tag1': 'Teaching',
        'exp.aer.tag2': 'Security awareness',
        'exp.hosp.role': 'IT Technician · fixed-term contract',
        'exp.hosp.date': 'July 2023',
        'exp.hosp.b1': 'Infrastructure team: hardware maintenance, support and on-site interventions.',
        'exp.hosp.b2': 'Microsoft Azure (SSO) migration of the entire Windows fleet.',
        'exp.hosp.b3': 'Cybersecurity training with a senior member of the Septeo group cyber team.',
        'exp.quali.role': 'Construction Technical Inspector Assistant · internship',
        'exp.quali.date': 'February 2022',
        'exp.quali.b1': 'Checking standards compliance on construction sites, inspecting plans and writing reports.',
        'exp.quali.b2': 'Meetings with architects, site managers and other stakeholders.',
        'home.projEyebrow': 'Selection',
        'home.projTitle': 'Featured projects',
        'proj.sast.title': 'Agentic SAST / DAST analyzer',
        'proj.sast.ctx': 'SEPTEO · 2026',
        'proj.sast.desc': 'Security analysis tool built from scratch during an internship: AI as a false-positive judge, a two-tier report, and integrity guaranteed by hashing the code and the report.',
        'proj.sentinel.ctx': 'Epitech · team of 3',
        'proj.sentinel.desc': 'Observability and incident-detection platform built on Wazuh, Prometheus and Grafana.',
        'proj.leak.title': 'Claimed Epitech data leak',
        'proj.leak.ctx': 'Investigation · Jan. 2026',
        'proj.leak.desc': 'OSINT analysis of a leak claimed on Breachforums: Azure AD / Graph API vector, technical hypotheses and remediation plan.',
        'home.skillsTitle': 'Skills',
        'skills.security': 'Security',
        'skills.forensicTag': 'Forensics (basics)',
        'skills.dev': 'Development',
        'skills.systems': 'Systems & tools',
        'skills.languages': 'Languages',
        'skills.french': 'French · native',
        'skills.english': 'English · TEPITECH 885/990',
        'home.eduEyebrow': 'Education',
        'home.eduTitle': 'Education & certifications',
        'edu.epitech.title': 'Bachelor in Computer Science · Epitech',
        'edu.epitech.detail': 'Cybersecurity major · 2nd year in Montpellier (1st year in Nice)',
        'edu.epitech.date': 'since 2025',
        'edu.bac.title': 'French Baccalauréat, "mention bien"',
        'edu.bac.detail': 'Fénelon high school, Grasse · NSI & AMC (English) majors',
        'home.ctaBandTitle': 'An internship, a project, a question?',
        'home.ctaBandText': 'I’m looking for a cybersecurity or forensics internship, 4 to 5 months, from April 2027. Feel free to reach out.',
        'home.ctaCV': 'View the resume',

        // Projets
        'projects.title': 'Projects · Matéo Busalli',
        'projects.eyebrow': 'Work',
        'projects.h1': 'Projects',
        'projects.lead': 'A selection of academic, personal and competition projects, from building security tools to data analysis and hackathons.',
        'projects.groupSecurity': 'Security & forensics',
        'proj.sast.descLong': 'Full-stack tool built solo during an internship: static and dynamic code analysis, AI as a false-positive judge and a two-tier report. Integrity chain via hashing: the analyzed code is never executed nor modified, only copied.',
        'proj.sentinel.descLong': 'Observability and incident-detection platform: event collection and correlation with Wazuh, metrics via Prometheus and Grafana dashboards.',
        'proj.sentinel.tag': 'Detection',
        'proj.juice.desc': 'OWASP Juice Shop competition: 1st on my campus and 15th overall. Over 50 challenges solved across 9 OWASP categories (injection, broken auth, data exposure, crypto…).',
        'proj.nethunter.title': 'Kali NetHunter multitool',
        'proj.nethunter.desc': 'Turning a OnePlus 6 into a mobile security platform: LineageOS, Magisk root, NetHunter kernel and Kali chroot. Network scanning, Wi-Fi monitor mode and HID attacks, exclusively on my own devices.',
        'proj.nethunter.tag': 'Network',
        'proj.brute.title': 'Reconnaissance tool',
        'proj.brute.desc': 'Python tool for discovering subdomains and usernames from wordlists, with a complete command-line interface.',
        'projects.groupDev': 'Development & data',
        'proj.etodo.ctx': 'Full-stack',
        'proj.etodo.desc': 'Full-stack task-management app: JWT authentication, full CRUD and REST API, all containerized with Docker Compose.',
        'proj.tardis.ctx': 'Data / ML',
        'proj.tardis.desc': 'Train-delay analysis and prediction from historical data: visualization, statistics and regression models (Linear, Random Forest, Gradient Boosting).',
        'proj.parcoursup.title': 'Parcoursup database',
        'proj.parcoursup.ctx': 'SQL / Data',
        'proj.parcoursup.desc': 'Database gathering Parcoursup statistics (~36,000 entries), with a web interface for sorting and filtering by criteria, built for my high school. Data from .xlsx files converted to .csv.',
        'projects.groupHackathons': 'Hackathons & competitions',
        'proj.actinspace.desc': '24-hour hackathon run by CNES and ESA: designing a project around space technologies and pitching it to a jury.',
        'proj.actinspace.tag': 'Innovation',
        'proj.jam.ctx': 'Epitech Nice · 2nd place',
        'proj.jam.desc': 'Game jam awarded 2nd place: building a multiplayer platform fighter in Unity, under time pressure and as a team.',
        'proj.jam.tag': 'Game dev',

        // Investigations
        'inv.title': 'Investigations · Matéo Busalli',
        'inv.eyebrow': 'OSINT · DFIR',
        'inv.h1': 'Investigations',
        'inv.lead': 'Leak and incident analyses, documented end to end: attack vector, technical indicators, hypotheses and remediation plan.',
        'inv.disclaimer': 'All investigations are conducted within the strict framework of French law and ethical OSINT practices. No unauthorized access or exploitation technique is used. This work is carried out for academic research and defensive security purposes.',
        'inv.epitech.title': 'Claimed data leak targeting Epitech · January 2026',
        'inv.statusDone': 'Analysis complete',
        'inv.academic': 'Academic research',
        'inv.epitech.desc': 'Analysis of a leak claimed on Breachforums by the actor "telaviv": identification of the Azure AD B2B / Microsoft Graph API vector, actor profiling and incident-response plan.',
        'inv.metaDate': 'Date',
        'inv.metaPlatform': 'Platform',
        'inv.metaVector': 'Vector',
        'inv.metaVolume': 'Volume',

        // Étude de cas
        'case.title': 'Case: claimed Epitech leak · Jan. 2026',
        'case.h1': 'Claimed data leak targeting Epitech · January 2026',
        'case.lead': 'OSINT analysis of a publicly claimed data leak, reconstructing the likely attack vector and proposing a response plan. No real data is reproduced here.',
        'case.summaryTitle': 'Case summary',
        'case.actor': 'Threat actor',
        'case.exposure': 'Exposure',
        'case.recurrence': 'Recurrence',
        'case.recurrenceVal': '31 similar incidents from the same actor',
        'case.compromised': 'Compromised data',
        'case.compromisedVal': 'Name, surname, phone, email',
        'case.vectorTitle': 'Attack vector',
        'case.flow.target': 'Target',
        'case.flow.method': 'Method',
        'case.flow.methodSub': 'API abuse / token theft',
        'case.flow.extraction': 'Extraction',
        'case.flow.extractionVal': 'Automated JSON export',
        'case.flow.exfil': 'Exfiltration',
        'case.techTitle': 'Technical analysis',
        'case.evidence': 'Anonymized sample',
        'case.ind.scopes': 'Suspected API scopes',
        'case.ind.tools': 'Possible tooling',
        'case.ind.customScript': 'Custom REST script',
        'case.ind.forensic': 'Forensic indicators',
        'case.ind.homogeneous': 'Homogeneous JSON format',
        'case.ind.extPattern': '#EXT# pattern (Azure AD guests)',
        'case.ind.noErrors': 'No parsing errors (automated)',
        'case.ind.sophistication': 'Sophistication level',
        'case.ind.sophisticationVal': 'Medium: clean automated extraction, far from raw scraping.',
        'case.hypTitle': 'Attack hypotheses',
        'case.h1.title': 'Malicious OAuth application',
        'case.h1.desc': 'Non-legitimate application benefiting from admin or user consent, granting excessive directory read permissions.',
        'case.h2.title': 'Compromised Graph API token',
        'case.h2.desc': 'Stolen access token carrying the Directory.Read.All and User.Read.All scopes.',
        'case.h3.title': 'Automated export pipeline',
        'case.h3.desc': 'PowerShell/REST script chaining Graph API calls for mass directory extraction.',
        'case.confHigh': 'High',
        'case.confMedium': 'Medium',
        'case.planTitle': 'Incident-response plan',
        'case.phase1': '0–24 h · Immediate',
        'case.containment': 'Containment',
        'case.c1': 'Block suspicious access in the logs',
        'case.c2': 'Disable vulnerable public endpoints',
        'case.c3': 'Apply strict API rate limiting',
        'case.c4': 'Enable WAF anti-scraping rules',
        'case.notification': 'Notification',
        'case.n1': 'Notify the CNIL within 72 h (GDPR)',
        'case.n2': 'Prepare user communication',
        'case.n3': 'Inform the legal team & DPO',
        'case.investigation': 'Investigation',
        'case.i1': 'Extract web server logs',
        'case.i2': 'Identify the exact attack vector',
        'case.i3': 'Establish a complete timeline',
        'case.i4': 'Verify system integrity',
        'case.phase2': '1–7 days · Short term',
        'case.antiScraping': 'Anti-scraping',
        'case.a1': 'Deploy a CAPTCHA on sensitive pages',
        'case.a2': 'Set up honeypots',
        'case.a3': 'Require authentication for profile access',
        'case.monitoring': 'Monitoring',
        'case.m1': 'Alert on anomalous request patterns',
        'case.m2': 'Advanced bot fingerprinting',
        'case.m3': 'Dark web forum watch',
        'case.m4': 'Enforce MFA on privileged accounts',
        'case.userProtection': 'User protection',
        'case.u1': 'Individual notification of affected people',
        'case.u2': 'Recommend password changes',
        'case.u3': 'Phishing awareness alerts',
        'case.phase3': '1–4 weeks · Medium term',
        'case.audit': 'Security audit',
        'case.au1': 'External pentest',
        'case.au2': 'Full vulnerability scan',
        'case.au3': 'Security architecture review',
        'case.au4': 'GDPR compliance check',
        'case.governance': 'Governance',
        'case.g1': 'Security incident registry',
        'case.g2': 'Updated risk matrix',
        'case.g3': 'Incident-response procedures',
        'case.g4': 'DevSecOps team training',
        'case.transformation': 'Transformation',
        'case.t1': 'Zero Trust architecture',
        'case.t2': 'Principle of least privilege',
        'case.t3': 'End-to-end encryption',
        'case.t4': 'Privacy by Design',
        'case.actorTitle': 'Actor profile',
        'case.actorLeaks': 'Known leaks',
        'case.actorRep': 'Reputation score',
        'case.actorJoined': 'Account created',
        'case.actorJoinedVal': 'Dec. 2025',
        'case.actorQuote': '"Protect your data." Has the CNIL actually done anything to date? NO.',
        'case.actorContext': 'Message accompanied by the CNIL logo, signalling an anti-regulation stance.',

        // CV
        'cv.title': 'Resume · Matéo Busalli',
        'cv.eyebrow': 'Résumé',
        'cv.h1': 'Resume',
        'cv.lead': 'I’m looking for a cybersecurity or forensics internship, 4 to 5 months, from April 2027. Mobility around Montpellier and remote.',
        'cv.download': 'Download resume (PDF)',
        'cv.contactBtn': 'Propose an opportunity',
        'cv.snapshot': 'At a glance',
        'cv.sought': 'Looking for',
        'cv.soughtVal': 'Cybersecurity / forensics internship',
        'cv.duration': 'Duration',
        'cv.durationVal': '4 to 5 months',
        'cv.start': 'Availability',
        'cv.startVal': 'April 2027',
        'cv.location': 'Location',
        'cv.locationVal': 'Montpellier · remote',
        'cv.education': 'Education',
        'cv.educationVal': 'Epitech Bachelor · cybersecurity',
        'cv.englishLabel': 'English',
        'cv.preview': 'Document preview',
        'cv.fallback': 'Document not showing? <a href="./Mateo_Busalli_CV.pdf" target="_blank" rel="noopener">Open the PDF in a new tab</a>.',

        // Contact
        'contact.title': 'Contact · Matéo Busalli',
        'contact.eyebrow': 'Get in touch',
        'contact.h1': 'Contact',
        'contact.lead': 'An internship opportunity, a question, or just want to chat? Write to me directly or through the form below.',
        'contact.locationLabel': 'Location',
        'contact.name': 'Name <span class="req">*</span>',
        'contact.email': 'Email <span class="req">*</span>',
        'contact.company': 'Company / organisation',
        'contact.message': 'Message <span class="req">*</span>',
        'contact.send': 'Send message'
    };

    var STORAGE_KEY = 'lang';
    var originals = [];
    var btns;

    function captureOriginals() {
        var nodes = document.querySelectorAll('[data-i18n]');
        for (var i = 0; i < nodes.length; i++) {
            originals.push({ el: nodes[i], key: nodes[i].getAttribute('data-i18n'), fr: nodes[i].innerHTML });
        }
    }

    function apply(lang) {
        for (var i = 0; i < originals.length; i++) {
            var o = originals[i];
            if (lang === 'en') {
                if (EN[o.key] != null) o.el.innerHTML = EN[o.key];
            } else {
                o.el.innerHTML = o.fr;
            }
        }
        document.documentElement.lang = lang;
        if (btns) {
            btns.forEach(function (b) { b.textContent = (lang === 'en') ? 'FR' : 'EN'; });
        }
        try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
        document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: lang } }));
    }

    function current() {
        try { return localStorage.getItem(STORAGE_KEY) || 'fr'; } catch (e) { return 'fr'; }
    }

    window.I18N = {
        current: current,
        set: apply,
        toggle: function () { apply(current() === 'en' ? 'fr' : 'en'); }
    };

    function init() {
        captureOriginals();
        btns = Array.prototype.slice.call(document.querySelectorAll('.lang-btn'));
        btns.forEach(function (b) {
            b.addEventListener('click', function () { window.I18N.toggle(); });
        });
        apply(current());
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
