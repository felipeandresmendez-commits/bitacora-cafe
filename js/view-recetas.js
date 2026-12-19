/* Vista Recetas: biblioteca (populares + mías), detalle, favoritos y editor de recetas propias. */
(function () {
  const C = window.Cafe;
  const { esc, num } = C;
  const S = () => C.store.get();
  const ui = { q: '', filtro: 'todas', metodo: '' };

  /* ---------- Tarjeta compartida (Preparar y Recetas) ---------- */
  C.recipeCard = (rec, o) => {
    const st = S();
    const fav = st.favorites.includes(rec.id);
    const m = C.method(rec.metodo);
    const meta = ['1:' + num(rec.ratio, 1), rec.temp != null ? rec.temp + ' °C' : 'frío', C.duracion(rec.fin)];
    return '<div class="opt-wrap"><button class="opt" data-act="' + esc(o.act) + '" data-id="' + esc(rec.id) + '" aria-pressed="' + !!o.selected + '">' +
      '<div class="opt-top"><span class="opt-name">' + esc(rec.nombre) + '</span>' +
      (rec.custom ? '<span class="badge acc">Mía</span>' : '') + (o.showMethod ? '<span class="badge">' + esc(m.tag) + '</span>' : '') + '</div>' +
      '<div class="rmeta">' + meta.map((x) => '<span>' + esc(x) + '</span>').join('') + (rec.autor ? '<span class="who">' + esc(rec.autor) + '</span>' : '') + '</div></button>' +
      '<button class="fav" data-act="fav" data-id="' + esc(rec.id) + '" aria-pressed="' + fav + '" aria-label="' + (fav ? 'Quitar de favoritas' : 'Marcar como favorita') + '">' + C.icon(fav ? 'starFill' : 'star') + '</button></div>';
  };

  C.toggleFav = (id) => {
    const st = S();
    const i = st.favorites.indexOf(id);
    if (i >= 0) st.favorites.splice(i, 1); else st.favorites.push(id);
    C.store.save();
  };

  /* ---------- Lista ---------- */
  function filtered() {
    const st = S();
    const q = ui.q.trim().toLowerCase();
    return C.allRecipes(st).filter((r) => {
      if (ui.metodo && r.metodo !== ui.metodo) return false;
      if (ui.filtro === 'populares' && !r.popular) return false;
      if (ui.filtro === 'favoritas' && !st.favorites.includes(r.id)) return false;
      if (ui.filtro === 'mias' && !r.custom) return false;
      if (q && !(r.nombre + ' ' + (r.autor || '') + ' ' + (r.desc || '') + ' ' + C.method(r.metodo).nombre).toLowerCase().includes(q)) return false;
      return true;
    });
  }

  /* Bebidas (chai, jarabe de vainilla): se ven en "Todos" y en su propio chip; no son del filtro de favoritas ni "Mías" */
  function bebidasFiltradas() {
    if (ui.filtro === 'favoritas' || ui.filtro === 'mias') return [];
    if (ui.metodo && ui.metodo !== 'bebidas') return [];
    const q = ui.q.trim().toLowerCase();
    return C.BEBIDAS.filter((b) => {
      if (ui.filtro === 'populares' && !b.popular) return false;
      return !q || (b.nombre + ' ' + b.desc + ' ' + b.grupo + ' ' + b.ing.map((i) => i.n).join(' ')).toLowerCase().includes(q);
    });
  }

  function listHtml() {
    const bebidas = bebidasFiltradas();
    const list = ui.metodo === 'bebidas' ? [] : filtered();
    const bloqueBebidas = () => {
      let h = '';
      ['Chai latte', 'Con jarabe de vainilla'].forEach((g) => {
        const items = bebidas.filter((b) => b.grupo === g);
        if (items.length) h += '<section><h3 class="group-title">' + esc(g) + ' <span>' + items.length + '</span></h3><div class="list cards-grid">' + items.map(C.bebidaCard).join('') + '</div></section>';
      });
      return h;
    };
    if (ui.metodo === 'bebidas') {
      return bebidas.length ? '<div class="stack">' + bloqueBebidas() + '</div>' : '<div class="empty"><h3>Sin resultados</h3><p>Prueba con otra palabra o quita los filtros.</p></div>';
    }
    if (!list.length && !bebidas.length) {
      const msg = ui.filtro === 'mias'
        ? '<h3>Aún no tienes recetas propias</h3><p>Crea una desde cero o personaliza una popular: entra a una receta y toca "Duplicar y editar".</p>'
        : ui.filtro === 'favoritas'
          ? '<h3>Sin favoritas todavía</h3><p>Toca la estrella de una receta para tenerla a mano.</p>'
          : '<h3>Sin resultados</h3><p>Prueba con otra palabra o quita los filtros.</p>';
      return '<div class="empty">' + msg + '</div>';
    }
    let h = '';
    if (ui.metodo) {
      h += '<div class="list cards-grid">' + list.map((r) => C.recipeCard(r, { act: 'open' })).join('') + '</div>';
    } else {
      C.METHODS.forEach((m) => {
        const items = list.filter((r) => r.metodo === m.id);
        if (!items.length) return;
        h += '<section><h3 class="group-title">' + esc(m.nombre) + ' <span>' + items.length + '</span></h3><div class="list cards-grid">' + items.map((r) => C.recipeCard(r, { act: 'open' })).join('') + '</div></section>';
      });
    }
    return '<div class="stack">' + h + (ui.metodo ? '' : bloqueBebidas()) + '</div>';
  }

  function render() {
    const view = C.$('#view');
    C.applyAccent(null);
    const chips = '<button class="chip" data-act="mfiltro" data-id="" aria-pressed="' + (ui.metodo === '') + '">Todos</button>' +
      C.METHODS.map((m) => '<button class="chip" data-act="mfiltro" data-id="' + esc(m.id) + '" aria-pressed="' + (ui.metodo === m.id) + '">' + esc(m.tag) + '</button>').join('') +
      '<button class="chip" data-act="mfiltro" data-id="bebidas" aria-pressed="' + (ui.metodo === 'bebidas') + '">Bebidas</button>';
    const seg = [['todas', 'Todas'], ['populares', 'Populares'], ['favoritas', 'Favoritas'], ['mias', 'Mías']];
    view.innerHTML =
      '<div class="view-head"><div><h1>Recetas</h1><p class="subtitle">' + C.allRecipes(S()).length + ' en tu biblioteca</p></div><button class="icon-btn accent" data-act="new" aria-label="Nueva receta">' + C.icon('plus') + '</button></div>' +
      '<div class="stack">' +
      '<div class="stack-s">' +
      '<div class="search">' + C.icon('search') + '<input class="in" id="rq" type="search" placeholder="Buscar receta, autor o método" value="' + esc(ui.q) + '" aria-label="Buscar receta"></div>' +
      '<div class="seg" role="group" aria-label="Filtrar">' + seg.map(([id, n]) => '<button data-act="filtro" data-id="' + id + '" aria-pressed="' + (ui.filtro === id) + '">' + n + '</button>').join('') + '</div>' +
      '<div class="chips hscroll" role="group" aria-label="Método">' + chips + '</div></div>' +
      '<div id="rlist">' + listHtml() + '</div></div>';
  }

  /* ---------- Detalle ---------- */
  function detail(rec) {
    const st = S();
    const grinder = C.grinder(st.settings.grinder);
    const r = C.compute({ recipe: rec, dosis: rec.dosis, tune: 'equilibrado', grinder, offset: st.settings.offsets[grinder.id] || 0, bean: null });
    const u = rec.metodo === 'coldbrew' ? 'ml' : 'g';
    const fuente = rec.fuente ? (rec.fuente.url ? '<a href="' + esc(rec.fuente.url) + '" target="_blank" rel="noopener">' + esc(rec.fuente.txt) + '</a>' : esc(rec.fuente.txt)) : '';
    let body = '<div class="stack">' +
      '<div class="cata"><p class="cata-who">' + esc(C.method(rec.metodo).nombre) + (rec.autor ? ' · ' + esc(rec.autor) : '') + '</p>' +
      (rec.perfil ? '<dl><dt>En taza</dt><dd>' + esc(rec.perfil) + '</dd>' + (rec.ideal ? '<dt>Ideal para</dt><dd>' + esc(rec.ideal) + '</dd>' : '') + '</dl>' : '<p>' + esc(rec.desc || '') + '</p>') + '</div>' +
      '<div class="nums">' +
      '<div class="num big"><span class="k">' + C.icon('grinder') + esc(grinder.nombre) + '</span><span class="v">' + esc(r.settingMain) + '<small>' + esc(r.unidad) + '</small></span></div>' +
      '<div class="num"><span class="k">Café</span><span class="v">' + num(rec.dosis, 1) + '<small>g</small></span></div>' +
      '<div class="num"><span class="k">' + esc(C.method(rec.metodo).aguaLabel) + '</span><span class="v">' + esc(r.agua) + '<small>' + u + '</small></span><span class="r">1:' + num(rec.ratio, 1) + '</span></div>' +
      '<div class="num"><span class="k">Temperatura</span><span class="v">' + (rec.temp != null ? esc(rec.temp) + '<small>°C</small>' : '<small class="solo">Fría</small>') + '</span></div>' +
      '<div class="num"><span class="k">Tiempo</span><span class="v">' + C.duracion(rec.fin) + '</span></div></div>' +
      '<ol class="pasos" aria-label="Paso a paso">' +
      r.pasos.map((p) => '<li class="' + (p.kind !== 'pour' ? 'soft' : '') + '"><span class="p-t">' + (p.t >= 3600 ? C.duracion(p.t) : C.mmss(p.t)) + '</span><span class="p-txt">' + esc(p.kind === 'pour' ? p.titulo : p.text) + (p.kind === 'pour' && p.detalle ? '<span class="p-d">' + esc(p.detalle) + '</span>' : '') + (p.pat && C.PATRONES[p.pat] ? '<span class="p-pat" title="' + esc(C.PATRONES[p.pat].desc) + '">' + C.patron.icon(p.pat) + esc(C.PATRONES[p.pat].nombre) + '</span>' : '') + '</span><span class="p-g">' + (p.kind === 'pour' ? esc(p.total) + ' ' + u : '') + '</span></li>').join('') +
      '</ol>' +
      C.detalles('Detalles',
        (rec.desc ? '<div class="more-sec"><h4>Sobre la receta</h4><p class="perfil">' + esc(rec.desc) + '</p></div>' : '') +
        ((rec.tips && rec.tips.length) ? '<div class="more-sec"><h4>Consejos</h4><ul class="lista">' + rec.tips.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>' : '') +
        (fuente ? '<p class="fuente">Fuente: ' + fuente + '</p>' : '') +
        (rec.builtIn ? '<p class="fuente">Receta de la biblioteca oficial: no se puede borrar ni modificar. Duplícala para crear tu versión.</p>' : '')) + '</div>';
    const fav = st.favorites.includes(rec.id);
    const foot = rec.custom
      ? '<button class="btn ghost" data-d="edit">Editar</button><button class="btn" data-d="use">Usar receta</button>'
      : '<button class="btn ghost" data-d="copy">' + C.icon('copy') + 'Duplicar</button><button class="btn" data-d="use">Usar receta</button>';
    C.sheet.open({
      title: rec.nombre, full: true, body, foot,
      headExtra: '<button class="fav" data-d="fav" aria-pressed="' + fav + '" aria-label="Favorita">' + C.icon(fav ? 'starFill' : 'star') + '</button>',
      onMount(s) {
        s.el.addEventListener('click', (e) => {
          const b = e.target.closest('[data-d]');
          if (!b) return;
          const a = b.dataset.d;
          if (a === 'fav') {
            C.toggleFav(rec.id);
            const on = S().favorites.includes(rec.id);
            b.setAttribute('aria-pressed', on); b.innerHTML = C.icon(on ? 'starFill' : 'star');
            refreshList();
          } else if (a === 'use') {
            useRecipe(rec); s.close();
          } else if (a === 'copy') {
            s.close();
            C.editRecipe(null, { from: rec }, (nr) => { C.toast('Copia guardada en "Mías"'); refreshList(); });
          } else if (a === 'edit') {
            s.close();
            C.editRecipe(rec.id, {}, () => refreshList());
          }
        });
      }
    });
  }

  function useRecipe(rec) {
    const st = S();
    if (st.session.metodo !== rec.metodo) st.session.dosis = null;
    st.session.metodo = rec.metodo;
    st.session.receta = rec.id;
    C.store.save();
    C.go('preparar');
  }

  function refreshList() {
    const el = C.$('#rlist');
    if (el) el.innerHTML = listHtml();
  }

  /* ---------- Editor ---------- */
  const KINDS = [
    ['pour', 'Vertido'], ['swirl', 'Girar'], ['stir', 'Remover'], ['wait', 'Esperar / nota'], ['press', 'Presionar'], ['end', 'Fin']
  ];
  const parseT = (s) => {
    s = String(s).trim();
    if (!s) return NaN;
    if (s.includes(':')) {
      const [m, x] = s.split(':');
      return (parseInt(m, 10) || 0) * 60 + (parseInt(x, 10) || 0);
    }
    return Number(s.replace(',', '.'));
  };

  /* id: receta propia a editar | null para nueva. o: { metodo, from, dosis } */
  C.editRecipe = (id, o, onSaved) => {
    const st = S();
    if (id && !st.recipes.some((r) => r.id === id)) {
      /* Receta oficial (builtIn): se abre como duplicado, nunca sobre la original */
      o = Object.assign({}, o, { from: C.recipeById(st, id) });
      id = null;
    }
    let base;
    if (id) base = st.recipes.find((r) => r.id === id);
    else if (o.from) base = o.from;
    else base = C.RECIPES.find((r) => r.metodo === (o.metodo || 'v60') && r.popular) || C.RECIPES.find((r) => r.metodo === (o.metodo || 'v60')) || C.RECIPES[0];

    const dosisBase = o.dosis || base.dosis;
    const m = {
      nombre: id ? base.nombre : (o.from ? base.nombre + ' (mía)' : ''),
      metodo: base.metodo,
      dosis: dosisBase,
      ratio: Math.round(base.ratio * 100) / 100,
      hielo: base.hielo > 0 ? base.hielo : 0,
      tonica: base.tonica ? { base: base.tonica.base || null, factor: base.tonica.factor } : null,
      perfil: base.perfil || '',
      ideal: base.ideal || '',
      temp: base.temp,
      grind: base.grind,
      tips: (base.tips || []).join('\n'),
      desc: id ? base.desc : (o.from ? 'Basada en ' + base.nombre + (base.autor ? ' de ' + base.autor : '') + '.' : ''),
      steps: []
    };
    /* Agua que se vierte (la caliente): con hielo, una parte del agua total va como hielo en la jarra */
    const hotWater = () => Math.round(m.dosis * m.ratio) - Math.round(m.dosis * m.ratio * m.hielo);
    const water0 = hotWater;
    /* Los vertidos se editan en gramos acumulados, calculados con la dosis y relación de partida */
    const w0 = water0();
    m.steps = base.steps.map((s) => ({
      kind: s.kind, t: s.t, dur: s.dur, pat: s.pat,
      text: s.text && s.text.includes('{to}') ? '' : s.text || '',
      g: s.kind === 'pour' ? Math.round(s.to * w0) : 0
    }));

    const levelOptions = () => {
      const has = C.GRIND_LEVELS.some((l) => l.um === m.grind);
      return (has ? '' : '<option value="' + esc(m.grind) + '" selected>Personalizada (' + esc(m.grind) + ' µm)</option>') +
        C.GRIND_LEVELS.map((l) => '<option value="' + l.um + '"' + (l.um === m.grind ? ' selected' : '') + '>' + esc(l.nombre) + ' · ' + esc(l.desc.toLowerCase()) + '</option>').join('');
    };

    const stepRow = (s, i) => {
      const kinds = KINDS.map(([k, n]) => '<option value="' + k + '"' + (k === s.kind ? ' selected' : '') + '>' + n + '</option>').join('');
      return '<div class="step-row" data-i="' + i + '">' +
        '<select class="in" data-f="kind" aria-label="Tipo de paso">' + kinds + '</select>' +
        '<input class="in mono" data-f="t" value="' + C.mmss(s.t) + '" inputmode="numeric" aria-label="Minuto de inicio (m:ss)" placeholder="0:00">' +
        '<button class="icon-btn" type="button" data-del aria-label="Quitar paso">' + C.icon('close') + '</button>' +
        '<div class="full ' + (s.kind === 'pour' ? 'grid2' : '') + '">' +
        (s.kind === 'pour' ? '<div class="sfx" data-s="g acum."><input class="in mono" data-f="g" type="number" inputmode="decimal" value="' + esc(s.g) + '" aria-label="Agua acumulada en gramos" placeholder="0"></div>' : '') +
        '<input class="in" data-f="text" value="' + esc(s.text) + '" aria-label="Texto del paso" placeholder="' + (s.kind === 'pour' ? 'Nota (opcional)' : s.kind === 'end' ? 'Qué hacer al terminar' : 'Qué hacer') + '">' +
        '</div></div>';
    };
    const stepsHtml = () => m.steps.map(stepRow).join('');

    const form = () =>
      '<div class="stack">' +
      '<div id="errs"></div>' +
      '<div class="field"><label for="f-nombre">Nombre de la receta</label><input class="in" id="f-nombre" data-autofocus value="' + esc(m.nombre) + '" placeholder="Ej.: Mi V60 de domingo" maxlength="60"></div>' +
      '<div class="grid2"><div class="field"><label for="f-metodo">Método</label><select class="in" id="f-metodo">' + C.METHODS.map((x) => '<option value="' + x.id + '"' + (x.id === m.metodo ? ' selected' : '') + '>' + esc(x.nombre) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="f-dosis">Café base (g)</label><input class="in mono" id="f-dosis" type="number" inputmode="decimal" step="0.5" value="' + esc(m.dosis) + '"></div></div>' +
      '<div class="grid2"><div class="field"><label for="f-ratio">Relación 1 :</label><input class="in mono" id="f-ratio" type="number" inputmode="decimal" step="0.1" value="' + esc(m.ratio) + '"></div>' +
      '<div class="field"><label for="f-temp">Temperatura (°C)</label><input class="in mono" id="f-temp" type="number" inputmode="numeric" value="' + (m.temp != null ? esc(m.temp) : '') + '" ' + (m.temp == null ? 'disabled' : '') + '><label class="hint" style="display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-family:var(--font-body);font-size:13px"><input type="checkbox" id="f-fria" ' + (m.temp == null ? 'checked' : '') + '> Agua fría (sin temperatura)</label></div></div>' +
      '<div class="field"><label for="f-grind">Molienda</label><select class="in" id="f-grind">' + levelOptions() + '</select></div>' +
      '<div class="callout" id="f-total"></div>' +
      '<div><div class="sec-head"><span class="label">Pasos</span></div><div class="stack-s" id="steps">' + stepsHtml() + '</div><button class="btn ghost sm" type="button" data-add style="margin-top:10px">+ Agregar paso</button>' +
      '<p class="hint" style="margin-top:8px">En los vertidos escribe el <b>agua acumulada</b> (lo que marcará la balanza). Se escala sola cuando cambies la cantidad de café.</p></div>' +
      '<div class="field"><label for="f-desc">Descripción</label><input class="in" id="f-desc" value="' + esc(m.desc) + '" maxlength="140" placeholder="Para qué la usas (opcional)"></div>' +
      '<div class="field"><label for="f-tips">Consejos (uno por línea)</label><textarea class="in" id="f-tips" maxlength="6000" placeholder="Opcional">' + esc(m.tips) + '</textarea></div>' +
      (id ? '<button class="btn danger" type="button" data-delete-recipe>Eliminar esta receta</button>' : '') +
      '</div>';

    C.sheet.open({
      title: id ? 'Editar receta' : 'Nueva receta', full: true, body: form(),
      foot: '<button class="btn ghost" data-sheet-close>Cancelar</button><button class="btn" data-save>Guardar receta</button>',
      onMount(s) {
        const el = s.el;
        const total = () => {
          const w = hotWater();
          const u = m.metodo === 'coldbrew' ? 'ml' : 'g';
          const ice = Math.round(m.dosis * m.ratio) - w;
          C.$('#f-total', el).innerHTML = (ice ? 'Agua caliente: <b>' + w + ' ' + u + '</b> + ' + ice + ' g de hielo' : 'Agua total: <b>' + w + ' ' + u + '</b>') + ' con ' + num(m.dosis, 1) + ' g de café (1:' + num(m.ratio, 1) + ')';
          return w;
        };
        total();
        const sortSteps = () => m.steps.sort((a, b) => a.t - b.t);
        const redrawSteps = () => { C.$('#steps', el).innerHTML = stepsHtml(); };

        el.addEventListener('input', (e) => {
          const t = e.target;
          if (t.id === 'f-nombre') m.nombre = t.value;
          else if (t.id === 'f-dosis') { const v = parseFloat(t.value); if (v > 0) { const old = hotWater(); m.dosis = v; scaleSteps(old); total(); } }
          else if (t.id === 'f-ratio') { const v = parseFloat(t.value); if (v > 0) { const old = hotWater(); m.ratio = v; scaleSteps(old); total(); } }
          else if (t.id === 'f-temp') m.temp = parseInt(t.value, 10) || 0;
          else if (t.id === 'f-desc') m.desc = t.value;
          else if (t.id === 'f-tips') m.tips = t.value;
          else if (t.dataset.f) {
            const row = t.closest('.step-row');
            const stp = m.steps[Number(row.dataset.i)];
            const f = t.dataset.f;
            if (f === 'text') stp.text = t.value;
            else if (f === 'g') stp.g = Number(String(t.value).replace(',', '.')) || 0;
          }
        });
        /* Si cambian dosis o relación, los vertidos se escalan para conservar su porcentaje */
        function scaleSteps(oldWater) {
          const nw = hotWater();
          if (!oldWater) return;
          m.steps.forEach((s) => { if (s.kind === 'pour') s.g = Math.round((s.g / oldWater) * nw); });
          C.$$('.step-row', el).forEach((row) => {
            const stp = m.steps[Number(row.dataset.i)];
            const gi = C.$('[data-f="g"]', row);
            if (gi && stp) gi.value = stp.g;
          });
        }
        el.addEventListener('change', (e) => {
          const t = e.target;
          if (t.id === 'f-metodo') m.metodo = t.value;
          else if (t.id === 'f-grind') m.grind = Number(t.value);
          else if (t.id === 'f-fria') {
            const ti = C.$('#f-temp', el);
            ti.disabled = t.checked;
            if (t.checked) m.temp = null; else { m.temp = m.temp || 94; ti.value = m.temp; }
          } else if (t.dataset.f === 'kind') {
            const stp = m.steps[Number(t.closest('.step-row').dataset.i)];
            stp.kind = t.value;
            if (stp.kind === 'pour' && !stp.g) stp.g = total();
            redrawSteps();
          } else if (t.dataset.f === 't') {
            const stp = m.steps[Number(t.closest('.step-row').dataset.i)];
            const v = parseT(t.value);
            if (isFinite(v) && v >= 0) stp.t = Math.round(v);
            sortSteps();
            redrawSteps();
          }
          if (t.id === 'f-metodo') total();
        });
        el.addEventListener('click', (e) => {
          if (e.target.closest('[data-add]')) {
            const last = m.steps.filter((x) => x.kind !== 'end').pop();
            const t0 = last ? last.t + (last.dur || 15) + 15 : 0;
            m.steps.splice(Math.max(0, m.steps.findIndex((x) => x.kind === 'end') < 0 ? m.steps.length : m.steps.findIndex((x) => x.kind === 'end')), 0, { kind: 'pour', t: t0, dur: 15, text: '', g: total() });
            sortSteps(); redrawSteps();
            return;
          }
          const del = e.target.closest('[data-del]');
          if (del) { m.steps.splice(Number(del.closest('.step-row').dataset.i), 1); redrawSteps(); return; }
          if (e.target.closest('[data-delete-recipe]')) {
            if (!st.recipes.some((r) => r.id === id)) return; /* las oficiales no se borran */
            C.confirm('¿Eliminar receta?', 'Se borrará "' + m.nombre + '" de tus recetas. Las preparaciones ya guardadas en la bitácora no cambian.', 'Eliminar', true).then((ok) => {
              if (!ok) return;
              st.recipes = st.recipes.filter((r) => r.id !== id);
              st.favorites = st.favorites.filter((f) => f !== id);
              C.store.sanitize(); C.store.save();
              s.close(); C.toast('Receta eliminada');
              if (onSaved) onSaved(null);
              if (C.currentView() === 'preparar') C.go('preparar'); else refreshList();
            });
            return;
          }
          if (e.target.closest('[data-save]')) save();
        });

        function save() {
          const errs = [];
          const water = hotWater();
          if (!m.nombre.trim()) errs.push('Ponle un nombre a la receta.');
          if (!(m.dosis > 0)) errs.push('La cantidad de café debe ser mayor que 0.');
          if (!(m.ratio >= 1)) errs.push('La relación debe ser 1:1 o mayor.');
          if (m.temp != null && (m.temp < 50 || m.temp > 100)) errs.push('La temperatura debe estar entre 50 y 100 °C.');
          sortSteps();
          const pours = m.steps.filter((x) => x.kind === 'pour');
          if (!pours.length) errs.push('Agrega al menos un vertido.');
          let prev = 0;
          pours.forEach((p) => { if (p.g < prev) errs.push('El agua acumulada de los vertidos no puede bajar (' + C.mmss(p.t) + ').'); if (p.g > water * 1.001) errs.push('Un vertido pasa del agua total (' + water + ').'); prev = Math.max(prev, p.g); });
          if (pours.length && Math.abs(pours[pours.length - 1].g - water) > 1) errs.push('El último vertido debe llegar a ' + water + ' (el agua total). Ahora llega a ' + pours[pours.length - 1].g + '.');
          const box = C.$('#errs', el);
          if (errs.length) {
            box.innerHTML = '<div class="callout warn"><b>Revisa esto antes de guardar:</b><ul class="lista" style="margin-top:6px">' + errs.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>';
            box.scrollIntoView({ block: 'center', behavior: 'smooth' });
            return;
          }
          if (!m.steps.some((x) => x.kind === 'end')) {
            const lastS = m.steps[m.steps.length - 1];
            m.steps.push({ kind: 'end', t: lastS.t + (lastS.dur || 15) + 30, dur: 0, text: '' });
          }
          sortSteps();
          const steps = m.steps.map((s, i) => {
            const next = m.steps[i + 1];
            const defDur = { swirl: 5, stir: 10, press: 30, wait: 0, end: 0, pour: 15 }[s.kind];
            let dur = s.dur != null ? s.dur : defDur;
            if (s.kind === 'pour') dur = Math.min(40, Math.max(5, next ? next.t - s.t : 15));
            const o2 = { kind: s.kind, t: s.t, dur, text: s.text || '' };
            if (s.pat) o2.pat = s.pat;
            if (s.kind === 'pour') o2.to = Math.min(1, Math.round((s.g / water) * 10000) / 10000);
            return o2;
          });
          const endStep = steps[steps.length - 1];
          let rec;
          try {
            rec = C.schema.recipe({
              id: id || C.uid(), custom: true, metodo: m.metodo, nombre: m.nombre.trim(), autor: 'Mía', tipo: 'Mi receta', popular: false,
              desc: m.desc.trim(), perfil: m.perfil, ideal: m.ideal, tonica: m.tonica, dosis: m.dosis, ratio: m.ratio, hielo: m.hielo, temp: m.temp, grind: m.grind, fin: endStep.t, long: endStep.t > 1800,
              steps, tips: m.tips.split('\n').map((x) => x.trim()).filter(Boolean), fuente: null
            });
          } catch (err) {
            if (!(err instanceof C.schema.Invalid)) throw err;
            box.innerHTML = '<div class="callout warn"><b>Revisa esto antes de guardar:</b> ' + esc(err.message) + '</div>';
            box.scrollIntoView({ block: 'center', behavior: 'smooth' });
            return;
          }
          if (id) { const i = st.recipes.findIndex((r) => r.id === id); st.recipes[i] = rec; } else st.recipes.push(rec);
          C.store.save();
          s.close();
          if (onSaved) onSaved(rec);
          if (!onSaved) refreshList();
        }
      }
    });
  };

  /* ---------- Vista ---------- */
  function onClick(e) {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const st = S();
    const a = t.dataset.act;
    if (a === 'open') detail(C.recipeById(st, t.dataset.id));
    else if (a === 'bebida') C.bebidaDetalle(t.dataset.id);
    else if (a === 'fav') { C.toggleFav(t.dataset.id); refreshList(); }
    else if (a === 'filtro') { ui.filtro = t.dataset.id; render(); }
    else if (a === 'mfiltro') { ui.metodo = t.dataset.id; render(); }
    else if (a === 'new') C.editRecipe(null, { metodo: ui.metodo && ui.metodo !== 'bebidas' ? ui.metodo : st.session.metodo }, (rec) => { if (rec) { render(); C.toast('Receta creada'); } });
  }
  function onInput(e) {
    if (e.target.id === 'rq') { ui.q = e.target.value; refreshList(); }
  }

  C.views = C.views || {};
  C.views.recetas = { render, click: onClick, input: onInput };
})();
