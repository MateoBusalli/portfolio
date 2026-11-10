/* Hero : constellation de nœuds façon graphe d'analyse de liens (OSINT).
   Canvas 2D, nuage de points en pseudo-3D, rotation lente, parallaxe
   souris, pings aléatoires étiquetés. Aucune dépendance. */
(function () {
    'use strict';

    var canvas = document.getElementById('net');
    if (!canvas) return;

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) { canvas.remove(); return; }

    var ctx = canvas.getContext('2d');
    // dpr plafonné : traits de 1px, la netteté 2x ne vaut pas le coût GPU
    var dpr = Math.min(1.5, window.devicePixelRatio || 1);
    var W = 0, H = 0;
    var mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    var running = true;

    var isMobile = window.matchMedia('(max-width: 920px)').matches;
    var N = isMobile ? 60 : 110;
    var LINK_DIST = isMobile ? 150 : 170;

    var ACCENT = '216, 80, 60';
    var INK = '233, 227, 214';

    /* Nuage de points dans un volume aplati */
    var nodes = [];
    for (var i = 0; i < N; i++) {
        var a = Math.random() * Math.PI * 2;
        var r = Math.pow(Math.random(), 0.5);
        nodes.push({
            x: Math.cos(a) * r,
            y: (Math.random() * 2 - 1) * 0.75,
            z: Math.sin(a) * r,
            drift: Math.random() * Math.PI * 2,
            speed: 0.2 + Math.random() * 0.6,
            size: 1 + Math.random() * 1.6,
            px: 0, py: 0, pz: 0, scale: 1
        });
    }

    var LABELS = ['trace', 'node', 'hash', 'pivot', 'intel', 'ioc', 'dump', 'meta'];
    var ping = null;

    function newPing() {
        var n = nodes[(Math.random() * nodes.length) | 0];
        ping = {
            node: n,
            born: performance.now(),
            label: LABELS[(Math.random() * LABELS.length) | 0] + '_' +
                   ((Math.random() * 0xffff) | 0).toString(16).padStart(4, '0')
        };
    }

    function resize() {
        var rect = canvas.parentElement.getBoundingClientRect();
        W = rect.width; H = rect.height;
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        canvas.style.width = W + 'px';
        canvas.style.height = H + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    addEventListener('resize', resize);

    document.addEventListener('pointermove', function (e) {
        mouse.tx = e.clientX / innerWidth;
        mouse.ty = e.clientY / innerHeight;
    }, { passive: true });

    document.addEventListener('visibilitychange', function () {
        running = !document.hidden;
        if (running) requestAnimationFrame(frame);
    });

    var rotY = 0;
    var last = performance.now();
    var pingTimer = 0;

    function frame(now) {
        if (!running) return;
        // rendu à ~30 fps : la rotation est lente, la différence est
        // invisible, et ça laisse tout le budget frame au curseur (60 fps)
        if (now - last < 31) { requestAnimationFrame(frame); return; }
        var dt = Math.min(50, now - last) / 1000;
        last = now;

        // pause quand le hero est hors écran
        var heroRect = canvas.parentElement.getBoundingClientRect();
        if (heroRect.bottom < 0) { requestAnimationFrame(frame); return; }

        mouse.x += (mouse.tx - mouse.x) * 0.05;
        mouse.y += (mouse.ty - mouse.y) * 0.05;

        rotY += dt * 0.07;
        var tiltX = (mouse.y - 0.5) * 0.45;
        var panY = rotY + (mouse.x - 0.5) * 0.65;

        var cosY = Math.cos(panY), sinY = Math.sin(panY);
        var cosX = Math.cos(tiltX), sinX = Math.sin(tiltX);

        var cx = W * 0.5, cy = H * 0.48;
        var spread = Math.min(W, H) * (isMobile ? 0.52 : 0.46);
        var fov = 2.4;

        ctx.clearRect(0, 0, W, H);

        // projection
        for (var i = 0; i < N; i++) {
            var n = nodes[i];
            n.drift += dt * n.speed * 0.25;
            var ox = n.x + Math.sin(n.drift) * 0.04;
            var oy = n.y + Math.cos(n.drift * 0.8) * 0.04;
            var oz = n.z;

            var x1 = ox * cosY - oz * sinY;
            var z1 = ox * sinY + oz * cosY;
            var y1 = oy * cosX - z1 * sinX;
            var z2 = oy * sinX + z1 * cosX;

            n.scale = fov / (fov + z2);
            n.px = cx + x1 * spread * n.scale;
            n.py = cy + y1 * spread * n.scale;
            n.pz = z2;
        }

        // liens · groupés en 8 paquets d'opacité : 8 stroke() au lieu de centaines
        ctx.lineWidth = 1;
        var buckets = [[], [], [], [], [], [], [], []];
        for (i = 0; i < N; i++) {
            var a = nodes[i];
            for (var j = i + 1; j < N; j++) {
                var b = nodes[j];
                var dx = a.px - b.px, dy = a.py - b.py;
                if (Math.abs(dx) > LINK_DIST || Math.abs(dy) > LINK_DIST) continue;
                var d = Math.sqrt(dx * dx + dy * dy);
                if (d > LINK_DIST) continue;
                var depth = (a.scale + b.scale) * 0.5;
                var alpha = (1 - d / LINK_DIST) * 0.17 * depth;
                var bi = Math.min(7, (alpha * 32) | 0);
                buckets[bi].push(a.px, a.py, b.px, b.py);
            }
        }
        for (var k = 0; k < 8; k++) {
            var seg = buckets[k];
            if (!seg.length) continue;
            ctx.strokeStyle = 'rgba(' + INK + ',' + ((k + 0.5) / 32).toFixed(3) + ')';
            ctx.beginPath();
            for (var s = 0; s < seg.length; s += 4) {
                ctx.moveTo(seg[s], seg[s + 1]);
                ctx.lineTo(seg[s + 2], seg[s + 3]);
            }
            ctx.stroke();
        }

        // nœuds
        for (i = 0; i < N; i++) {
            var p = nodes[i];
            var s = p.size * p.scale;
            var al = 0.25 + p.scale * 0.45;
            ctx.fillStyle = 'rgba(' + INK + ',' + al.toFixed(3) + ')';
            ctx.fillRect(p.px - s / 2, p.py - s / 2, s, s);
        }

        // ping : nœud marqué + étiquette
        pingTimer -= dt;
        if (pingTimer <= 0) { newPing(); pingTimer = 2.2 + Math.random() * 2.5; }
        if (ping) {
            var age = (now - ping.born) / 1000;
            if (age < 2) {
                var pn = ping.node;
                var ringR = 4 + age * 26;
                var ringA = Math.max(0, 0.6 - age * 0.35);
                ctx.strokeStyle = 'rgba(' + ACCENT + ',' + ringA.toFixed(3) + ')';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(pn.px, pn.py, ringR, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = 'rgba(' + ACCENT + ',0.9)';
                ctx.fillRect(pn.px - 2, pn.py - 2, 4, 4);

                if (age > 0.15) {
                    var la = Math.min(1, (age - 0.15) * 4) * Math.max(0, 1 - (age - 1.4) * 2);
                    ctx.font = '10px "IBM Plex Mono", monospace';
                    ctx.fillStyle = 'rgba(' + ACCENT + ',' + Math.max(0, la * 0.85).toFixed(3) + ')';
                    ctx.fillText('▸ ' + ping.label, pn.px + 10, pn.py - 8);
                    ctx.strokeStyle = 'rgba(' + ACCENT + ',' + Math.max(0, la * 0.4).toFixed(3) + ')';
                    ctx.beginPath();
                    ctx.moveTo(pn.px + 6, pn.py - 6);
                    ctx.lineTo(pn.px + 70, pn.py - 6);
                    ctx.stroke();
                }
            }
        }

        // halo autour du curseur : liens groupés en 3 paquets d'opacité
        if (mouse.tx !== 0.5 || mouse.ty !== 0.5) {
            var mpx = mouse.x * W, mpy = mouse.y * H;
            var halo = [[], [], []];
            for (i = 0; i < N; i++) {
                var q = nodes[i];
                var qdx = q.px - mpx, qdy = q.py - mpy;
                var qd = Math.sqrt(qdx * qdx + qdy * qdy);
                if (qd < 130) {
                    var hbi = Math.min(2, ((1 - qd / 130) * 3) | 0);
                    halo[hbi].push(q.px, q.py);
                }
            }
            ctx.lineWidth = 1;
            for (var h = 0; h < 3; h++) {
                var hs = halo[h];
                if (!hs.length) continue;
                ctx.strokeStyle = 'rgba(' + ACCENT + ',' + (((h + 0.5) / 3) * 0.3).toFixed(3) + ')';
                ctx.beginPath();
                for (var hp = 0; hp < hs.length; hp += 2) {
                    ctx.moveTo(mpx, mpy);
                    ctx.lineTo(hs[hp], hs[hp + 1]);
                }
                ctx.stroke();
            }
        }

        requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
})();
