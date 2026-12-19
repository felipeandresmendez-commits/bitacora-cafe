/* Modo preparación: temporizador a pantalla completa, meta de balanza en vivo, avisos sonoros,
   y registro en la bitácora. El estado se guarda con marcas de tiempo, así sobrevive si cierras la app. */
(function () {
  const C = window.Cafe;
  const { esc, num } = C;
  const S = () => C.store.get();

  /* ---------- Instantánea de un resultado (para cronómetro y bitácora) ---------- */
  C.snapshot = (r) => ({
    recetaId: r.rec.id, nombre: r.rec.nombre, metodo: r.rec.metodo, autor: r.rec.autor || '',
    beanId: r.bean ? r.bean.id : '', beanNombre: r.bean ? r.bean.nombre : '', color: r.bean ? r.bean.color : null,
    grinderId: r.grinder.id, grinderNombre: r.grinder.nombre,
    dosis: r.dosis, agua: r.agua, hielo: r.hielo || 0, tonica: r.tonica ? r.tonica.ml : 0, temp: r.temp, um: r.um, settingMain: r.settingMain, settingExtra: r.settingExtra, unidad: r.unidad,
    tune: r.tune.id, total: r.total, largo: r.largo, unit: r.rec.metodo === 'coldbrew' ? 'ml' : 'g',
    pasos: r.pasos.map((p) => ({ kind: p.kind, t: p.t, dur: p.dur, titulo: p.titulo, detalle: p.detalle, total: p.total, prevTotal: p.prevTotal, agua: p.agua, text: p.text, pat: p.pat }))
  });

  let audio = null, wake = null, timerId = null, overlay = null;
  let lastIdx = -2, lastTick = null, rafId = null, lastNext = null, lastSeg = -2;

  /* Preparación ya terminada y guardada: vive solo mientras la pantalla final está abierta */
  let doneA = null;
  const sleepable = () => S().active || (overlay ? doneA : null);

  /* Al llegar el tiempo, la preparación se guarda sola en la bitácora (sin valoración) y el proceso termina:
     deja de haber "preparación en curso". Valorar la taza es opcional y se hace después, editando ese registro. */
  function autoGuardar(a) {
    const st = S();
    let entry;
    try {
      entry = C.schema.brew(Object.assign({}, a.snap, { id: C.uid(), ts: new Date().toISOString(), tiempo: Math.round(a.final || a.snap.total), rating: 0, tags: [], notas: '' }));
    } catch (err) {
      if (!(err instanceof C.schema.Invalid)) throw err;
      return null; /* no se pudo validar: queda como antes, con el botón de registrar a mano */
    }
    st.brews.unshift(entry);
    const inv = C.store.descontar(entry.beanId, entry.dosis);
    st.active = null;
    C.store.saveNow();
    return { entry, inv };
  }
  function elapsed(a) {
    if (!a) return 0;
    if (a.estado === 'listo') return 0;
    if (a.estado === 'terminado') return a.final || a.snap.total;
    const ref = a.estado === 'pausa' ? a.pausaTs : Date.now();
    return Math.max(0, (ref - a.inicioTs - a.pausado) / 1000);
  }

  /* ---------- Sonido, vibración y pantalla encendida ---------- */
  function beep(freq, ms) {
    const st = S().settings;
    if (!st.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = freq; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.35, audio.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + ms / 1000);
      o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + ms / 1000 + 0.02);
    } catch (e) {}
  }
  const buzz = (p) => { if (S().settings.vibrate && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };
  /* Pantalla siempre encendida mientras corre el cronómetro (Wake Lock API). Si el navegador no la
     soporta o la rechaza (batería baja, permisos), se ignora en silencio: el reloj sigue siendo exacto. */
  let wantWake = false;
  async function lockScreen() {
    wantWake = true;
    if (!S().settings.wake || !('wakeLock' in navigator) || document.hidden) return;
    if (wake && !wake.released) return; /* ya tomado: no pedir dos veces */
    try {
      wake = await navigator.wakeLock.request('screen');
      wake.addEventListener('release', () => { wake = null; });
    } catch (e) { wake = null; }
  }
  function unlockScreen() {
    wantWake = false;
    if (wake) { try { wake.release(); } catch (e) {} wake = null; }
  }

  /* El tiempo SIEMPRE se calcula con marcas de reloj reales (Date.now() menos inicio y pausas), nunca
     sumando segundos en un setInterval. Si el iPhone se bloquea o cambias de app, el navegador congela
     los timers; al volver repintamos de inmediato y el reloj marca el segundo exacto. El sistema suelta
     el Wake Lock al ocultar la página, así que se vuelve a pedir al regresar. */
  function onReturn() {
    if (document.hidden || !overlay) return;
    paint();
    const a = sleepable();
    if (wantWake && a && a.estado === 'corriendo' && !a.snap.largo) lockScreen();
  }
  document.addEventListener('visibilitychange', onReturn);
  window.addEventListener('pageshow', onReturn);
  window.addEventListener('focus', onReturn);

  /* ---------- Cálculo de pantalla ---------- */
  function currentIdx(a, e) {
    let idx = -1;
    a.snap.pasos.forEach((p, i) => { if (p.t <= e) idx = i; });
    return idx;
  }
  /* Agua: v = lo que debería marcar la balanza ahora; next = el vertido que sigue o el que está en curso
     (su meta es el número que se persigue en la balanza); pouring = ya empezó ese vertido */
  function waterTarget(a, e) {
    const pours = a.snap.pasos.filter((p) => p.kind === 'pour');
    let v = 0;
    for (const p of pours) {
      if (e >= p.t) {
        const k = p.dur ? Math.min(1, (e - p.t) / p.dur) : 1;
        v = p.prevTotal + (p.total - p.prevTotal) * k;
      }
    }
    const next = pours.find((p) => e < p.t + p.dur) || null;
    return { v, meta: next ? next.total : a.snap.agua, next, idx: next ? pours.indexOf(next) : -1, pouring: !!next && e >= next.t, left: next ? Math.max(0, Math.ceil(next.t - e)) : 0 };
  }

  /* ---------- Render ---------- */
  function shell(a) {
    const s = a.snap;
    return '<div class="brew" role="dialog" aria-modal="true" aria-label="Preparación en curso">' +
      '<div class="brew-top"><button class="icon-btn" data-b="close" aria-label="Cerrar">' + C.icon('close') + '</button>' +
      '<div class="t"><h2>' + esc(s.nombre) + '</h2><p>' + esc(C.method(s.metodo).nombre + (s.beanNombre ? ' · ' + s.beanNombre : '')) + '</p></div>' +
      '<button class="icon-btn" data-b="sound" aria-label="Sonido">' + C.icon(S().settings.sound ? 'sound' : 'mute') + '</button></div>' +
      '<div class="brew-center" id="bc"></div>' +
      '<div class="brew-ctrl" id="bctrl"></div></div>';
  }

  function paint() {
    const a = sleepable();
    if (!a || !overlay) return;
    const s = a.snap;
    const e = elapsed(a);
    const u = s.unit;
    const bc = C.$('#bc', overlay), ctrl = C.$('#bctrl', overlay);

    /* Fin */
    if (a.estado === 'corriendo' && e >= s.total) {
      a.estado = 'terminado'; a.final = s.total;
      const g = autoGuardar(a);
      if (g) { a.entryId = g.entry.id; a.inv = g.inv; doneA = a; } else C.store.save();
      beep(1200, 500); buzz([200, 100, 200, 100, 400]);
      unlockScreen();
    }

    if (a.estado === 'terminado') {
      if (!C.$('.done-mark', bc)) {
        const guardada = !!a.entryId;
        bc.innerHTML = '<div class="done-mark">' + C.icon('check') + '</div><div class="done-txt"><h2>Listo</h2><p><b class="mono">' + esc(C.duracion(a.final)) + '</b> · ' +
          (s.metodo === 'espresso' ? 'revisa los gramos en taza' : s.metodo === 'coldbrew' ? 'filtra y refrigera' : 'pruébalo tibio') + '</p></div>' +
          '<div class="brew-now"><span class="small mono">' + esc(C.resumenSnap(s)) + '</span>' +
          (guardada ? '<span class="small">Guardada en tu bitácora' + (a.inv ? ' · ' + esc(C.inventarioTxt(a.inv)) : '') + '</span>' : '') + '</div>';
        ctrl.innerHTML = guardada
          ? '<button class="btn ghost" data-b="discard">Listo</button><button class="btn" data-b="rate">Valorar la taza</button>'
          : '<button class="btn ghost" data-b="discard">Cerrar</button><button class="btn" data-b="log">Registrar en bitácora</button>';
      }
      return;
    }

    /* Estructura base (se crea una vez por estado) */
    const key = a.estado === 'listo' ? 'listo' : 'activo';
    if (bc.dataset.mode !== key) {
      bc.dataset.mode = key;
      const hasGauge = s.pasos.some((p) => p.kind === 'pour') && !s.largo;
      /* Goteadores vistos desde arriba: dibujo del patrón de vertido del paso actual */
      const pv = C.patron.aplica(s.metodo) && s.pasos.some((p) => p.pat);
      /* El anillo es la balanza: se llena con el agua que debería marcar, el tramo del vertido en curso queda
         resaltado y su meta lleva una marca; los números de afuera son las metas acumuladas de cada vertido.
         Sin vertidos (o en remojos largos) el anillo es el tiempo y el reloj va dentro. */
      const R = 116, L = 2 * Math.PI * R;
      let marks = '', labels = '';
      if (hasGauge) {
        const pours = s.pasos.filter((p) => p.kind === 'pour');
        let lastAng = -99;
        pours.forEach((p, k) => {
          const f = Math.min(1, p.total / s.agua), ang = f * 360, rad = (ang - 90) * Math.PI / 180;
          const c = Math.cos(rad), n = Math.sin(rad);
          if (f < 1) marks += '<line x1="' + (150 + (R - 10) * c).toFixed(1) + '" y1="' + (150 + (R - 10) * n).toFixed(1) + '" x2="' + (150 + (R + 10) * c).toFixed(1) + '" y2="' + (150 + (R + 10) * n).toFixed(1) + '"/>';
          /* Sin amontonar: si dos metas quedan a menos de 16° una de otra, solo se rotula la última */
          const prev = labels && ang - lastAng < 16;
          if (prev) labels = labels.replace(/<text[^>]*data-k="[0-9]+"[^>]*>[^<]*<\/text>$/, '');
          labels += '<text class="bz" data-k="' + k + '" x="' + (150 + 144 * c).toFixed(1) + '" y="' + (150 + 144 * n).toFixed(1) + '" text-anchor="middle" dominant-baseline="central">' + esc(p.total) + '</text>';
          lastAng = ang;
        });
      }
      const ringSvg = '<svg class="ring" viewBox="0 0 300 300" aria-hidden="true"><circle class="trk" cx="150" cy="150" r="' + R + '"/>' +
        (hasGauge ? '<circle class="seg" id="bseg" cx="150" cy="150" r="' + R + '" stroke-dasharray="0 ' + L.toFixed(1) + '" transform="rotate(-90 150 150)"/>' : '') +
        '<circle class="prog" id="bring" cx="150" cy="150" r="' + R + '" stroke-dasharray="' + L.toFixed(1) + '" stroke-dashoffset="' + L.toFixed(1) + '" transform="rotate(-90 150 150)"/>' +
        (hasGauge ? '<g class="ticks">' + marks + '</g><circle class="mark" id="bmark" r="9" cx="150" cy="34"/><g class="bezel">' + labels + '</g>' : '') + '</svg>';
      const nSteps = s.pasos.filter((p) => p.kind !== 'end').length;
      bc.innerHTML =
        (hasGauge ? '<div class="brew-clock"><div class="brew-time' + (s.largo ? ' long' : '') + '" id="bt" role="timer" aria-live="off"></div><div class="clock-r"><span class="dial-s" id="bstate"></span><span class="step-n" id="bstep" data-n="' + nSteps + '"></span></div></div>' : '') +
        '<div class="dial' + (hasGauge ? ' gauge' : '') + '">' + ringSvg +
        (hasGauge
          ? '<div class="dial-c"><span class="tg-l" id="bgl"></span><span class="tg-v"><b id="bg"></b><small>' + esc(u) + '</small></span><span class="tg-s" id="bgs"></span></div>'
          : '<div class="dial-c"><div class="brew-time' + (s.largo ? ' long' : '') + '" id="bt" role="timer" aria-live="off"></div><span class="dial-s" id="bstate"></span></div>') + '</div>' +
        (key === 'listo' ? '<p class="brew-recap" id="brecap"></p>' : '') +
        '<div class="brew-now' + (pv ? ' has-viz' : '') + '">' + (pv ? '<div class="viz" id="viz"></div>' : '') +
        '<div class="bn-t"><span class="big" id="bnow"></span><span class="small" id="bdet"></span>' + (pv ? '<span class="pat-now" id="bpat"></span>' : '') + '</div></div>' +
        '<div class="brew-next" id="bnext"></div>';
      bc.dataset.gauge = hasGauge ? '1' : '';
      lastNext = null; lastSeg = -2;
      if (pv) C.patron.mount(C.$('#viz', overlay));
      ctrl.innerHTML = key === 'listo'
        ? '<button class="btn ghost" data-b="discard">Cancelar</button><button class="btn" data-b="go">' + (s.largo ? 'Empezar remojo' : 'Iniciar') + '</button>'
        : '<button class="btn ghost" data-b="reset">Reiniciar</button><button class="btn" data-b="pause" id="bpause">' + (a.estado === 'pausa' ? 'Continuar' : 'Pausar') + '</button>';
    }
    const pb = C.$('#bpause', overlay);
    if (pb) pb.textContent = a.estado === 'pausa' ? 'Continuar' : 'Pausar';

    C.$('#bt', overlay).textContent = s.largo ? C.hms(e) : C.mmss(e);
    const idx = currentIdx(a, e);
    const cur = idx >= 0 ? s.pasos[idx] : null;
    const nxt = s.pasos[idx + 1];

    if (a.estado === 'listo') {
      const rc = C.$('#brecap', overlay);
      if (rc) rc.textContent = C.resumenSnap(s);
      C.$('#bnow', overlay).textContent = 'Muele a ' + s.settingMain + ' ' + s.unidad + (s.settingExtra ? ' (' + s.settingExtra + ')' : '') + ' y deja la balanza en cero';
      C.$('#bdet', overlay).textContent = 'Primer paso: ' + (s.pasos[0].kind === 'pour' ? s.pasos[0].titulo : s.pasos[0].text);
      C.$('#bnext', overlay).textContent = s.largo ? 'Tiempo de remojo: ' + C.duracion(s.total) : '';
      gaugePaint(a, 0);
      vizUpdate(a, e);
      return;
    }

    /* Cambios de paso: sonido y destello */
    if (idx !== lastIdx) {
      if (lastIdx !== -2 && a.estado === 'corriendo') {
        beep(1050, 140); buzz([60]);
        overlay.classList.remove('flash'); void overlay.offsetWidth; overlay.classList.add('flash');
      }
      lastIdx = idx;
    }
    /* Cuenta regresiva de 3 s antes del siguiente paso (solo en preparaciones cortas) */
    if (!s.largo && nxt && a.estado === 'corriendo') {
      const left = Math.ceil(nxt.t - e);
      if (left >= 1 && left <= 3 && left !== lastTick && nxt.kind !== 'end') { lastTick = left; beep(620, 70); }
    }

    /* La pausa se ve en el dial: tiempo atenuado y "En pausa" */
    const dial = C.$('.dial', overlay);
    if (dial) dial.classList.toggle('paused', a.estado === 'pausa');
    C.$('#bstate', overlay).textContent = a.estado === 'pausa' ? 'En pausa' : '';
    if (!cur) {
      C.$('#bnow', overlay).textContent = s.pasos[0].kind === 'pour' ? s.pasos[0].titulo : s.pasos[0].text;
      C.$('#bdet', overlay).textContent = '';
    } else {
      C.$('#bnow', overlay).textContent = cur.kind === 'pour' ? cur.titulo : cur.text;
      C.$('#bdet', overlay).textContent = cur.kind === 'pour' ? (cur.detalle || '') : '';
    }
    /* Tarjeta "Después": cuánto falta y, si es un vertido, la cantidad en grande */
    const nb = C.$('#bnext', overlay);
    let nhtml = '';
    if (nxt) {
      const dt = Math.max(0, Math.ceil(nxt.t - e));
      const when = 'en ' + (s.largo ? C.duracion(dt) : C.mmss(dt));
      nhtml = nxt.kind === 'pour'
        ? '<span class="nx-k">Después · ' + esc(when) + '</span><span class="nx-t">Hasta ' + esc(nxt.total) + ' ' + esc(u) + '</span><b class="nx-g">+' + esc(nxt.agua) + '<small>' + esc(u) + '</small></b>'
        : '<span class="nx-k">Después · ' + esc(when) + '</span><span class="nx-t">' + esc(nxt.text) + '</span>';
    }
    if (nhtml !== lastNext) { nb.innerHTML = nhtml; lastNext = nhtml; }
    nb.classList.toggle('is-pour', !!nxt && nxt.kind === 'pour');

    const stEl = C.$('#bstep', overlay);
    if (stEl) stEl.textContent = 'Paso ' + Math.min(Math.max(idx + 1, 1), +stEl.dataset.n) + ' de ' + stEl.dataset.n;
    gaugePaint(a, e);
    vizUpdate(a, e);
  }

  /* Anillo-balanza: número grande = la meta que se persigue en la balanza (el vertido en curso o, mientras
     se espera, el que sigue); el tramo de ese vertido se resalta en el anillo y su meta lleva una marca. */
  function gaugePaint(a, e) {
    const s = a.snap, u = s.unit;
    const g = C.$('#bg', overlay);
    if (!g) { setRing(s.total > 0 ? e / s.total : 0); return; }
    const wt = waterTarget(a, e), nx = wt.next;
    let lab, sub;
    if (!nx) { lab = 'En la balanza'; sub = 'Deja drenar'; }
    else if (s.metodo === 'espresso') { lab = 'Salida en taza hasta'; sub = '+' + nx.agua + ' ' + u + (wt.pouring || a.estado === 'listo' ? '' : ' · en ' + C.mmss(wt.left)); }
    else if (a.estado === 'listo') { lab = 'Primer vertido hasta'; sub = '+' + nx.agua + ' ' + u; }
    else if (wt.pouring) { lab = 'Vierte hasta'; sub = '+' + nx.agua + ' ' + u; }
    else { lab = 'Siguiente vertido hasta'; sub = '+' + nx.agua + ' ' + u + ' · en ' + C.mmss(wt.left); }
    const val = String(nx ? nx.total : s.agua);
    if (g.textContent !== val) g.textContent = val;
    C.$('#bgl', overlay).textContent = lab;
    C.$('#bgs', overlay).textContent = sub;
    if (wt.idx !== lastSeg) {
      lastSeg = wt.idx;
      const R = 116, L = 2 * Math.PI * R;
      const p0 = nx ? nx.prevTotal / s.agua : 1, p1 = nx ? Math.min(1, nx.total / s.agua) : 1;
      const seg = C.$('#bseg', overlay), mk = C.$('#bmark', overlay);
      seg.setAttribute('stroke-dasharray', Math.max(0, (p1 - p0) * L).toFixed(1) + ' ' + L.toFixed(1));
      seg.setAttribute('stroke-dashoffset', (-p0 * L).toFixed(1));
      const ang = (p1 * 360 - 90) * Math.PI / 180;
      mk.setAttribute('cx', (150 + R * Math.cos(ang)).toFixed(1)); mk.setAttribute('cy', (150 + R * Math.sin(ang)).toFixed(1));
      mk.style.opacity = nx ? 1 : 0;
      C.$$('.bz', overlay).forEach((t) => t.classList.toggle('on', Number(t.dataset.k) === wt.idx));
    }
    setRing(s.agua > 0 ? wt.v / s.agua : 0);
  }

  /* Patrón de vertido del paso actual, sincronizado con el reloj real: se dibuja hasta la fracción
     (tiempo − inicio del paso) / duración. En pausa el reloj se congela y el dibujo también. */
  function vizUpdate(a, e) {
    const viz = overlay && C.$('#viz', overlay);
    if (!viz) return;
    const s = a.snap;
    let step, f = -1, tt = 0;
    if (a.estado === 'listo') step = s.pasos.find((p) => p.pat) || null; /* vista previa: patrón completo y tenue */
    else {
      const idx = currentIdx(a, e);
      step = s.pasos[Math.max(0, idx)];
      tt = Math.max(0, e - (step ? step.t : 0));
      f = step && step.dur > 0 ? tt / step.dur : (tt > 0 ? 1 : 0);
    }
    C.patron.show(viz, step && step.pat, f, tt, C.patron.reduce());
    const lbl = C.$('#bpat', overlay);
    if (lbl) {
      const info = step && step.pat ? C.patron.info(step.pat) : null;
      const txt = info ? info.nombre + ' · ' + info.desc : '';
      if (lbl.textContent !== txt) lbl.textContent = txt;
    }
  }

  /* Cuadros de animación: mientras corre el cronómetro se redibuja a la velocidad de la pantalla.
     Con "Reducir movimiento" no se anima (el dibujo estático lo pone paint cada 200 ms). */
  function vizLoop() {
    rafId = null;
    if (!overlay || !C.$('#viz', overlay)) return; /* sin dibujo en pantalla (otros métodos, fin de la preparación): no hace falta el bucle */
    const a = sleepable();
    if (a && a.estado === 'corriendo' && !C.patron.reduce()) vizUpdate(a, elapsed(a));
    rafId = requestAnimationFrame(vizLoop);
  }

  /* Progreso del anillo (0 a 1) */
  function setRing(f) {
    const ring = overlay && C.$('#bring', overlay);
    if (!ring) return;
    const L = parseFloat(ring.getAttribute('stroke-dasharray'));
    ring.setAttribute('stroke-dashoffset', (L * (1 - Math.max(0, Math.min(1, f)))).toFixed(1));
  }

  function tick() {
    paint();
    const a = sleepable();
    if (!a || a.estado === 'terminado' || a.estado === 'listo' || a.estado === 'pausa') { /* sigue pintando por pausa/listo cuando cambian */ }
  }

  function openOverlay() {
    const a = sleepable();
    if (!a) return;
    closeOverlay(true);
    const root = C.$('#brew-root');
    root.innerHTML = shell(a);
    overlay = C.$('.brew', root);
    lastIdx = -2; lastTick = null;
    overlay.addEventListener('click', onOverlayClick);
    paint();
    timerId = setInterval(tick, 200);
    if (!rafId && C.$('#viz', overlay)) rafId = requestAnimationFrame(vizLoop);
    if (a.estado === 'corriendo' && !a.snap.largo) lockScreen();
    document.body.style.overflow = 'hidden';
  }
  function closeOverlay(keepBody) {
    clearInterval(timerId); timerId = null;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (overlay) { overlay.remove(); overlay = null; }
    if (!keepBody) doneA = null;
    unlockScreen();
    if (!keepBody) document.body.style.overflow = '';
  }

  function clearActive() { S().active = null; C.store.save(); }

  function onOverlayClick(e) {
    const b = e.target.closest('[data-b]');
    const a = sleepable();
    if (!b || !a) return;
    const act = b.dataset.b;
    if (act === 'sound') {
      const st = S().settings; st.sound = !st.sound; C.store.save();
      b.innerHTML = C.icon(st.sound ? 'sound' : 'mute');
    } else if (act === 'close') {
      if (a.estado === 'listo' || a.estado === 'terminado') { clearActive(); }
      else C.toast('La preparación sigue en curso. Vuelve desde Preparar.');
      closeOverlay(); C.refreshActive();
    } else if (act === 'discard') {
      clearActive(); closeOverlay(); C.refreshActive();
    } else if (act === 'go') {
      a.estado = 'corriendo'; a.inicioTs = Date.now(); a.pausado = 0; a.pausaTs = null;
      C.store.saveNow();
      beep(880, 160); buzz([40]);
      if (!a.snap.largo) lockScreen();
      C.$('#bc', overlay).dataset.mode = '';
      paint();
    } else if (act === 'pause') {
      if (a.estado === 'corriendo') { a.estado = 'pausa'; a.pausaTs = Date.now(); unlockScreen(); }
      else if (a.estado === 'pausa') { a.pausado += Date.now() - a.pausaTs; a.pausaTs = null; a.estado = 'corriendo'; if (!a.snap.largo) lockScreen(); }
      C.store.saveNow(); paint();
    } else if (act === 'reset') {
      C.confirm('¿Reiniciar?', 'El temporizador vuelve a cero.', 'Reiniciar', true).then((ok) => {
        if (!ok) return;
        a.estado = 'listo'; a.inicioTs = null; a.pausado = 0; a.pausaTs = null;
        C.store.saveNow(); unlockScreen();
        if (overlay) { C.$('#bc', overlay).dataset.mode = ''; lastIdx = -2; paint(); }
      });
    } else if (act === 'rate') {
      const ent = S().brews.find((x) => x.id === a.entryId);
      if (!ent) { closeOverlay(); return; }
      C.openLog(a.snap, a.final, () => { closeOverlay(); C.refreshActive(); C.go('bitacora'); }, ent, 'Valorar la taza');
    } else if (act === 'log') {
      C.openLog(a.snap, a.final, () => { clearActive(); closeOverlay(); C.refreshActive(); C.go('bitacora'); });
    }
  }

  C.brewMode = {
    start(result) {
      const st = S();
      const begin = () => {
        st.active = { titulo: result.rec.nombre, snap: C.snapshot(result), estado: 'listo', inicioTs: null, pausado: 0, pausaTs: null, final: null };
        C.store.saveNow();
        openOverlay();
      };
      if (st.active) {
        C.confirm('Ya hay una preparación en curso', 'Si empiezas una nueva, se descarta la actual: "' + st.active.titulo + '".', 'Empezar nueva', true).then((ok) => { if (ok) begin(); });
      } else begin();
    },
    resume() { openOverlay(); },
    remaining() {
      const a = S().active;
      if (!a || a.estado === 'listo') return null;
      return Math.max(0, a.snap.total - elapsed(a));
    },
    isOpen: () => !!overlay
  };

  /* Resumen de una instantánea: "15 g · 250 g · 95 °C · 16 clics" */
  C.resumenSnap = (s) =>
    num(s.dosis, 1) + ' g · ' + s.agua + ' ' + s.unit + (s.hielo ? ' + ' + s.hielo + ' g hielo' : '') + (s.temp != null ? ' · ' + s.temp + ' °C' : '') + ' · ' + s.settingMain + ' ' + s.unidad;

  /* ---------- Registro en bitácora ---------- */
  const TAGS = [
    ['acida', 'Ácida', -1], ['amarga', 'Amarga', 1], ['aguada', 'Aguada', -1], ['fuerte', 'Muy fuerte', 1],
    ['dulce', 'Dulce', 0], ['equilibrada', 'Equilibrada', 0], ['floral', 'Floral', 0], ['frutal', 'Frutal', 0], ['chocolate', 'Chocolate', 0], ['limpia', 'Limpia', 0]
  ];
  C.TAGS = TAGS;

  /* snap: instantánea; tiempo: segundos reales (o null) */
  C.openLog = (snap, tiempo, onSaved, existing, titulo) => {
    const st = S();
    const m = existing
      ? { rating: existing.rating || 0, tags: (existing.tags || []).slice(), notas: existing.notas || '', diag: existing.diagnostico || '' }
      : { rating: 0, tags: [], notas: '', diag: '' };
    const diagHtml = () => '<div class="diag" role="group" aria-label="Diagnóstico de la taza">' + C.DIAGS.map((d) =>
      '<button type="button" class="diag-btn" data-diag="' + esc(d.id) + '" aria-pressed="' + (m.diag === d.id) + '"><b>' + esc(d.nombre) + '</b><small>' + esc(d.sub) + '</small></button>').join('') + '</div>';
    const body = () =>
      '<div class="stack">' +
      '<div class="callout"><b>' + esc(snap.nombre) + '</b><br><span class="mono" style="font-size:13px">' + esc(C.resumenSnap(snap)) + (tiempo ? ' · ' + C.duracion(tiempo) : '') + '</span></div>' +
      '<div class="field"><span class="label">¿Cómo salió hoy?</span>' + diagHtml() + '<div id="lg-tip"></div></div>' +
      '<div class="field"><span class="label">¿Qué tal quedó?</span><div id="lg-stars">' + C.stars(m.rating) + '</div></div>' +
      '<div class="field"><span class="label">Cómo sabía</span><div class="chips" id="lg-tags">' + TAGS.map(([id, n]) => '<button type="button" class="chip" data-tag="' + esc(id) + '" aria-pressed="' + m.tags.includes(id) + '">' + esc(n) + '</button>').join('') + '</div></div>' +
      '<div class="field"><label for="lg-notas">Notas</label><textarea class="in" id="lg-notas" maxlength="2000" placeholder="Lo que cambiarías la próxima vez">' + esc(m.notas) + '</textarea></div></div>';
    C.sheet.open({
      title: titulo || (existing ? 'Editar registro' : 'Guardar en la bitácora'), body: body(),
      foot: '<button class="btn ghost" data-sheet-close>' + (existing ? (titulo ? 'Ahora no' : 'Cancelar') : 'Ahora no') + '</button><button class="btn" data-save>Guardar</button>',
      onMount(s) {
        const el = s.el;
        /* Brújula: consejo accionable para la próxima taza con este café y método */
        const tip = () => {
          const box = C.$('#lg-tip', el);
          if (!m.diag) { box.innerHTML = ''; return; }
          const g = C.grinder(snap.grinderId);
          const dir = C.diagDir(m.diag);
          const n = C.notch(g, snap.um || 550);
          box.innerHTML = '<div class="callout brujula" style="margin-top:8px">' + C.icon('compass') + '<div><span>' + esc(C.consejoPara(m.diag, snap)) + '</span>' +
            (dir ? '<button type="button" class="link-btn" data-apply="' + esc(dir * n) + '">Aplicar ' + esc(num(n, 2) + ' ' + C.unitWord(g, n)) + (dir < 0 ? ' más fino' : ' más grueso') + '</button>' : '') + '</div></div>';
        };
        tip();
        el.addEventListener('click', (e) => {
          const dg = e.target.closest('[data-diag]');
          if (dg) {
            m.diag = m.diag === dg.dataset.diag ? '' : dg.dataset.diag;
            C.$$('[data-diag]', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.diag === m.diag));
            tip();
            return;
          }
          const star = e.target.closest('[data-star]');
          if (star) {
            m.rating = Number(star.dataset.star) === m.rating ? 0 : Number(star.dataset.star);
            C.$('#lg-stars', el).innerHTML = C.stars(m.rating);
            return;
          }
          const tg = e.target.closest('[data-tag]');
          if (tg) {
            const id = tg.dataset.tag;
            const i = m.tags.indexOf(id);
            if (i >= 0) m.tags.splice(i, 1); else m.tags.push(id);
            tg.setAttribute('aria-pressed', i < 0);
            return;
          }
          const ap = e.target.closest('[data-apply]');
          if (ap) {
            const d = Number(ap.dataset.apply);
            st.settings.offsets[snap.grinderId] = Math.round(((st.settings.offsets[snap.grinderId] || 0) + d) * 100) / 100;
            C.store.save();
            ap.closest('.callout').innerHTML = 'Listo: tu molino quedó ajustado (' + (st.settings.offsets[snap.grinderId] > 0 ? '+' : '') + num(st.settings.offsets[snap.grinderId], 2) + '). La próxima receta ya lo usa.';
            return;
          }
          if (e.target.closest('[data-save]')) {
            const notas = C.$('#lg-notas', el).value.trim();
            const diagFields = m.diag ? { diagnostico: m.diag, consejo: C.consejoPara(m.diag, snap) } : { diagnostico: undefined, consejo: '' };
            let entry;
            try {
              entry = C.schema.brew(existing
                ? Object.assign({}, existing, { rating: m.rating, tags: m.tags.slice(), notas }, diagFields)
                : Object.assign({}, snap, { id: C.uid(), ts: new Date().toISOString(), tiempo: tiempo ? Math.round(tiempo) : null, rating: m.rating, tags: m.tags.slice(), notas }, diagFields));
            } catch (err) {
              if (!(err instanceof C.schema.Invalid)) throw err;
              C.toast('No se pudo guardar: ' + err.message);
              return;
            }
            if (existing) {
              existing.rating = entry.rating; existing.tags = entry.tags; existing.notas = entry.notas;
              existing.diagnostico = entry.diagnostico;
              existing.consejo = entry.consejo;
              C.store.save(); s.close(); C.toast(titulo ? 'Valoración guardada' : 'Registro actualizado');
              if (onSaved) onSaved(existing);
              return;
            }
            st.brews.unshift(entry);
            /* Inventario: descuenta la dosis usada de la bolsa (nunca por debajo de 0 g) */
            const inv = C.store.descontar(entry.beanId, entry.dosis);
            C.store.save();
            s.close();
            C.toast(inv ? 'Guardado · ' + C.inventarioTxt(inv) : 'Guardado en la bitácora');
            if (onSaved) onSaved(entry);
          }
        });
      }
    });
  };

  /* Al abrir la app: si había una preparación en curso, queda disponible para retomar */
  C.restoreActive = () => {
    const a = S().active;
    if (a && a.estado === 'corriendo' && elapsed(a) >= a.snap.total) {
      a.estado = 'terminado'; a.final = a.snap.total;
      const g = autoGuardar(a);
      if (g) setTimeout(() => C.toast('"' + a.titulo + '" terminó y quedó guardada en la bitácora'), 600); else C.store.save();
    }
  };
})();
