/* Interactions globales : boot, curseur réticule, horloge, scramble,
   révélations au scroll, transitions de page, menu mobile. */
(function () {
    'use strict';

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var finePointer = window.matchMedia('(pointer: fine)').matches;

    /* ── Séquence de boot (index uniquement, 1× par session) ── */
    var boot = document.getElementById('boot');
    if (boot) {
        var seen = false;
        try { seen = sessionStorage.getItem('booted') === '1'; } catch (e) {}
        if (seen || reduceMotion || /[?&]noboot/.test(location.search)) {
            boot.remove();
        } else {
            var lang = 'fr';
            try { lang = localStorage.getItem('lang') || 'fr'; } catch (e) {}
            var lines = [
                { t: 'mb-os v2.7 · console d’investigation', c: 'acc' },
                { t: 'chargement du dossier MB-2027 .......... <span class="ok">OK</span>' },
                { t: 'vérification d’intégrité (sha-256) ..... <span class="ok">OK</span>' },
                { t: 'indexation des pièces ................. <span class="ok">4 trouvées</span>' },
                { t: lang === 'en' ? 'access granted. welcome, investigator.' : 'accès accordé. bienvenue, enquêteur.', c: 'acc' }
            ];
            if (lang === 'en') {
                lines[0].t = 'mb-os v2.7 · investigation console';
                lines[1].t = 'loading case file MB-2027 ............. <span class="ok">OK</span>';
                lines[2].t = 'integrity check (sha-256) ............. <span class="ok">OK</span>';
                lines[3].t = 'indexing exhibits ..................... <span class="ok">4 found</span>';
            }
            var log = boot.querySelector('.boot-log');
            var i = 0;
            var closeBoot = function () {
                boot.classList.add('done');
                try { sessionStorage.setItem('booted', '1'); } catch (e) {}
                setTimeout(function () { boot.remove(); }, 700);
            };
            var next = function () {
                if (i >= lines.length) { setTimeout(closeBoot, 350); return; }
                var div = document.createElement('div');
                if (lines[i].c) div.className = lines[i].c;
                div.innerHTML = lines[i].t;
                log.appendChild(div);
                i++;
                setTimeout(next, 170 + Math.random() * 130);
            };
            setTimeout(next, 120);
            boot.addEventListener('click', closeBoot);
            document.addEventListener('keydown', function esc(e) {
                closeBoot();
                document.removeEventListener('keydown', esc);
            });
        }
    }

    /* ── Curseur réticule ──────────────────────────────────── */
    if (finePointer && !reduceMotion) {
        document.body.classList.add('has-cursor');
        var dot = document.createElement('div'); dot.className = 'cursor-dot';
        var ring = document.createElement('div'); ring.className = 'cursor-ring';
        document.body.appendChild(ring);
        document.body.appendChild(dot);

        var mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
        var lastX = -1, lastY = -1;

        // pointermove ne fait que mémoriser ; tout s'applique dans une
        // seule boucle rAF, en transform (compositor), jamais en left/top.
        document.addEventListener('pointermove', function (e) {
            mx = e.clientX; my = e.clientY;
        }, { passive: true });

        (function loopCursor() {
            rx += (mx - rx) * 0.3;
            ry += (my - ry) * 0.3;
            if (mx !== lastX || my !== lastY) {
                dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0) translate(-50%,-50%)';
                lastX = mx; lastY = my;
            }
            ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0) translate(-50%,-50%)';
            requestAnimationFrame(loopCursor);
        })();

        var hoverSel = 'a, button, input, textarea, label, [data-hover]';
        document.addEventListener('pointerover', function (e) {
            if (e.target.closest(hoverSel)) ring.classList.add('is-hover');
        });
        document.addEventListener('pointerout', function (e) {
            if (e.target.closest(hoverSel)) ring.classList.remove('is-hover');
        });
        document.addEventListener('pointerdown', function () { ring.classList.add('is-down'); });
        document.addEventListener('pointerup', function () { ring.classList.remove('is-down'); });
    }

    /* ── Horloge locale ────────────────────────────────────── */
    var clocks = document.querySelectorAll('.js-clock');
    if (clocks.length) {
        var tick = function () {
            var d = new Date();
            var pad = function (n) { return String(n).padStart(2, '0'); };
            var s = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
            clocks.forEach(function (el) { el.textContent = s; });
        };
        tick();
        setInterval(tick, 1000);
    }

    /* ── Menu mobile ───────────────────────────────────────── */
    var burger = document.getElementById('burger');
    var nav = document.getElementById('site-nav');
    if (burger && nav) {
        burger.addEventListener('click', function () {
            var open = nav.classList.toggle('open');
            burger.classList.toggle('open', open);
            burger.setAttribute('aria-expanded', String(open));
            document.body.style.overflow = open ? 'hidden' : '';
        });
        nav.querySelectorAll('a').forEach(function (a) {
            a.addEventListener('click', function () {
                nav.classList.remove('open');
                burger.classList.remove('open');
                burger.setAttribute('aria-expanded', 'false');
                document.body.style.overflow = '';
            });
        });
    }

    /* ── Scramble / déchiffrement de texte ─────────────────── */
    var GLYPHS = '▓▒░<>/\\|#@$%&01';
    function scramble(el) {
        if (reduceMotion) return;
        if (el.dataset.scrambling) return;
        el.dataset.scrambling = '1';
        var original = el.textContent;
        var len = original.length;
        var frame = 0;
        var totalFrames = Math.min(34, 10 + len);
        (function step() {
            frame++;
            var progress = frame / totalFrames;
            var out = '';
            for (var i = 0; i < len; i++) {
                var c = original[i];
                if (c === ' ' || c === ' ') { out += c; continue; }
                out += (i / len < progress) ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0];
            }
            el.textContent = out;
            if (frame < totalFrames) requestAnimationFrame(step);
            else { el.textContent = original; delete el.dataset.scrambling; }
        })();
    }

    /* ── Révélations au scroll ─────────────────────────────── */
    var revealables = document.querySelectorAll('.reveal, .reveal-clip, .redact, [data-scramble]');

    // indices de cascade
    document.querySelectorAll('.stagger').forEach(function (parent) {
        Array.prototype.forEach.call(parent.children, function (child, idx) {
            child.style.setProperty('--i', idx);
        });
    });

    if (revealables.length) {
        if (!('IntersectionObserver' in window) || reduceMotion) {
            revealables.forEach(function (el) { el.classList.add('in'); });
        } else {
            var io = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add('in');
                    if (entry.target.hasAttribute('data-scramble')) scramble(entry.target);
                    io.unobserve(entry.target);
                });
            }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
            revealables.forEach(function (el) { io.observe(el); });
        }
    }

    // re-scramble sur changement de langue (texte visible uniquement)
    document.addEventListener('langchange', function () {
        if (reduceMotion) return;
        document.querySelectorAll('[data-scramble].in').forEach(function (el) {
            var r = el.getBoundingClientRect();
            if (r.bottom > 0 && r.top < innerHeight) scramble(el);
        });
    });

    /* ── Rail de timeline qui se dessine au scroll ─────────── */
    var timelines = document.querySelectorAll('.timeline');
    if (timelines.length && !reduceMotion) {
        var updateRails = function () {
            timelines.forEach(function (tl) {
                var rail = tl.querySelector('.rail');
                if (!rail) return;
                var r = tl.getBoundingClientRect();
                var vh = innerHeight;
                var p = (vh * 0.8 - r.top) / r.height;
                tl.style.setProperty('--p', Math.max(0, Math.min(1, p)).toFixed(3));
            });
        };
        var railQueued = false;
        var queueRails = function () {
            if (railQueued) return;
            railQueued = true;
            requestAnimationFrame(function () {
                railQueued = false;
                updateRails();
            });
        };
        updateRails();
        addEventListener('scroll', queueRails, { passive: true });
        addEventListener('resize', queueRails);
    }

    /* ── Boutons magnétiques ───────────────────────────────── */
    if (finePointer && !reduceMotion) {
        document.querySelectorAll('.btn, .lang-btn, .term-btn').forEach(function (btn) {
            btn.addEventListener('pointermove', function (e) {
                var r = btn.getBoundingClientRect();
                var dx = e.clientX - (r.left + r.width / 2);
                var dy = e.clientY - (r.top + r.height / 2);
                btn.style.transform = 'translate(' + dx * 0.18 + 'px,' + dy * 0.25 + 'px)';
            });
            btn.addEventListener('pointerleave', function () {
                btn.style.transition = 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)';
                btn.style.transform = '';
                setTimeout(function () { btn.style.transition = ''; }, 450);
            });
        });
    }

    /* ── Transitions de page ───────────────────────────────── */
    var wipe = document.createElement('div');
    wipe.className = 'wipe';
    wipe.innerHTML = '<span></span><span></span><span></span>';
    document.body.appendChild(wipe);

    // sortie à l'arrivée (si on vient d'une transition)
    var cameFromWipe = false;
    try { cameFromWipe = sessionStorage.getItem('wiping') === '1'; } catch (e) {}
    if (cameFromWipe && !reduceMotion) {
        wipe.classList.add('out');
        try { sessionStorage.removeItem('wiping'); } catch (e) {}
        setTimeout(function () { wipe.classList.remove('out'); }, 700);
    }

    if (!reduceMotion) {
        document.addEventListener('click', function (e) {
            var a = e.target.closest('a[href]');
            if (!a) return;
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            if (a.target === '_blank' || a.hasAttribute('download')) return;
            var href = a.getAttribute('href');
            if (!href || href.indexOf('#') === 0 || href.indexOf('mailto:') === 0) return;
            if (/^https?:\/\//.test(href) && a.host !== location.host) return;
            e.preventDefault();
            try { sessionStorage.setItem('wiping', '1'); } catch (err) {}
            wipe.classList.add('in');
            setTimeout(function () { location.href = a.href; }, 430);
        });

        // retour arrière (bfcache) : nettoyer le voile
        addEventListener('pageshow', function (e) {
            if (e.persisted) wipe.classList.remove('in');
        });
    }
})();
