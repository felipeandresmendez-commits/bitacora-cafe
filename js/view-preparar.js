/* Vista Preparar: elegir método, receta, molino, café y cantidad → ficha calculada + botón para iniciar. */
(function () {
  const C = window.Cafe;
  const { esc, num } = C;
  let showAll = false;

  const S = () => C.store.get();

  /* ---------- Selección actual ---------- */
  C.current = () => {
    const st = S();
    const rec = C.recipeById(st, st.session.receta) || C.allRecipes(st).find((r) => r.metodo === st.session.metodo);
    const grinder = C.grinder(st.settings.grinder);
    const bean = st.beans.find((b) => b.id === st.session.bean) || null;
    const dosis = st.session.dosis != null ? st.session.dosis : rec.dosis;
    return { rec, grinder, bean, dosis, offset: st.settings.offsets[grinder.id] || 0, tune: st.session.tune };
  };
  C.currentResult = () => {
    const c = C.current();
    return C.compute({ recipe: c.rec, dosis: c.dosis, tune: c.tune, grinder: c.grinder, offset: c.offset, bean: c.bean });
  };

  const waterUnit = (rec) => (rec.metodo === 'coldbrew' ? 'ml' : 'g');

  /* ---------- Piezas ---------- */
  function methodTiles(sel) {
    return '<div class="tiles" role="group" aria-label="Método de extracción">' +
      C.METHODS.map((m) =>
        '<button class="tile" data-act="method" data-id="' + m.id + '" data-k="m-' + m.id + '" aria-pressed="' + (m.id === sel) + '"><b>' + esc(m.nombre) + '</b><span>' + esc(m.familia) + '</span></button>'
      ).join('') + '</div>';
  }

  function recipeList(metodo, selId) {
    const st = S();
    let list = C.allRecipes(st).filter((r) => r.metodo === metodo);
    const rank = (r) => (st.favorites.includes(r.id) ? 0 : r.custom ? 1 : r.popular ? 2 : 3);
    list = list.map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map((x) => x.r);
    const LIM = 4;
    let shown = list;
    if (!showAll && list.length > LIM) {
      shown = list.slice(0, LIM);
      const sel = list.find((r) => r.id === selId);
      if (sel && !shown.includes(sel)) shown = shown.slice(0, LIM - 1).concat(sel);
    }
    let h = shown.map((r) => C.recipeCard(r, { selected: r.id === selId, act: 'recipe' })).join('');
    if (list.length > LIM) {
      h += '<button class="link-btn" data-act="toggle-all" style="align-self:flex-start">' + (showAll ? 'Ver menos' : 'Ver las ' + list.length + ' recetas') + '</button>';
    }
    h += '<button class="link-btn" data-act="new-recipe" style="align-self:flex-start">+ Crear mi propia receta de ' + esc(C.method(metodo).nombre) + '</button>';
    return h;
  }

  function doseBlock(c, r) {
    const st = S();
    const m = C.method(c.rec.metodo);
    const modo = st.session.modo === 'agua' ? 'agua' : 'cafe';
    const u = waterUnit(c.rec);
    const ratio = r.ratioAgua;
    const val = modo === 'agua' ? r.agua : c.dosis;
    const step = modo === 'agua' ? (c.rec.metodo === 'espresso' ? 1 : 10) : m.dosis.paso;
    const presets = m.dosis.presets.map((p) => {
      const lab = modo === 'agua' ? Math.round(p * ratio) + ' ' + u : num(p, 1) + ' g';
      return '<button class="chip" data-act="preset" data-v="' + p + '" aria-pressed="' + (Math.abs(p - c.dosis) < 0.05) + '">' + lab + '</button>';
    }).join('');
    return '<div class="stack-s">' +
      '<div class="seg" role="group" aria-label="Medir por"><button data-act="dose-mode" data-v="cafe" aria-pressed="' + (modo === 'cafe') + '">Por café</button><button data-act="dose-mode" data-v="agua" aria-pressed="' + (modo === 'agua') + '">Por ' + esc(m.aguaLabel.toLowerCase()) + '</button></div>' +
      '<div class="dose-row">' +
      '<div class="stepper" role="group" aria-label="' + (modo === 'agua' ? 'Cantidad de agua' : 'Gramos de café') + '">' +
      '<button type="button" data-act="dose-step" data-v="-1" aria-label="Menos">−</button>' +
      '<input id="dose-input" type="number" inputmode="decimal" step="' + step + '" value="' + num(val, 1) + '" aria-label="' + (modo === 'agua' ? 'Cantidad de agua' : 'Gramos de café') + '">' +
      '<button type="button" data-act="dose-step" data-v="1" aria-label="Más">+</button></div>' +
      '<div class="dose-water" id="dose-sum">' + doseSum(c, r, modo) + '</div></div>' +
      '<div class="chips" id="presets">' + presets + '</div></div>';
  }
  function doseSum(c, r, modo) {
    const u = waterUnit(c.rec);
    return modo === 'agua'
      ? '<span class="dose-arrow">→</span> ' + num(c.dosis, 1) + ' <small>g de café</small>'
      : '<span class="dose-arrow">→</span> ' + esc(r.agua) + ' <small>' + u + ' de ' + (c.rec.metodo === 'espresso' ? 'salida' : 'agua') + '</small>';
  }

  function grinderRow(c) {
    const g = c.grinder;
    const off = c.offset ? ' · ajuste ' + (c.offset > 0 ? '+' : '') + num(c.offset, 2) : '';
    return '<button class="row-btn" data-act="pick-grinder" data-k="grinder"><div class="r-body"><span class="r-k">Molino</span><span class="r-v">' + esc(g.nombre) + '</span><span class="r-s">' + esc(g.unidad) + off + '</span></div><span class="chev" aria-hidden="true">›</span></button>';
  }
  function beanRow(c) {
    const b = c.bean;
    if (!b) return '<button class="row-btn" data-act="pick-bean" data-k="bean"><div class="r-body"><span class="r-k">Café</span><span class="r-v">Sin especificar</span><span class="r-s">Elige uno para ajustar temperatura y molienda al tueste</span></div><span class="chev" aria-hidden="true">›</span></button>';
    const proc = C.procesoDe(b);
    const sub = [C.ROASTS[b.tueste] ? 'Tueste ' + C.ROASTS[b.tueste].nombre.toLowerCase() : '', proc.id !== 'lavado' ? proc.nombre.toLowerCase() : ''].filter(Boolean).join(' · ');
    const inv = C.inventario(b, c.dosis);
    return '<button class="row-btn" data-act="pick-bean" data-k="bean">' + beanThumb(b) + '<div class="r-body"><span class="r-k">Café</span><span class="r-v">' + esc(b.nombre) + '</span><span class="r-s">' + esc(sub || b.tostador || '') + '</span>' +
      (C.frescura(b) || inv ? '<span class="r-s bean-meta">' + frescuraBadge(b) + (inv ? '<span>' + esc(C.inventarioTxt(inv)) + '</span>' : '') + '</span>' : '') +
      '</div><span class="chev" aria-hidden="true">›</span></button>';
  }
  /* Semáforo de frescura: insignia con color + texto (no depende solo del color) */
  function frescuraBadge(b) {
    const fr = C.frescura(b);
    return fr ? '<span class="fresh f-' + esc(fr.id) + '"><i aria-hidden="true"></i>' + esc(fr.nombre) + ' · ' + esc(C.diasTxt(fr.dias)) + '</span>' : '';
  }
  C.frescuraBadge = frescuraBadge;

  /* Brújula: último diagnóstico de este café con este método */
  function brujula(c) {
    if (!c.bean) return '';
    const b = S().brews.find((x) => x.beanId === c.bean.id && x.metodo === c.rec.metodo && x.diagnostico);
    if (!b) return '';
    const d = C.byId(C.DIAGS, b.diagnostico);
    return '<div class="callout brujula"><b>Brújula</b> · Tu última taza de ' + esc(c.bean.nombre) + ' en ' + esc(C.method(c.rec.metodo).nombre) + ' (' + esc(C.fechaCorta(b.ts)) + ') salió <b>' + esc(d ? d.nombre.toLowerCase() : '') + '</b>. ' + esc(b.consejo || C.consejoPara(b.diagnostico, b)) + '</div>';
  }
  function beanThumb(b) {
    return b.foto ? '<img class="thumb" src="' + esc(b.foto) + '" alt="">' : '<span class="thumb" style="display:grid;place-items:center;background:var(--accent-soft)"><span class="dot" style="--c:' + C.beanColor(b) + '"></span></span>';
  }
  C.beanThumb = beanThumb;

  function tunes(sel) {
    return '<div class="tunes" role="group" aria-label="Ajuste de sabor">' +
      C.TUNES.map((t) => '<button class="opt" data-act="tune" data-id="' + t.id + '" data-k="t-' + t.id + '" aria-pressed="' + (t.id === sel) + '">' + esc(t.nombre) + '</button>').join('') + '</div>' +
      '<p class="hint" style="margin-top:8px">' + esc(C.tune(sel).resumen) + '</p>';
  }

  /* ---------- Ficha ---------- */
  function ficha(c, r) {
    const rec = c.rec, m = r.metodo, u = waterUnit(rec);
    const ratioTxt = '1:' + num(r.ratio, 1);
    const media = c.bean
      ? (c.bean.foto ? '<img src="' + esc(c.bean.foto) + '" alt="" width="60" height="60">' : '')
      : '';
    const sub = [m.nombre, rec.autor].filter(Boolean).map(esc).join(' · ');
    let h = '<section class="ficha" aria-live="polite" aria-label="Receta calculada">';
    h += '<div class="ficha-top">' + media + '<div style="min-width:0"><h2>' + esc(rec.nombre) + '</h2><div class="ficha-sub"><span class="dot"></span><span>' + sub + '</span>' +
      (rec.custom ? '<span class="badge acc">Mía</span>' : '') + (c.bean ? '<span class="badge">' + esc(c.bean.nombre) + '</span>' : '') + '</div></div></div>';
    if (rec.perfil) h += '<p class="perfil"><b>En taza:</b> ' + esc(rec.perfil) + (rec.ideal ? '<br><b>Ideal para:</b> ' + esc(rec.ideal) : '') + '</p>';
    h += brujula(c);

    h += '<div class="nums">';
    h += '<div class="num big"><span class="v">' + esc(r.settingMain) + '<small>' + esc(r.unidad) + (r.settingExtra ? ' · ' + esc(r.settingExtra) : '') + '</small></span><span class="k">Molienda en ' + esc(r.grinder.nombre) + '</span><span class="r">' + esc(r.nivel.nombre) + ' · ' + esc(r.nivel.desc.toLowerCase()) + '</span>' +
      '<span class="r">' + (r.rango ? 'Rango ' + esc(r.cat.nombre) + ': ' + esc(r.rango[0]) + ' a ' + esc(r.rango[1]) + ' ' + esc(r.unidad) : 'Fuera del rango recomendado de tu molino') + '</span></div>';
    h += '<div class="num"><span class="v">' + num(r.dosis, 1) + '<small>g</small></span><span class="k">Café molido</span></div>';
    h += '<div class="num"><span class="v">' + esc(r.agua) + '<small>' + u + '</small></span><span class="k">' + esc(m.aguaLabel) + '</span>' + (rec.metodo === 'moka' ? '<span class="r">Hasta debajo de la válvula</span>' : '') + (r.hielo ? '<span class="r">Caliente; más el hielo</span>' : '') + '</div>';
    if (r.hielo) h += '<div class="num"><span class="v">' + esc(r.hielo) + '<small>g</small></span><span class="k">Hielo en la jarra</span><span class="r">' + Math.round(rec.hielo * 100) + ' % del agua total</span></div>';
    if (r.tonica) h += '<div class="num"><span class="v">' + esc(r.tonica.ml) + '<small>ml</small></span><span class="k">Tónica por vaso</span><span class="r">' + esc(r.tonica.base) + ' ml de café encima' + (r.tonica.vasos > 1 ? ' · ' + esc(r.tonica.vasos) + ' vasos' : '') + '</span></div>';
    h += '<div class="num"><span class="v">' + ratioTxt + '</span><span class="k">Relación café : agua</span><span class="r">' + num(1000 / r.ratio, 0) + ' g por litro</span></div>';
    h += '<div class="num"><span class="v">' + (r.temp != null ? esc(r.temp) + '<small>°C</small>' : '<small style="margin:0;font-size:18px">Agua fría</small>') + '</span><span class="k">Temperatura</span>' + (r.temp != null && r.temp >= 93 ? '<span class="r">Hierve, espera ' + (r.temp >= 98 ? '15 s' : r.temp >= 96 ? '1 min' : '1,5 a 2 min') + '</span>' : '') + '</div>';
    h += '<div class="num"><span class="v ' + (r.largo ? '' : '') + '">' + C.duracion(r.total) + '</span><span class="k">' + (r.largo ? 'Tiempo de remojo' : 'Tiempo total') + '</span>' + (r.rinde ? '<span class="r">Rinde unos ' + esc(r.rinde) + ' ml</span>' : '') + '</div>';
    h += '</div>';

    const inv = C.inventario(c.bean, r.dosis);
    if (inv && inv.gramos < r.dosis) h += '<div class="callout warn">Te quedan ' + esc(C.num(inv.gramos, 0)) + ' g de ' + esc(c.bean.nombre) + ': no alcanza para ' + esc(C.num(r.dosis, 1)) + ' g.</div>';
    r.avisos.forEach((a) => { h += '<div class="callout warn">' + esc(a) + '</div>'; });

    const ch = C.chart(r);
    if (ch) h += '<div><div class="label" style="margin-bottom:6px">' + (rec.metodo === 'espresso' ? 'Salida acumulada' : 'Agua acumulada en la balanza') + '</div><div class="chart-wrap">' + ch + '</div></div>';

    h += '<div><h3 style="margin-bottom:8px">Paso a paso</h3><ol class="pasos">';
    r.pasos.forEach((p) => {
      const soft = p.kind !== 'pour' ? ' soft' : '';
      h += '<li class="' + soft.trim() + '"><span class="p-t">' + (r.largo && p.t >= 3600 ? C.duracion(p.t) : C.mmss(p.t)) + '</span><span class="p-txt">' + esc(p.kind === 'pour' ? p.titulo : p.text) + (p.kind === 'pour' && p.detalle ? '<span class="p-d">' + esc(p.detalle) + '</span>' : '') + '</span><span class="p-g">' + (p.kind === 'pour' ? (p.total + ' ' + u) : '') + '</span></li>';
    });
    h += '</ol></div>';

    h += '<div><h3 style="margin-bottom:8px">Preparación</h3><div class="panel"><ul class="lista">' + r.prep.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div></div>';

    const tips = (rec.tips || []).concat(r.notas);
    if (tips.length) h += '<div><h3 style="margin-bottom:8px">Consejos</h3><div class="panel"><ul class="lista">' + tips.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div></div>';

    /* Ajustes según taza, con unidades del molino */
    const n = C.notch(r.grinder, r.um);
    const nTxt = num(n, 2) + ' ' + (C.unitBase(r.grinder) === 'clics' ? (n === 1 ? 'clic' : 'clics') : (n === 1 ? 'punto' : 'puntos'));
    h += '<div><h3 style="margin-bottom:8px">Ajusta según la taza</h3><div class="ajustes">' +
      '<div><b>Ácida o aguda</b><span>Muele ' + nTxt + ' más fino' + (r.temp != null ? ' o sube 1 °C el agua' : ' o agrega 2 horas') + '.</span></div>' +
      '<div><b>Amarga o seca</b><span>Muele ' + nTxt + ' más grueso' + (r.temp != null ? ' o baja 1 a 2 °C el agua' : ' o saca el café antes') + '.</span></div>' +
      '<div><b>Aguada o vacía</b><span>Agrega unos ' + Math.max(5, Math.round(r.agua * 0.05 / 5) * 5) + ' g de café por el mismo ' + (rec.metodo === 'espresso' ? 'rendimiento' : 'agua') + ' o muele más fino.</span></div>' +
      '<div><b>Muy fuerte o pesada</b><span>Agrega ' + Math.max(10, Math.round(r.agua * 0.05 / 5) * 5) + ' g de agua o muele más grueso.</span></div>' +
      '</div><p class="hint" style="margin-top:8px">Cambia una sola variable por intento y anótalo en la bitácora.</p></div>';

    if (rec.fuente) {
      h += '<div class="fuente">Fuente: ' + (rec.fuente.url ? '<a href="' + esc(rec.fuente.url) + '" target="_blank" rel="noopener">' + esc(rec.fuente.txt) + '</a>' : esc(rec.fuente.txt)) + '. Los valores son un punto de partida: cada molino y cada café se desvían un poco.</div>';
    }
    h += '<div><button class="btn ghost sm" data-act="customize">Duplicar y editar como mi receta</button></div>';
    h += '</section>';
    return h;
  }

  /* ---------- Render ---------- */
  function setupHtml(c, r) {
    const st = S();
    const cant = c.rec.metodo === 'moka' ? 'Cantidad (según tu moka)' : 'Cantidad';
    return '<div class="stack">' +
      '<div><div class="sec-head"><span class="label">1 · Método</span></div>' + methodTiles(st.session.metodo) + '<p class="hint">' + esc(C.method(st.session.metodo).desc) + '</p></div>' +
      '<div><div class="sec-head"><span class="label">2 · Receta</span></div><div class="stack-s">' + recipeList(st.session.metodo, c.rec.id) + '</div></div>' +
      '<div><div class="sec-head"><span class="label">3 · Tu equipo</span></div><div class="stack-s">' + grinderRow(c) + beanRow(c) + '</div></div>' +
      '<div><div class="sec-head"><span class="label">4 · ' + cant + '</span></div><div id="dose-block">' + doseBlock(c, r) + '</div></div>' +
      '<div><div class="sec-head"><span class="label">5 · Sabor</span></div><div id="tunes">' + tunes(c.tune) + '</div></div>' +
      '</div>';
  }

  function activeBanner() {
    const a = S().active;
    if (!a) return '';
    const left = C.brewMode.remaining();
    return '<div class="banner" style="margin-bottom:16px"><div><span style="font-size:12.5px;opacity:.85">Preparación en curso</span><b>' + esc(a.titulo) + '</b>' + (left != null ? '<span style="font-size:13px;opacity:.9">' + (left > 0 ? 'Quedan ' + C.duracion(left) : 'Terminó el tiempo') + '</span>' : '') + '</div><button class="btn" data-act="resume">Abrir</button></div>';
  }

  function ctaHtml(r) {
    const u = r.rec.metodo === 'coldbrew' ? 'ml' : 'g';
    return '<div class="cta-in"><div class="cta-col"><div class="cta-sum" aria-live="polite"><span><b>' + esc(r.settingMain) + '</b> ' + esc(r.unidad) + '</span><span><b>' + num(r.dosis, 1) + '</b> g</span><span><b>' + esc(r.agua) + '</b> ' + u + '</span>' + (r.temp != null ? '<span><b>' + esc(r.temp) + '</b> °C</span>' : '') + '</div>' +
      '<button class="btn" data-act="start">' + C.icon('play').replace('<svg', '<svg width="20" height="20" fill="currentColor"') + 'Iniciar preparación · ' + esc(r.rec.metodo === 'coldbrew' ? C.duracion(r.total) : C.mmss(r.total)) + '</button></div></div>';
  }

  function render() {
    const view = C.$('#view');
    const c = C.current();
    const r = C.currentResult();
    C.applyAccent(c.bean);
    view.innerHTML =
      '<div class="view-head"><div><span class="eyebrow">' + esc(C.method(c.rec.metodo).nombre) + ' · ' + esc(c.grinder.nombre) + '</span><h1>Preparar</h1></div></div>' +
      '<div id="banner">' + activeBanner() + '</div>' +
      '<div class="prep-grid"><div class="setup" id="setup">' + setupHtml(c, r) + '</div><div id="ficha-wrap">' + ficha(c, r) + '</div></div>';
    const cta = C.$('#cta');
    cta.hidden = false;
    cta.innerHTML = ctaHtml(r);
  }

  function restoreFocus(k) {
    if (!k) return;
    const el = C.$('[data-k="' + k + '"]');
    if (el) el.focus({ preventScroll: true });
  }

  /* Actualiza solo lo necesario */
  function refresh(opts) {
    opts = opts || {};
    const c = C.current();
    const r = C.currentResult();
    const key = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
    C.applyAccent(c.bean);
    if (opts.setup) C.$('#setup').innerHTML = setupHtml(c, r);
    else {
      C.$('#dose-block').innerHTML = doseBlock(c, r);
      C.$('#tunes').innerHTML = tunes(c.tune);
    }
    C.$('#ficha-wrap').innerHTML = ficha(c, r);
    C.$('#cta').innerHTML = ctaHtml(r);
    C.$('.view-head .eyebrow').textContent = C.method(c.rec.metodo).nombre + ' · ' + c.grinder.nombre;
    restoreFocus(key);
  }

  /* ---------- Acciones ---------- */
  function setDose(v, silent) {
    const st = S();
    const c = C.current();
    const m = C.method(c.rec.metodo);
    v = Math.min(m.dosis.max, Math.max(m.dosis.min, Math.round(v * 10) / 10));
    st.session.dosis = v;
    C.store.save();
    if (!silent) refresh();
  }

  /* Lista de molinos agrupada (la usan Preparar y Equipo). Muestra unidad, alcance y confianza de la tabla. */
  C.grinderPickerHtml = (sel) => {
    const groups = [['manual', 'Manuales'], ['electrico', 'Eléctricos'], ['otro', 'Otros']];
    let body = '';
    groups.forEach(([t, nombre]) => {
      const list = C.GRINDERS.filter((g) => g.tipo === t);
      if (!list.length) return;
      body += '<div class="group-title">' + nombre + '</div><div class="stack-s">' + list.map((g) => {
        const alcance = C.grinderRange(g, 'espresso') ? 'de espresso a prensa' : 'solo filtro e inmersión';
        return '<button class="opt" data-id="' + esc(g.id) + '" aria-pressed="' + (g.id === sel) + '"><span class="opt-name">' + esc(g.nombre) + '</span><div class="opt-sub">' + esc(g.unidad) + ' · ' + alcance + ' · tabla ' + (g.confianza === 'media' ? 'razonable' : 'aproximada') + '</div></button>';
      }).join('') + '</div>';
    });
    return body + '<p class="hint" style="margin-top:16px">Los valores son puntos de partida. Con tu primer café, ajusta en <b>Equipo → Mi ajuste</b> y se corrige para siempre.</p>';
  };

  function pickGrinder() {
    const st = S();
    const sel = st.settings.grinder;
    C.sheet.open({
      title: 'Elige tu molino', body: C.grinderPickerHtml(sel),
      onMount(s) {
        s.el.addEventListener('click', (e) => {
          const b = e.target.closest('.opt[data-id]');
          if (!b) return;
          st.settings.grinder = b.dataset.id;
          C.store.save();
          s.close();
          refresh({ setup: true });
        });
      }
    });
  }

  function pickBean() {
    const st = S();
    function html() {
      let body = '<div class="stack-s"><button class="opt" data-id="" aria-pressed="' + (!st.session.bean) + '"><span class="opt-name">Sin especificar</span><div class="opt-sub">Usa los valores de la receta tal cual</div></button>';
      st.beans.forEach((b) => {
        const inv = C.inventario(b, C.current().dosis);
        body += '<button class="opt" data-id="' + esc(b.id) + '" aria-pressed="' + (b.id === st.session.bean) + '"><div style="display:flex;gap:12px;align-items:center">' + beanThumb(b) + '<div style="min-width:0"><span class="opt-name">' + esc(b.nombre) + '</span><div class="opt-sub">' + esc([b.tostador, b.notas].filter(Boolean).join(' · ')) + '</div>' +
          (C.frescura(b) || inv ? '<div class="opt-sub bean-meta">' + frescuraBadge(b) + (inv ? '<span>' + esc(C.inventarioTxt(inv)) + '</span>' : '') + '</div>' : '') + '</div></div></button>';
      });
      return body + '</div>';
    }
    C.sheet.open({
      title: '¿Qué café vas a preparar?', body: html(),
      foot: '<button class="btn soft" data-new>+ Agregar un café</button>',
      onMount(s) {
        s.el.addEventListener('click', (e) => {
          if (e.target.closest('[data-new]')) {
            s.close();
            C.editBean(null, (bean) => { st.session.bean = bean.id; C.store.save(); refresh({ setup: true }); });
            return;
          }
          const b = e.target.closest('.opt[data-id]');
          if (!b) return;
          st.session.bean = b.dataset.id;
          C.store.save();
          s.close();
          refresh({ setup: true });
        });
      }
    });
  }

  function onClick(e) {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const st = S();
    const act = t.dataset.act;
    if (act === 'method') {
      st.session.metodo = t.dataset.id;
      st.session.receta = '';
      st.session.dosis = null;
      showAll = false;
      C.store.sanitize(); C.store.save();
      refresh({ setup: true });
      const tile = C.$('.tile[aria-pressed="true"]');
      if (tile) tile.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    } else if (act === 'recipe') {
      st.session.receta = t.dataset.id;
      C.store.save();
      refresh({ setup: true });
    } else if (act === 'fav') {
      C.toggleFav(t.dataset.id);
      refresh({ setup: true });
    } else if (act === 'toggle-all') {
      showAll = !showAll;
      refresh({ setup: true });
    } else if (act === 'new-recipe') {
      C.editRecipe(null, { metodo: st.session.metodo }, (rec) => { st.session.metodo = rec.metodo; st.session.receta = rec.id; st.session.dosis = null; refresh({ setup: true }); });
    } else if (act === 'customize') {
      const c = C.current();
      C.editRecipe(null, { from: c.rec, dosis: c.dosis }, (rec) => { st.session.metodo = rec.metodo; st.session.receta = rec.id; refresh({ setup: true }); C.toast('Receta guardada en "Mías"'); });
    } else if (act === 'pick-grinder') pickGrinder();
    else if (act === 'pick-bean') pickBean();
    else if (act === 'dose-mode') {
      st.session.modo = t.dataset.v; C.store.save(); refresh();
    } else if (act === 'dose-step') {
      const c = C.current(), r = C.currentResult();
      const m = C.method(c.rec.metodo);
      const dir = Number(t.dataset.v);
      if (st.session.modo === 'agua') {
        const step = c.rec.metodo === 'espresso' ? 1 : 10;
        setDose(Math.max(1, (r.agua + dir * step)) / r.ratioAgua);
      } else setDose(c.dosis + dir * m.dosis.paso);
    } else if (act === 'preset') {
      setDose(Number(t.dataset.v));
    } else if (act === 'tune') {
      st.session.tune = t.dataset.id; C.store.save(); refresh();
    } else if (act === 'start') {
      C.brewMode.start(C.currentResult());
    } else if (act === 'resume') {
      C.brewMode.resume();
    }
  }

  function onChange(e) {
    if (e.target.id !== 'dose-input') return;
    const st = S();
    let v = parseFloat(String(e.target.value).replace(',', '.'));
    if (!isFinite(v) || v <= 0) { refresh(); return; }
    if (st.session.modo === 'agua') {
      const r = C.currentResult();
      v = v / r.ratioAgua;
    }
    setDose(v);
  }

  C.views = C.views || {};
  C.views.preparar = {
    render,
    refresh,
    click: onClick,
    change: onChange,
    keydown(e) { if (e.key === 'Enter' && e.target.id === 'dose-input') e.target.blur(); },
    unmount() { C.$('#cta').hidden = true; }
  };
  C.refreshPreparar = refresh;
})();
