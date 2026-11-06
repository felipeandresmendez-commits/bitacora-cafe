/* Vista Preparar: elegir método, receta, molino, café y cantidad → ficha calculada + botón para iniciar. */
(function () {
  const C = window.Cafe;
  const { esc, num } = C;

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
        '<button class="tile" data-act="method" data-id="' + esc(m.id) + '" data-k="m-' + esc(m.id) + '" aria-pressed="' + (m.id === sel) + '" title="' + esc(m.familia) + '">' + esc(m.nombre) + '</button>'
      ).join('') + '</div>';
  }

  /* Recetas del método, en el orden de preferencia (favoritas, mías, populares, resto) */
  function recipesFor(metodo) {
    const st = S();
    const rank = (r) => (st.favorites.includes(r.id) ? 0 : r.custom ? 1 : r.popular ? 2 : 3);
    return C.allRecipes(st).filter((r) => r.metodo === metodo)
      .map((r, i) => ({ r, i })).sort((x, y) => rank(x.r) - rank(y.r) || x.i - y.i).map((x) => x.r);
  }
  function recipeRow(c) {
    const rec = c.rec;
    const sub = [rec.autor, '1:' + num(rec.ratio, 1), C.duracion(rec.fin)].filter(Boolean).join(' · ');
    return '<button class="row-btn" data-act="pick-recipe" data-k="recipe"><span class="row-ico" aria-hidden="true">' + C.icon('book') + '</span><div class="r-body"><span class="r-v">' + esc(rec.nombre) + '</span><span class="r-s">' + esc(sub) + '</span></div><span class="chev" aria-hidden="true">' + C.icon('chev') + '</span></button>';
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
      '<button type="button" data-act="dose-step" data-v="-1" aria-label="Menos">' + C.icon('minus') + '</button>' +
      '<input id="dose-input" type="number" inputmode="decimal" step="' + step + '" value="' + num(val, 1) + '" aria-label="' + (modo === 'agua' ? 'Cantidad de agua' : 'Gramos de café') + '">' +
      '<button type="button" data-act="dose-step" data-v="1" aria-label="Más">' + C.icon('plus') + '</button></div>' +
      '<div class="dose-water" id="dose-sum">' + doseSum(c, r, modo) + '</div></div>' +
      '<div class="chips" id="presets">' + presets + '</div></div>';
  }
  function doseSum(c, r, modo) {
    const u = waterUnit(c.rec);
    return modo === 'agua'
      ? '<b>' + num(c.dosis, 1) + '</b><small>g café</small>'
      : '<b>' + esc(r.agua) + '</b><small>' + u + ' ' + (c.rec.metodo === 'espresso' ? 'salida' : 'agua') + '</small>';
  }

  function grinderRow(c) {
    const g = c.grinder;
    const off = c.offset ? ' · ajuste ' + (c.offset > 0 ? '+' : '') + num(c.offset, 2) : '';
    return '<button class="row-btn" data-act="pick-grinder" data-k="grinder"><span class="row-ico" aria-hidden="true">' + C.icon('grinder') + '</span><div class="r-body"><span class="r-v">' + esc(g.nombre) + '</span><span class="r-s">' + esc(g.unidad) + off + '</span></div><span class="chev" aria-hidden="true">' + C.icon('chev') + '</span></button>';
  }
  function beanRow(c) {
    const b = c.bean;
    if (!b) return '<button class="row-btn" data-act="pick-bean" data-k="bean"><span class="row-ico" aria-hidden="true">' + C.icon('bean') + '</span><div class="r-body"><span class="r-v">Elegir café</span><span class="r-s">Ajusta según tueste y frescura</span></div><span class="chev" aria-hidden="true">' + C.icon('chev') + '</span></button>';
    const proc = C.procesoDe(b);
    const sub = [C.ROASTS[b.tueste] ? 'Tueste ' + C.ROASTS[b.tueste].nombre.toLowerCase() : '', proc.id !== 'lavado' ? proc.nombre.toLowerCase() : ''].filter(Boolean).join(' · ');
    const inv = C.inventario(b, c.dosis);
    return '<button class="row-btn" data-act="pick-bean" data-k="bean">' + beanThumb(b) + '<div class="r-body"><span class="r-v">' + esc(b.nombre) + '</span><span class="r-s">' + esc(sub || b.tostador || '') + '</span>' +
      (C.frescura(b) || inv ? '<span class="r-s bean-meta">' + frescuraBadge(b) + (inv ? '<span>' + esc(C.inventarioTxt(inv)) + '</span>' : '') + '</span>' : '') +
      '</div><span class="chev" aria-hidden="true">' + C.icon('chev') + '</span></button>';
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
    return '<div class="callout brujula">' + C.icon('compass') + '<div><b>Última taza: ' + esc(d ? d.nombre.toLowerCase() : '') + '</b><span>' + esc(b.consejo || C.consejoPara(b.diagnostico, b)) + '</span></div></div>';
  }
  function beanThumb(b) {
    return b.foto ? '<img class="thumb" src="' + esc(b.foto) + '" alt="">' : '<span class="thumb thumb-dot"><span class="dot" style="--c:' + esc(C.beanColor(b)) + '"></span></span>';
  }
  C.beanThumb = beanThumb;

  function tunes(sel) {
    return '<div class="seg wrap tunes" role="group" aria-label="Ajuste de sabor">' +
      C.TUNES.map((t) => '<button data-act="tune" data-id="' + esc(t.id) + '" data-k="t-' + esc(t.id) + '" aria-pressed="' + (t.id === sel) + '" title="' + esc(t.resumen) + '">' + esc(t.corto) + '</button>').join('') + '</div>';
  }

  /* ---------- Ficha ---------- */
  /* Anillo de vertidos: marcas en el % acumulado de cada vertido (versión pequeña del anillo del cronómetro) */
  function pourRing(r) {
    const pours = r.pasos.filter((p) => p.kind === 'pour' && r.agua > 0 && p.total < r.agua);
    const R = 15;
    const ticks = pours.map((p) => {
      const a = (Math.min(1, p.total / r.agua) * 360 - 90) * Math.PI / 180;
      const x1 = 18 + (R - 3.5) * Math.cos(a), y1 = 18 + (R - 3.5) * Math.sin(a), x2 = 18 + (R + 3.5) * Math.cos(a), y2 = 18 + (R + 3.5) * Math.sin(a);
      return '<line x1="' + x1.toFixed(2) + '" y1="' + y1.toFixed(2) + '" x2="' + x2.toFixed(2) + '" y2="' + y2.toFixed(2) + '"/>';
    }).join('');
    return '<svg class="mini-ring" viewBox="0 0 36 36" aria-hidden="true"><circle class="trk" cx="18" cy="18" r="' + R + '"/><g class="ticks">' + ticks + '</g></svg>';
  }

  function ficha(c, r) {
    const rec = c.rec, m = r.metodo, u = waterUnit(rec);
    const ratioTxt = '1:' + num(r.ratio, 1);
    const sub = [m.nombre, rec.autor].filter(Boolean).map(esc).join(' · ');
    let h = '<section class="ficha" aria-live="polite" aria-label="Receta calculada">';
    h += '<header class="ficha-top"><h2>' + esc(rec.nombre) + '</h2><p class="ficha-sub">' + sub + (rec.custom ? ' · <span class="tag-acc">Mía</span>' : '') + '</p></header>';

    /* Cifras clave: molienda arriba; café, agua, °C y tiempo en 2×2 */
    h += '<div class="nums">';
    h += '<div class="num big"><span class="k">' + C.icon('grinder') + 'Molienda</span><span class="v">' + esc(r.settingMain) + '<small>' + esc(r.unidad) + '</small></span>' +
      (r.settingExtra ? '<span class="r">' + esc(r.settingExtra) + '</span>' : '') +
      '<span class="r">' + (r.rango ? 'Rango ' + esc(r.cat.nombre) + ': ' + esc(r.rango[0]) + ' a ' + esc(r.rango[1]) + ' ' + esc(r.unidad) : 'Fuera del rango recomendado de tu molino') + '</span></div>';
    h += '<div class="num"><span class="k">Café</span><span class="v">' + num(r.dosis, 1) + '<small>g</small></span></div>';
    h += '<div class="num"><span class="k">' + esc(m.aguaLabel) + '</span><span class="v">' + esc(r.agua) + '<small>' + u + '</small></span><span class="r">' + esc(ratioTxt) + (r.hielo ? ' · caliente' : '') + '</span></div>';
    h += '<div class="num"><span class="k">Temperatura</span><span class="v">' + (r.temp != null ? esc(r.temp) + '<small>°C</small>' : '<small class="solo">Fría</small>') + '</span></div>';
    h += '<div class="num num-time"><span class="k">' + (r.largo ? 'Remojo' : 'Tiempo') + '</span><span class="v">' + C.duracion(r.total) + '</span>' + (r.largo ? '' : pourRing(r)) + '</div>';
    if (r.hielo) h += '<div class="num"><span class="k">Hielo en la jarra</span><span class="v">' + esc(r.hielo) + '<small>g</small></span><span class="r">' + Math.round(rec.hielo * 100) + ' % del agua</span></div>';
    if (r.tonica) h += '<div class="num"><span class="k">Tónica por vaso</span><span class="v">' + esc(r.tonica.ml) + '<small>ml</small></span><span class="r">' + esc(r.tonica.base) + ' ml de café' + (r.tonica.vasos > 1 ? ' · ' + esc(r.tonica.vasos) + ' vasos' : '') + '</span></div>';
    if (r.rinde) h += '<div class="num"><span class="k">Rinde</span><span class="v">' + esc(r.rinde) + '<small>ml</small></span></div>';
    h += '</div>';

    h += brujula(c);
    const inv = C.inventario(c.bean, r.dosis);
    if (inv && inv.gramos < r.dosis) h += '<div class="callout warn">' + C.icon('alert') + '<div>Te quedan ' + esc(C.num(inv.gramos, 0)) + ' g de ' + esc(c.bean.nombre) + ': no alcanza para ' + esc(C.num(r.dosis, 1)) + ' g.</div></div>';
    r.avisos.forEach((a) => { h += '<div class="callout warn">' + C.icon('alert') + '<div>' + esc(a) + '</div></div>'; });

    /* Pasos: tiempo · acción · balanza */
    h += '<ol class="pasos" aria-label="Paso a paso">';
    r.pasos.forEach((p) => {
      const soft = p.kind !== 'pour' ? ' soft' : '';
      h += '<li class="' + soft.trim() + '"><span class="p-t">' + (r.largo && p.t >= 3600 ? C.duracion(p.t) : C.mmss(p.t)) + '</span><span class="p-txt">' + esc(p.kind === 'pour' ? p.titulo : p.text) + (p.kind === 'pour' && p.detalle ? '<span class="p-d">' + esc(p.detalle) + '</span>' : '') + '</span><span class="p-g">' + (p.kind === 'pour' ? (esc(p.total) + ' ' + u) : '') + '</span></li>';
    });
    h += '</ol>';

    /* Todo lo explicativo, plegado a un toque */
    const n = C.notch(r.grinder, r.um);
    const nTxt = num(n, 2) + ' ' + C.unitWord(r.grinder, n);
    const tips = (rec.tips || []).concat(r.notas);
    const ch = C.chart(r);
    let more = '';
    if (rec.perfil) more += '<div class="more-sec"><h4>En taza</h4><p class="perfil">' + esc(rec.perfil) + (rec.ideal ? '<br><b>Ideal para:</b> ' + esc(rec.ideal) : '') + '</p></div>';
    more += '<div class="more-sec"><h4>Preparación</h4><ul class="lista">' + r.prep.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>';
    if (tips.length) more += '<div class="more-sec"><h4>Consejos</h4><ul class="lista">' + tips.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>';
    more += '<div class="more-sec"><h4>Ajusta según la taza</h4><div class="ajustes">' +
      '<div><b>Ácida</b><span>' + esc(nTxt) + ' más fino' + (r.temp != null ? ' o +1 °C' : ' o +2 h') + '</span></div>' +
      '<div><b>Amarga</b><span>' + esc(nTxt) + ' más grueso' + (r.temp != null ? ' o −1 a 2 °C' : ' o filtra antes') + '</span></div>' +
      '<div><b>Aguada</b><span>+' + Math.max(5, Math.round(r.agua * 0.05 / 5) * 5) + ' g de café o más fino</span></div>' +
      '<div><b>Muy fuerte</b><span>+' + Math.max(10, Math.round(r.agua * 0.05 / 5) * 5) + ' g de agua o más grueso</span></div></div></div>';
    if (ch) more += '<div class="more-sec"><h4>' + (rec.metodo === 'espresso' ? 'Salida acumulada' : 'Agua en la balanza') + '</h4><div class="chart-wrap">' + ch + '</div></div>';
    more += '<div class="more-sec"><h4>Nivel</h4><p class="perfil">' + esc(r.nivel.nombre) + ' · ' + esc(r.nivel.desc.toLowerCase()) + '. Perfil ' + esc(C.tune(c.tune).nombre.toLowerCase()) + ': ' + esc(C.tune(c.tune).resumen) + '</p></div>';
    if (rec.fuente) more += '<p class="fuente">Fuente: ' + (rec.fuente.url ? '<a href="' + esc(rec.fuente.url) + '" target="_blank" rel="noopener">' + esc(rec.fuente.txt) + '</a>' : esc(rec.fuente.txt)) + '</p>';
    h += C.detalles('Detalles', more);
    h += '<button class="btn ghost sm" data-act="customize">' + C.icon('copy') + 'Duplicar y editar</button>';
    h += '</section>';
    return h;
  }

  /* ---------- Render ---------- */
  function setupHtml(c) {
    const st = S();
    return '<div class="stack-s">' + methodTiles(st.session.metodo) +
      '<div class="list">' + recipeRow(c) + grinderRow(c) + beanRow(c) + '</div></div>';
  }
  function setup2Html(c, r) {
    const cant = c.rec.metodo === 'moka' ? 'Cantidad · según tu moka' : 'Cantidad';
    return '<div class="stack">' +
      '<section><h3 class="sec-title">' + cant + '</h3><div id="dose-block">' + doseBlock(c, r) + '</div></section>' +
      '<section><h3 class="sec-title">Sabor</h3><div id="tunes">' + tunes(c.tune) + '</div></section></div>';
  }

  function activeBanner() {
    const a = S().active;
    if (!a) return '';
    const left = C.brewMode.remaining();
    return '<div class="banner"><div><b>' + esc(a.titulo) + '</b>' + (left != null ? '<span>' + (left > 0 ? 'Quedan ' + esc(C.duracion(left)) : 'Terminó el tiempo') + '</span>' : '<span>Lista para empezar</span>') + '</div><button class="btn" data-act="resume">Abrir</button></div>';
  }

  function ctaHtml(r) {
    const u = r.rec.metodo === 'coldbrew' ? 'ml' : 'g';
    return '<div class="cta-in"><div class="cta-sum" aria-live="polite"><span><b>' + esc(r.settingMain) + '</b> ' + esc(r.unidad) + '</span><span><b>' + num(r.dosis, 1) + '</b> g</span><span><b>' + esc(r.agua) + '</b> ' + u + '</span>' + (r.temp != null ? '<span><b>' + esc(r.temp) + '</b> °C</span>' : '') + '</div>' +
      '<button class="btn btn-cta" data-act="start">' + C.icon('play') + 'Iniciar · ' + esc(r.rec.metodo === 'coldbrew' ? C.duracion(r.total) : C.mmss(r.total)) + '</button></div>';
  }

  function render() {
    const view = C.$('#view');
    const c = C.current();
    const r = C.currentResult();
    C.applyAccent(c.bean);
    view.innerHTML =
      '<div class="view-head"><div><h1>Preparar</h1></div></div>' +
      '<div id="banner">' + activeBanner() + '</div>' +
      '<div class="prep-grid"><div class="setup" id="setup">' + setupHtml(c) + '</div><div id="ficha-wrap">' + ficha(c, r) + '</div><div class="setup-2" id="setup2">' + setup2Html(c, r) + '</div></div>';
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
    if (opts.setup) { C.$('#setup').innerHTML = setupHtml(c); C.$('#setup2').innerHTML = setup2Html(c, r); } else {
      C.$('#dose-block').innerHTML = doseBlock(c, r);
      C.$('#tunes').innerHTML = tunes(c.tune);
    }
    C.$('#ficha-wrap').innerHTML = ficha(c, r);
    C.$('#cta').innerHTML = ctaHtml(r);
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
      body += '<h3 class="group-title">' + nombre + '</h3><div class="list">' + list.map((g) => {
        const alcance = C.grinderRange(g, 'espresso') ? 'de espresso a prensa' : 'solo filtro e inmersión';
        return '<button class="opt" data-id="' + esc(g.id) + '" aria-pressed="' + (g.id === sel) + '"><span class="opt-name">' + esc(g.nombre) + '</span><div class="opt-sub">' + esc(g.unidad) + ' · ' + alcance + (g.confianza === 'media' ? '' : ' · aproximada') + '</div></button>';
      }).join('') + '</div>';
    });
    return body;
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

  /* Hoja de recetas del método: lista nativa con selección, favoritas y "Nueva receta" */
  function pickRecipe() {
    const st = S();
    const html = () => '<div class="list">' + recipesFor(st.session.metodo).map((r) => C.recipeCard(r, { selected: r.id === C.current().rec.id, act: 'recipe' })).join('') +
      '<button class="list-action" data-act="new-recipe">' + C.icon('plus') + 'Nueva receta</button></div>';
    C.sheet.open({
      title: C.method(st.session.metodo).nombre, body: html(),
      onMount(s) {
        s.el.addEventListener('click', (e) => {
          const t = e.target.closest('[data-act]');
          if (!t) return;
          const act = t.dataset.act;
          if (act === 'recipe') {
            st.session.receta = t.dataset.id; C.store.save(); s.close(); refresh({ setup: true });
          } else if (act === 'fav') {
            C.toggleFav(t.dataset.id); s.setBody(html());
          } else if (act === 'new-recipe') {
            s.close();
            C.editRecipe(null, { metodo: st.session.metodo }, (rec) => { st.session.metodo = rec.metodo; st.session.receta = rec.id; st.session.dosis = null; refresh({ setup: true }); });
          }
        });
      }
    });
  }

  function pickBean() {
    const st = S();
    function html() {
      let body = '<div class="list"><button class="opt" data-id="" aria-pressed="' + (!st.session.bean) + '"><span class="opt-name">Sin especificar</span><div class="opt-sub">Valores de la receta tal cual</div></button>';
      st.beans.forEach((b) => {
        const inv = C.inventario(b, C.current().dosis);
        body += '<button class="opt" data-id="' + esc(b.id) + '" aria-pressed="' + (b.id === st.session.bean) + '"><div style="display:flex;gap:12px;align-items:center">' + beanThumb(b) + '<div style="min-width:0"><span class="opt-name">' + esc(b.nombre) + '</span><div class="opt-sub">' + esc([b.tostador, b.notas].filter(Boolean).join(' · ')) + '</div>' +
          (C.frescura(b) || inv ? '<div class="opt-sub bean-meta">' + frescuraBadge(b) + (inv ? '<span>' + esc(C.inventarioTxt(inv)) + '</span>' : '') + '</div>' : '') + '</div></div></button>';
      });
      return body + '</div>';
    }
    C.sheet.open({
      title: '¿Qué café vas a preparar?', body: html(),
      foot: '<button class="btn soft" data-new>' + C.icon('plus') + 'Agregar café</button>',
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
      C.store.sanitize(); C.store.save();
      refresh({ setup: true });
      const tile = C.$('.tile[aria-pressed="true"]');
      if (tile) tile.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    } else if (act === 'pick-recipe') pickRecipe();
    else if (act === 'customize') {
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
