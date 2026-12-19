/* Utilidades de interfaz: hojas modales, avisos, confirmaciones, íconos, gráfico y acento de color. */
(function () {
  const C = window.Cafe;
  const { esc } = C;

  C.$ = (sel, root) => (root || document).querySelector(sel);
  C.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  C.isDark = () => {
    const t = document.documentElement.getAttribute('data-theme');
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  };

  C.applyTheme = (theme) => {
    const r = document.documentElement;
    if (theme === 'light' || theme === 'dark') r.setAttribute('data-theme', theme);
    else r.removeAttribute('data-theme');
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', C.isDark() ? '#000000' : '#F5F4F1');
  };

  C.beanColor = (bean) => {
    const i = bean && Number.isInteger(bean.color) ? bean.color : -1;
    const list = C.isDark() ? C.ACCENTS_DARK : C.ACCENTS;
    return i >= 0 && list[i] ? list[i] : (C.isDark() ? '#8E8A84' : '#A39E96');
  };
  /* El acento de la app es siempre cobre (solo estados activos y acción principal). El color de cada café
     queda como un punto junto a su foto: se expone como --bean para quien lo necesite. */
  C.applyAccent = (bean) => {
    document.documentElement.style.setProperty('--bean', C.beanColor(bean));
  };

  /* ---------- Íconos ---------- */
  const P = {
    brew: '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V8z"/><path d="M16 9h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8.5 3.5c-.8 1 .8 1.6 0 2.8M12 3.5c-.8 1 .8 1.6 0 2.8"/>',
    book: '<path d="M5 4.5h10.5A2.5 2.5 0 0 1 18 7v13H7.5A2.5 2.5 0 0 1 5 17.5v-13z"/><path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H18"/>',
    log: '<rect x="5" y="4" width="14" height="16" rx="2.5"/><path d="M9 9h6M9 13h6M9 17h3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    play: '<path d="M8 5l11 7-11 7z"/>',
    sound: '<path d="M4 10v4h4l5 4V6l-5 4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6"/>',
    mute: '<path d="M4 10v4h4l5 4V6l-5 4H4z"/><path d="M16 9l5 6M21 9l-5 6"/>',
    chev: '<path d="M9.5 6l6 6-6 6"/>',
    dots: '<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    eyeOff: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" opacity=".45"/><circle cx="12" cy="12" r="2.8" opacity=".45"/><path d="M4.5 4.5l15 15"/>',
    down: '<path d="M6 9.5l6 6 6-6"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    grinder: '<path d="M7 9h10l-1.2 9.2a2 2 0 0 1-2 1.8h-3.6a2 2 0 0 1-2-1.8z"/><path d="M8.5 9V7.5a3.5 3.5 0 0 1 7 0V9"/><path d="M12 4V2.5M12 2.5h4.5"/>',
    bean: '<ellipse cx="12" cy="12" rx="6" ry="8.5" transform="rotate(35 12 12)"/><path d="M8.6 17.2c2.6-2.4 1.2-5.9 3.4-8 1-1 2.2-1.4 3.4-1.6"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2l-1.6 4-4 1.6 1.6-4z"/>',
    alert: '<path d="M12 4l9 15.5H3z"/><path d="M12 10v4M12 16.8v.2"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>',
    camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.2-2h6.6l1.2 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.4"/>',
    star: '<path d="M12 3.8l2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z"/>',
    starFill: '<path fill="currentColor" d="M12 3.8l2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8v.2"/>',
    drop: '<path d="M12 3.5c3.2 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.3-6 5.5-10z"/>',
    upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>',
    download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2M7 7l.8 11.2a2 2 0 0 0 2 1.8h4.4a2 2 0 0 0 2-1.8L17 7"/>'
  };
  /* Íconos dibujados, un solo trazo (1,75) y puntas redondas; nunca glifos Unicode */
  C.icon = (n) => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || '') + '</svg>';

  /* Bloque plegable "Detalles": lo explicativo queda a un toque, sin perder información */
  C.detalles = (titulo, html) =>
    '<details class="more"><summary><span>' + esc(titulo) + '</span>' + C.icon('down') + '</summary><div class="more-body">' + html + '</div></details>';

  /* ---------- Avisos ---------- */
  let toastT;
  C.toast = (msg) => {
    const el = C.$('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('in');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('in'), 2600);
  };

  /* ---------- Hojas modales ---------- */
  const stack = [];
  C.sheet = {
    open(opt) {
      const root = C.$('#sheet-root');
      const bd = document.createElement('div');
      bd.className = 'backdrop';
      const el = document.createElement('div');
      el.className = 'sheet' + (opt.full ? ' full' : '');
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', opt.title || 'Diálogo');
      el.innerHTML =
        (opt.full ? '' : '<div class="grabber" aria-hidden="true"></div>') +
        '<div class="sheet-head">' +
        (opt.full ? '<button class="icon-btn" data-sheet-close aria-label="Volver">' + C.icon('back') + '</button>' : '') +
        '<h2>' + esc(opt.title || '') + '</h2>' +
        (opt.headExtra || '') +
        (opt.full ? '' : '<button class="icon-btn" data-sheet-close aria-label="Cerrar">' + C.icon('close') + '</button>') +
        '</div>' +
        '<div class="sheet-body">' + (opt.body || '') + '</div>' +
        (opt.foot ? '<div class="sheet-foot">' + opt.foot + '</div>' : '');
      root.appendChild(bd);
      root.appendChild(el);
      const last = document.activeElement;
      const api = {
        el,
        close(result) {
          if (api.closed) return;
          api.closed = true;
          const i = stack.indexOf(api);
          if (i >= 0) stack.splice(i, 1);
          bd.classList.remove('in');
          el.classList.remove('in');
          setTimeout(() => { bd.remove(); el.remove(); }, 260);
          if (stack.length === 0) document.body.style.overflow = '';
          if (opt.onClose) opt.onClose(result);
          if (last && last.focus && document.body.contains(last)) { try { last.focus({ preventScroll: true }); } catch (e) {} }
        },
        body: () => C.$('.sheet-body', el),
        setBody(html) { C.$('.sheet-body', el).innerHTML = html; }
      };
      stack.push(api);
      document.body.style.overflow = 'hidden';
      bd.addEventListener('click', () => api.close());
      el.addEventListener('click', (e) => { if (e.target.closest('[data-sheet-close]')) api.close(); });
      requestAnimationFrame(() => {
        bd.classList.add('in');
        el.classList.add('in');
        const f = C.$('[data-autofocus]', el);
        if (f) f.focus({ preventScroll: true });
      });
      if (opt.onMount) opt.onMount(api);
      return api;
    },
    top: () => stack[stack.length - 1] || null,
    closeAll() { while (stack.length) stack[stack.length - 1].close(); }
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stack.length && !C.$('#brew-root .brew')) stack[stack.length - 1].close();
  });

  C.confirm = (title, texto, okLabel, danger) =>
    new Promise((resolve) => {
      let answered = false;
      C.sheet.open({
        title,
        body: '<p>' + esc(texto) + '</p>',
        foot: '<button class="btn ghost" data-no>Cancelar</button><button class="btn ' + (danger ? 'danger' : '') + '" data-yes>' + esc(okLabel || 'Aceptar') + '</button>',
        onMount(s) {
          s.el.addEventListener('click', (e) => {
            if (e.target.closest('[data-yes]')) { answered = true; resolve(true); s.close(); }
            if (e.target.closest('[data-no]')) s.close();
          });
        },
        onClose() { if (!answered) resolve(false); }
      });
    });

  /* ---------- Estrellas ---------- */
  C.stars = (n, readonly) => {
    n = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
    if (readonly) {
      let r = '<span class="stars ro" role="img" aria-label="' + n + ' de 5 estrellas">';
      for (let i = 1; i <= 5; i++) r += '<i class="' + (i <= n ? 'on' : '') + '">' + C.icon(i <= n ? 'starFill' : 'star') + '</i>';
      return r + '</span>';
    }
    let h = '<span class="stars" role="group" aria-label="Valoración">';
    for (let i = 1; i <= 5; i++) h += '<button type="button" data-star="' + i + '" class="' + (i <= n ? 'on' : '') + '" aria-label="' + i + (i === 1 ? ' estrella' : ' estrellas') + '">' + C.icon(i <= n ? 'starFill' : 'star') + '</button>';
    return h + '</span>';
  };

  /* ---------- Gráfico de agua acumulada ---------- */
  C.chart = (r) => {
    const pours = r.pasos.filter((p) => p.kind === 'pour');
    if (!pours.length || r.largo) return '';
    const W = 320, H = 150, L = 34, R = 12, T = 14, B = 26;
    const tmax = Math.max(r.total, pours[pours.length - 1].t + (pours[pours.length - 1].dur || 0)) * 1.0 || 1;
    const x = (t) => L + (t / tmax) * (W - L - R);
    const y = (g) => H - B - (g / r.agua) * (H - T - B);
    let d = 'M' + x(0).toFixed(1) + ',' + y(0).toFixed(1);
    let pts = '';
    pours.forEach((p) => {
      d += ' L' + x(p.t).toFixed(1) + ',' + y(p.prevTotal).toFixed(1);
      d += ' L' + x(p.t + (p.dur || 1)).toFixed(1) + ',' + y(p.total).toFixed(1);
      pts += '<circle class="pt" cx="' + x(p.t + (p.dur || 1)).toFixed(1) + '" cy="' + y(p.total).toFixed(1) + '" r="3.5"/>';
    });
    d += ' L' + x(tmax).toFixed(1) + ',' + y(r.agua).toFixed(1);
    let g = '';
    [0, 0.5, 1].forEach((f) => {
      const yy = y(r.agua * f).toFixed(1);
      g += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '"/><text x="' + (L - 5) + '" y="' + (Number(yy) + 3) + '" text-anchor="end">' + Math.round(r.agua * f) + '</text>';
    });
    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const t = (tmax * i) / ticks;
      g += '<text x="' + x(t).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (i === 0 ? 'start' : i === ticks ? 'end' : 'middle') + '">' + C.mmss(t) + '</text>';
    }
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gráfico de agua acumulada en el tiempo">' + g +
      '<path class="line" d="' + d + '"/>' + pts + '</svg>';
  };

  /* ---------- Descarga de archivos ---------- */
  C.download = (name, text, type) => {
    const blob = new Blob([text], { type: type || 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  /* Redimensiona una foto a ~200 px y la devuelve como data URL (cabe en localStorage) */
  C.resizeImage = (file, max) =>
    new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(1, (max || 200) / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen')); };
      img.src = url;
    });

  C.fechaCorta = (iso) => {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const hoy = new Date();
    const mismo = d.toDateString() === hoy.toDateString();
    const ayer = new Date(Date.now() - 86400000).toDateString() === d.toDateString();
    const hora = d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
    if (mismo) return 'Hoy, ' + hora;
    if (ayer) return 'Ayer, ' + hora;
    return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: d.getFullYear() === hoy.getFullYear() ? undefined : 'numeric' }) + ', ' + hora;
  };

  /* ---------- Regla horizontal (scroll con imán) ----------
     Técnica nativa: contenedor con overflow-x + scroll-snap; cada marca ocupa TICK px y el valor sale de
     scrollLeft / TICK, sin librerías. El pin del centro marca el valor. Teclado: ← → (± un paso), Inicio/Fin.
     o: { min, max, step, value, label, dec, onChange(valor) }. */
  const RULER_TICK = 14;
  C.rulerHtml = (id, o) => {
    const n = Math.round((o.max - o.min) / o.step);
    const major = n > 60 ? 10 : 5;
    let t = '';
    for (let i = 0; i <= n; i++) {
      const v = o.min + i * o.step;
      const big = i % major === 0;
      t += '<i class="rk' + (big ? ' big' : '') + '">' + (big ? '<b>' + C.esc(C.num(v, o.dec || 0)) + '</b>' : '') + '</i>';
    }
    return '<div class="ruler" data-ruler="' + C.esc(id) + '">' +
      '<div class="ruler-track" id="' + C.esc(id) + '" role="slider" tabindex="0" aria-label="' + C.esc(o.label) + '" aria-valuemin="' + o.min + '" aria-valuemax="' + o.max + '" aria-valuenow="' + o.value + '">' + t + '</div>' +
      '<span class="ruler-pin" aria-hidden="true"></span></div>';
  };
  /* Devuelve { set(valor) } para mover la regla desde fuera (stepper o campo numérico) */
  C.rulerMount = (root, id, o) => {
    const tr = root.querySelector('#' + id);
    const n = Math.round((o.max - o.min) / o.step);
    const toIdx = (v) => Math.min(n, Math.max(0, Math.round((v - o.min) / o.step)));
    const toVal = (i) => Math.round((o.min + i * o.step) * 1000) / 1000;
    let idx = toIdx(o.value), raf = 0, silent = false;
    const apply = () => { tr.setAttribute('aria-valuenow', toVal(idx)); };
    const goto = (i, smooth) => { silent = true; tr.scrollTo({ left: i * RULER_TICK, behavior: smooth ? 'smooth' : 'auto' }); setTimeout(() => { silent = false; }, smooth ? 350 : 60); };
    tr.scrollLeft = idx * RULER_TICK;
    apply();
    tr.addEventListener('scroll', () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const i = Math.min(n, Math.max(0, Math.round(tr.scrollLeft / RULER_TICK)));
        if (i === idx) return;
        idx = i; apply();
        if (navigator.vibrate) navigator.vibrate(4);
        if (!silent && o.onChange) o.onChange(toVal(idx));
      });
    }, { passive: true });
    tr.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
      if (d) { e.preventDefault(); idx = Math.min(n, Math.max(0, idx + d)); goto(idx, true); apply(); if (o.onChange) o.onChange(toVal(idx)); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); idx = e.key === 'Home' ? 0 : n; goto(idx, true); apply(); if (o.onChange) o.onChange(toVal(idx)); }
    });
    return { set(v) { idx = toIdx(v); goto(idx, true); apply(); } };
  };
})();
