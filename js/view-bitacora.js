/* Vista Bitácora: historial de preparaciones con valoración, notas y "repetir". */
(function () {
  const C = window.Cafe;
  const { esc, num } = C;
  const S = () => C.store.get();
  const ui = { metodo: '' };

  function stats(brews) {
    const rated = brews.filter((b) => b.rating);
    const avg = rated.length ? rated.reduce((a, b) => a + b.rating, 0) / rated.length : null;
    const count = {};
    brews.forEach((b) => { count[b.metodo] = (count[b.metodo] || 0) + 1; });
    const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    const semana = brews.filter((b) => Date.now() - new Date(b.ts).getTime() < 7 * 86400000).length;
    return '<div class="stats"><div class="stat"><b>' + semana + '</b><span>Esta semana</span></div><div class="stat"><b>' + (avg ? '★ ' + num(avg, 1) : '–') + '</b><span>Valoración media</span></div><div class="stat"><b style="font-size:17px;line-height:1.7">' + (top ? esc(C.method(top).tag) : '–') + '</b><span>Más usado</span></div></div>';
  }

  function card(b) {
    const tags = (b.tags || []).map((t) => { const x = C.TAGS.find((y) => y[0] === t); return x ? '<span>' + x[1] + '</span>' : ''; }).join('');
    return '<button class="opt" data-act="open" data-id="' + esc(b.id) + '">' +
      '<div class="opt-top"><span class="opt-name">' + esc(b.nombre) + '</span><span class="badge">' + esc(C.method(b.metodo).tag) + '</span>' + (b.diagnostico ? '<span class="badge">' + esc((C.byId(C.DIAGS, b.diagnostico) || {}).nombre || '') + '</span>' : '') + (b.rating ? '<span style="margin-left:auto">' + C.stars(b.rating, true) + '</span>' : '') + '</div>' +
      '<div class="opt-sub">' + esc(C.fechaCorta(b.ts)) + (b.beanNombre ? ' · ' + esc(b.beanNombre) : '') + '</div>' +
      '<div class="mono hint" style="margin-top:4px">' + esc(C.resumenSnap(b)) + '</div>' +
      (tags ? '<div class="rmeta" style="margin-top:8px">' + tags + '</div>' : '') +
      (b.notas ? '<div class="hint" style="margin-top:6px">' + esc(b.notas.length > 110 ? b.notas.slice(0, 110) + '…' : b.notas) + '</div>' : '') +
      '</button>';
  }

  function render() {
    const view = C.$('#view');
    const st = S();
    C.applyAccent(null);
    const used = [...new Set(st.brews.map((b) => b.metodo))];
    const list = st.brews.filter((b) => !ui.metodo || b.metodo === ui.metodo);
    let h = '<div class="view-head"><div><span class="eyebrow">' + st.brews.length + (st.brews.length === 1 ? ' preparación' : ' preparaciones') + '</span><h1>Bitácora</h1></div><button class="btn" data-act="add">+ Registrar</button></div>';
    if (!st.brews.length) {
      h += '<div class="empty"><h3>Tu bitácora está vacía</h3><p>Cada vez que termines una preparación podrás anotar cómo quedó. Con el tiempo verás qué ajustes funcionan mejor con cada café.</p><div style="margin-top:14px"><button class="btn" data-act="go-prep">Preparar un café</button></div></div>';
    } else {
      h += '<div class="stack">' + stats(st.brews);
      if (used.length > 1) h += '<div class="chips hscroll"><button class="chip" data-act="mf" data-id="" aria-pressed="' + (ui.metodo === '') + '">Todos</button>' + used.map((m) => '<button class="chip" data-act="mf" data-id="' + esc(m) + '" aria-pressed="' + (ui.metodo === m) + '">' + esc(C.method(m).tag) + '</button>').join('') + '</div>';
      h += '<div class="cards-grid stack-s">' + list.map(card).join('') + '</div></div>';
    }
    view.innerHTML = h;
  }

  function detail(id) {
    const st = S();
    const b = st.brews.find((x) => x.id === id);
    if (!b) return;
    const tags = (b.tags || []).map((t) => { const x = C.TAGS.find((y) => y[0] === t); return x ? '<span class="badge">' + x[1] + '</span>' : ''; }).join(' ');
    const body = '<div class="stack">' +
      '<div><div class="opt-sub">' + esc(C.fechaCorta(b.ts)) + '</div>' + (b.rating ? C.stars(b.rating, true) : '') + '</div>' +
      '<div class="nums">' +
      '<div class="num"><span class="v">' + num(b.dosis, 1) + '<small>g</small></span><span class="k">Café</span></div>' +
      '<div class="num"><span class="v">' + esc(b.agua) + '<small>' + esc(b.unit) + '</small></span><span class="k">Agua</span></div>' +
      '<div class="num"><span class="v">' + (b.temp != null ? esc(b.temp) + '<small>°C</small>' : '–') + '</span><span class="k">Temperatura</span></div>' +
      '<div class="num"><span class="v">' + esc(b.settingMain) + '<small>' + esc(b.unidad) + '</small></span><span class="k">' + esc(b.grinderNombre) + '</span></div>' +
      (b.tiempo ? '<div class="num"><span class="v">' + C.duracion(b.tiempo) + '</span><span class="k">Tiempo real</span></div>' : '') +
      '<div class="num"><span class="v" style="font-size:18px">' + esc(C.tune(b.tune).corto) + '</span><span class="k">Perfil</span></div></div>' +
      (b.beanNombre ? '<p><b>Café:</b> ' + esc(b.beanNombre) + '</p>' : '') +
      (tags ? '<div class="chips">' + tags + '</div>' : '') +
      (b.diagnostico ? '<div class="callout brujula"><b>Brújula:</b> salió ' + esc((C.byId(C.DIAGS, b.diagnostico) || {}).nombre || '').toLowerCase() + '. ' + esc(b.consejo || '') + '</div>' : '') +
      (b.notas ? '<div class="panel">' + esc(b.notas).replace(/\n/g, '<br>') + '</div>' : '') + '</div>';
    C.sheet.open({
      title: b.nombre, full: true, body,
      foot: '<button class="btn danger" data-x="del">Eliminar</button><button class="btn ghost" data-x="edit">Editar nota</button><button class="btn" data-x="repeat">Repetir</button>',
      onMount(s) {
        s.el.addEventListener('click', (e) => {
          const x = e.target.closest('[data-x]');
          if (!x) return;
          if (x.dataset.x === 'repeat') { repeat(b); s.close(); }
          else if (x.dataset.x === 'edit') { s.close(); C.openLog(b, b.tiempo, () => render(), b); }
          else if (x.dataset.x === 'del') {
            C.confirm('¿Eliminar este registro?', 'Se borra de la bitácora y no se puede deshacer.', 'Eliminar', true).then((ok) => {
              if (!ok) return;
              st.brews = st.brews.filter((y) => y.id !== b.id);
              C.store.save(); s.close(); render(); C.toast('Registro eliminado');
            });
          }
        });
      }
    });
  }

  /* Vuelve a cargar en "Preparar" los mismos parámetros */
  function repeat(b) {
    const st = S();
    const rec = C.recipeById(st, b.recetaId);
    if (!rec) { C.toast('Esa receta ya no existe; se cargaron los datos que se pudo'); }
    else { st.session.metodo = rec.metodo; st.session.receta = rec.id; }
    st.session.dosis = b.dosis;
    st.session.modo = 'cafe';
    st.session.tune = b.tune || 'equilibrado';
    st.session.bean = st.beans.some((x) => x.id === b.beanId) ? b.beanId : '';
    if (C.GRINDERS.some((g) => g.id === b.grinderId)) st.settings.grinder = b.grinderId;
    C.store.sanitize(); C.store.save();
    C.go('preparar');
  }

  function onClick(e) {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const a = t.dataset.act;
    if (a === 'open') detail(t.dataset.id);
    else if (a === 'mf') { ui.metodo = t.dataset.id; render(); }
    else if (a === 'go-prep') C.go('preparar');
    else if (a === 'add') C.openLog(C.snapshot(C.currentResult()), null, () => render());
  }

  C.views = C.views || {};
  C.views.bitacora = { render, click: onClick };
})();
