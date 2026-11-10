/* Terminal interactif · ouvert via le bouton [>_] ou la touche T.
   Commandes bilingues FR/EN, historique, réponses cachées. */
(function () {
    'use strict';

    var ROOT = document.body.dataset.root || './';

    function lang() {
        try { return localStorage.getItem('lang') || 'fr'; } catch (e) { return 'fr'; }
    }

    function L(fr, en) { return lang() === 'en' ? en : fr; }

    /* ── Construction du DOM ───────────────────────────────── */
    var backdrop = document.createElement('div');
    backdrop.className = 'term-backdrop';

    var term = document.createElement('div');
    term.className = 'term';
    term.setAttribute('role', 'dialog');
    term.setAttribute('aria-label', 'Terminal');
    term.innerHTML =
        '<div class="term-bar">' +
            '<span>mb-term · visiteur@intelith</span>' +
            '<button class="term-close" aria-label="Fermer">[ESC]</button>' +
        '</div>' +
        '<div class="term-body"></div>' +
        '<div class="term-input-line">' +
            '<span class="t-prompt">visiteur@intelith:~$</span>' +
            '<input class="term-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Commande">' +
        '</div>';

    document.body.appendChild(backdrop);
    document.body.appendChild(term);

    var body = term.querySelector('.term-body');
    var input = term.querySelector('.term-input');
    var history = [];
    var histIdx = -1;
    var isOpen = false;

    function print(html, cls) {
        var div = document.createElement('div');
        if (cls) div.className = cls;
        div.innerHTML = html;
        body.appendChild(div);
        body.scrollTop = body.scrollHeight;
    }

    function esc(s) {
        return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function open() {
        if (isOpen) return;
        isOpen = true;
        backdrop.classList.add('open');
        term.classList.add('open');
        if (!body.childElementCount) {
            print(L(
                'mb-term v1.0 · tapez <span class="t-prompt">help</span> pour la liste des commandes.',
                'mb-term v1.0 · type <span class="t-prompt">help</span> for the list of commands.'
            ), 't-dim');
        }
        setTimeout(function () { input.focus(); }, 120);
    }

    function close() {
        isOpen = false;
        backdrop.classList.remove('open');
        term.classList.remove('open');
        input.blur();
    }

    /* ── Commandes ─────────────────────────────────────────── */
    function go(page) {
        print(L('ouverture de ', 'opening ') + page + ' …', 't-dim');
        setTimeout(function () { location.href = ROOT + page; }, 450);
    }

    var COMMANDS = {
        help: function () {
            print(L(
                'commandes disponibles :\n' +
                '  <span class="t-prompt">whoami</span>          qui est le sujet\n' +
                '  <span class="t-prompt">projets</span>         liste des projets\n' +
                '  <span class="t-prompt">investigations</span>  dossiers OSINT / DFIR\n' +
                '  <span class="t-prompt">stage</span>           ce que je recherche\n' +
                '  <span class="t-prompt">cv</span>              ouvrir le CV\n' +
                '  <span class="t-prompt">contact</span>         me joindre\n' +
                '  <span class="t-prompt">github</span> / <span class="t-prompt">linkedin</span>\n' +
                '  <span class="t-prompt">lang</span>            basculer FR/EN\n' +
                '  <span class="t-prompt">clear</span> · <span class="t-prompt">exit</span>',
                'available commands:\n' +
                '  <span class="t-prompt">whoami</span>          who the subject is\n' +
                '  <span class="t-prompt">projects</span>        list of projects\n' +
                '  <span class="t-prompt">investigations</span>  OSINT / DFIR case files\n' +
                '  <span class="t-prompt">internship</span>      what I am looking for\n' +
                '  <span class="t-prompt">cv</span>              open the resume\n' +
                '  <span class="t-prompt">contact</span>         reach me\n' +
                '  <span class="t-prompt">github</span> / <span class="t-prompt">linkedin</span>\n' +
                '  <span class="t-prompt">lang</span>            toggle FR/EN\n' +
                '  <span class="t-prompt">clear</span> · <span class="t-prompt">exit</span>'
            ).replace(/\n/g, '<br>'));
        },
        whoami: function () {
            print(L(
                'BUSALLI, Matéo · étudiant Epitech (cybersécurité), Montpellier.<br>' +
                'Spécialités : DFIR, OSINT, SecOps. Statut : <span class="t-ok">actif</span>.<br>' +
                'Particularité : documente tout, hash tout, n\'exécute jamais le code analysé.',
                'BUSALLI, Matéo · Epitech student (cybersecurity), Montpellier, France.<br>' +
                'Focus: DFIR, OSINT, SecOps. Status: <span class="t-ok">active</span>.<br>' +
                'Trait: documents everything, hashes everything, never executes analyzed code.'
            ));
        },
        stage: function () {
            print(L(
                'recherche : stage cybersécurité / forensic, 4 à 5 mois, à partir d\'avril 2027.<br>' +
                'zone : Montpellier &amp; à distance. → <span class="t-prompt">contact</span>',
                'looking for: cybersecurity / forensics internship, 4 to 5 months, from April 2027.<br>' +
                'area: Montpellier &amp; remote. → <span class="t-prompt">contact</span>'
            ));
        },
        projets: function () { go('projects.html'); },
        investigations: function () { go('investigations.html'); },
        cv: function () { go('cv.html'); },
        contact: function () { go('contact.html'); },
        accueil: function () { go('index.html'); },
        github: function () {
            print('→ <a href="https://github.com/MateoBusalli" target="_blank" rel="noopener">github.com/MateoBusalli</a>');
        },
        linkedin: function () {
            print('→ <a href="https://www.linkedin.com/in/mateo-busalli" target="_blank" rel="noopener">linkedin.com/in/mateo-busalli</a>');
        },
        email: function () {
            print('→ <a href="mailto:mateo.busalli@epitech.eu">mateo.busalli@epitech.eu</a>');
        },
        lang: function () {
            if (window.I18N) {
                window.I18N.toggle();
                print(L('langue : français', 'language: English'), 't-ok');
            }
        },
        clear: function () { body.innerHTML = ''; },
        exit: function () { close(); },
        date: function () { print(new Date().toString(), 't-dim'); },
        pwd: function () { print('/home/visiteur/dossier-mb', 't-dim'); },
        ls: function () {
            print('<span class="t-prompt">projets/</span>  <span class="t-prompt">investigations/</span>  cv.pdf  contact.txt  <span class="t-dim">.secrets  [accès refusé]</span>');
        },
        sudo: function () {
            print(L(
                'visiteur n\'apparaît pas dans le fichier sudoers. Cet incident sera signalé.<br><span class="t-dim">(littéralement : je fais du DFIR.)</span>',
                'visiteur is not in the sudoers file. This incident will be reported.<br><span class="t-dim">(literally: I do DFIR.)</span>'
            ), 't-err');
        },
        nmap: function () {
            print(L(
                'scan non autorisé détecté… je plaisante. Tout est documenté ici, pas besoin de scanner.',
                'unauthorized scan detected… kidding. Everything is documented here, no need to scan.'
            ), 't-dim');
        },
        hack: function () {
            print(L(
                '<span class="t-err">[REFUSÉ]</span> uniquement dans un cadre légal : CTF, labs, mes propres machines.',
                '<span class="t-err">[DENIED]</span> legal scope only: CTFs, labs, my own devices.'
            ));
        },
        bruno: function () {
            print(L(
                'bruno simon ? grosse inspiration. mais ici, pas de voiture : on mène l\'enquête. 🔍',
                'bruno simon? big inspiration. no car here though: you run the investigation. 🔍'
            ), 't-dim');
        }
    };

    // alias
    COMMANDS.projects = COMMANDS.projets;
    COMMANDS.internship = COMMANDS.stage;
    COMMANDS.resume = COMMANDS.cv;
    COMMANDS.home = COMMANDS.accueil;
    COMMANDS.mail = COMMANDS.email;
    COMMANDS.man = COMMANDS.help;
    COMMANDS['?'] = COMMANDS.help;

    function run(raw) {
        var cmd = raw.trim();
        if (!cmd) return;
        print('<span class="t-prompt">visiteur@intelith:~$</span> ' + esc(cmd), 't-in');
        history.push(cmd);
        histIdx = history.length;

        var name = cmd.split(/\s+/)[0].toLowerCase();

        if (name === 'rm') {
            print(L('non. le dossier est en lecture seule, intégrité oblige.',
                    'no. the case file is read-only, integrity first.'), 't-err');
            return;
        }
        if (COMMANDS[name]) { COMMANDS[name](); return; }
        print(L('commande inconnue : ', 'command not found: ') + esc(name) +
              ' → <span class="t-prompt">help</span>', 't-err');
    }

    /* ── Événements ────────────────────────────────────────── */
    input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
            run(input.value);
            input.value = '';
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (histIdx > 0) { histIdx--; input.value = history[histIdx] || ''; }
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (histIdx < history.length - 1) { histIdx++; input.value = history[histIdx] || ''; }
            else { histIdx = history.length; input.value = ''; }
        }
    });

    term.querySelector('.term-close').addEventListener('click', close);
    backdrop.addEventListener('click', close);

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && isOpen) { close(); return; }
        if (isOpen) return;
        var tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;
        if ((e.key === 't' || e.key === 'T') && !e.metaKey && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            open();
        }
    });

    document.querySelectorAll('.term-btn').forEach(function (btn) {
        btn.addEventListener('click', function () { isOpen ? close() : open(); });
    });
})();
