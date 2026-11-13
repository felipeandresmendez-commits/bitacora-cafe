/* Patrones de vertido vistos desde arriba (el V60 desde el aire).
   · La geometría es pura (sin DOM) para poder probarla.
   · La animación se calcula con el tiempo del cronómetro (no corre sola): cada cuadro dibuja el patrón
     del paso actual hasta la fracción (t − inicio) / duración, así queda sincronizada, se congela en pausa
     y reaparece exacta al volver de segundo plano.
   · Con "Reducir movimiento" se dibuja el patrón completo, quieto, con una flecha que marca la dirección. */
(function () {
  const C = window.Cafe;
  const CX = 50, CY = 50, TAU = Math.PI * 2;
  const r2 = (n) => Math.round(n * 100) / 100;

  /* ---------- Geometría: puntos [x, y] en un lienzo de 100 × 100, centro en (50, 50) ---------- */
  const spiral = (turns, r0, r1, n) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = -Math.PI / 2 + u * turns * TAU, r = r0 + (r1 - r0) * u;
      pts.push([CX + r * Math.cos(a), CY + r * Math.sin(a)]);
    }
    return pts;
  };
  const arc = (r, a0, a1, n) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = (a0 + (a1 - a0) * (i / n)) * Math.PI / 180;
      pts.push([CX + r * Math.cos(a), CY + r * Math.sin(a)]);
    }
    return pts;
  };
  const GEO = {
    /* bloom: espiral lenta de 3 vueltas hasta mojar todo el café */
    bloom: () => spiral(3, 2, 31, 90),
    /* espiral: del centro hacia afuera y de vuelta hacia adentro, sin llegar a las paredes */
    espiral: () => {
      const pts = [], n = 120;
      for (let i = 0; i <= n; i++) {
        const u = i / n, r = u < 0.65 ? 3 + 25 * (u / 0.65) : 28 - 20 * ((u - 0.65) / 0.35);
        const a = -Math.PI / 2 + u * 3.4 * TAU;
        pts.push([CX + r * Math.cos(a), CY + r * Math.sin(a)]);
      }
      return pts;
    },
    /* pulso: chorro fino del centro al borde por un lado y de vuelta al centro por el otro (forma de pétalo) */
    pulso: () => {
      const a = -Math.PI / 9, ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux, n = 36, pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, rho = 30 * t, off = Math.sin(Math.PI * t) * 9;
        pts.push([CX + ux * rho + vx * off, CY + uy * rho + vy * off]);
      }
      for (let i = 1; i <= n; i++) {
        const t = i / n, rho = 30 * (1 - t), off = -Math.sin(Math.PI * t) * 9;
        pts.push([CX + ux * rho + vx * off, CY + uy * rho + vy * off]);
      }
      return pts;
    },
    /* remover: espiral corta en el centro */
    remover: () => spiral(2.5, 2, 9, 50),
    /* giro: arco de 270° alrededor del filtro (la flecha circular del giro del V60) */
    giro: () => arc(37, -70, 200, 60),
    /* centro: sin trazado; se dibuja un punto con ondas */
    centro: null
  };

  const cache = {};
  function geo(pat) {
    if (!GEO[pat]) return null;
    if (!cache[pat]) {
      const pts = GEO[pat]().map((q) => [r2(q[0]), r2(q[1])]);
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      cache[pat] = { pts, cum, len: cum[cum.length - 1] };
    }
    return cache[pat];
  }
  const dOf = (pts) => pts.map((q, i) => (i ? 'L' : 'M') + q[0] + ' ' + q[1]).join('');

  /* Posición sobre el trazado a la fracción f (0 a 1) de su longitud */
  function at(pat, f) {
    const g = geo(pat);
    if (!g) return [CX, CY];
    const target = Math.max(0, Math.min(1, f)) * g.len;
    let i = 1;
    while (i < g.cum.length - 1 && g.cum[i] < target) i++;
    const seg = g.cum[i] - g.cum[i - 1] || 1, k = (target - g.cum[i - 1]) / seg;
    return [g.pts[i - 1][0] + (g.pts[i][0] - g.pts[i - 1][0]) * k, g.pts[i - 1][1] + (g.pts[i][1] - g.pts[i - 1][1]) * k];
  }

  /* Punta de flecha al final del trazado, orientada según su dirección */
  function arrow(pat) {
    const g = geo(pat);
    if (!g) return '';
    const e = g.pts[g.pts.length - 1], b = g.pts[Math.max(0, g.pts.length - 4)];
    const L = Math.hypot(e[0] - b[0], e[1] - b[1]) || 1, dx = (e[0] - b[0]) / L, dy = (e[1] - b[1]) / L, nx = -dy, ny = dx, s = 7;
    const f = (x, y) => r2(x) + ',' + r2(y);
    return [f(e[0] + dx * s * 0.55, e[1] + dy * s * 0.55), f(e[0] - dx * s * 0.45 + nx * s * 0.5, e[1] - dy * s * 0.45 + ny * s * 0.5), f(e[0] - dx * s * 0.45 - nx * s * 0.5, e[1] - dy * s * 0.45 - ny * s * 0.5)].join(' ');
  }

  const RIM = '<circle class="pv-rim" cx="50" cy="50" r="46"/><circle class="pv-bed" cx="50" cy="50" r="35"/>';
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  C.patron = {
    aplica: (metodo) => C.PATRON_METODOS.includes(metodo),
    info: (pat) => C.PATRONES[pat] || null,
    /* ¿El usuario pidió reducir el movimiento? (se consulta en vivo: puede cambiarlo en pleno uso) */
    reduce: () => !!(mq && mq.matches),
    /* Datos geométricos (para pruebas y para dibujar) */
    puntos: (pat) => (geo(pat) ? geo(pat).pts : null),
    d: (pat) => (geo(pat) ? dOf(geo(pat).pts) : ''),
    largo: (pat) => (geo(pat) ? geo(pat).len : 0),
    en: at,
    flecha: arrow,

    /* Ícono estático (listas de pasos): patrón completo con su flecha */
    icon(pat) {
      if (!C.PATRONES[pat]) return '';
      const body = pat === 'centro'
        ? '<circle class="pv-ring" cx="50" cy="50" r="24"/><circle class="pv-dot" cx="50" cy="50" r="8"/>'
        : '<path class="pv-path" d="' + dOf(geo(pat).pts) + '"/><polygon class="pv-arrow" points="' + arrow(pat) + '"/>';
      return '<svg class="pat-i" viewBox="0 0 100 100" aria-hidden="true">' + RIM + body + '</svg>';
    },

    /* Visor animado: se monta una vez y se actualiza con show() */
    mount(el) {
      el.innerHTML = '<svg class="pv" viewBox="0 0 100 100" aria-hidden="true">' + RIM +
        '<g class="pv-g"><path class="pv-path" pathLength="1"/><polygon class="pv-arrow"/></g>' +
        '<circle class="pv-ripple" cx="50" cy="50" r="24"/><circle class="pv-head" cx="0" cy="0" r="3.4"/></svg>';
      el.dataset.drawn = '';
    },

    /* Dibuja el patrón `pat` en la fracción f del paso (0 a 1). f < 0 = vista previa (patrón completo, tenue).
       tt = segundos desde que empezó el paso (mueve las ondas del chorro al centro). */
    show(el, pat, f, tt, reduce) {
      const svg = el.firstChild;
      if (!svg) return;
      const q = (c) => svg.querySelector(c);
      const path = q('.pv-path'), arr = q('.pv-arrow'), head = q('.pv-head'), rip = q('.pv-ripple'), g = q('.pv-g');
      const info = C.PATRONES[pat];
      const key = info ? pat : '';
      if (el.dataset.drawn !== key) {
        el.dataset.drawn = key;
        const gg = info ? geo(pat) : null;
        if (gg) { path.setAttribute('d', dOf(gg.pts)); arr.setAttribute('points', arrow(pat)); } else { path.removeAttribute('d'); arr.setAttribute('points', ''); }
      }
      const preview = f < 0, done = f >= 1, still = reduce || preview;
      el.classList.toggle('is-static', !!reduce);
      el.classList.toggle('is-preview', !!(preview && info));
      el.classList.toggle('is-done', !!(done && !still));
      const hide = (x) => { x.style.opacity = '0'; };
      const showEl = (x) => { x.style.opacity = ''; };
      if (!info) { hide(path); hide(arr); hide(head); hide(rip); return; }
      if (pat === 'centro') {
        hide(path); hide(arr); g.style.transform = '';
        showEl(head); head.style.transform = 'translate(50px,50px)';
        if (still || done) { rip.style.opacity = still ? '0.5' : '0'; rip.style.transform = 'scale(0.62)'; } else {
          const ph = (tt % 1.6) / 1.6;
          rip.style.opacity = String(r2(1 - ph)); rip.style.transform = 'scale(' + r2((6 + 18 * ph) / 24) + ')';
        }
        return;
      }
      hide(rip);
      showEl(path);
      if (pat === 'giro') {
        path.style.strokeDashoffset = '0'; showEl(arr); hide(head);
        g.style.transform = 'rotate(' + (still ? 0 : r2(Math.max(0, Math.min(1, f)) * 360)) + 'deg)';
        return;
      }
      g.style.transform = '';
      path.style.strokeDasharray = '1';
      path.style.strokeDashoffset = String(still ? 0 : r2(1 - Math.max(0, Math.min(1, f))));
      if (reduce || preview) { showEl(arr); hide(head); } else { hide(arr); if (done) hide(head); else { showEl(head); const p = at(pat, f); head.style.transform = 'translate(' + r2(p[0]) + 'px,' + r2(p[1]) + 'px)'; } }
    }
  };
})();
