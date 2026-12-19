/* Vista Equipo: molino y calibración, mis cafés, preferencias y datos. */
(function () {
  const C = window.Cafe;
  const { esc, num } = C;
  const S = () => C.store.get();

  /* ---------- Editor de café ---------- */
  C.editBean = (id, onSaved) => {
    const st = S();
    const orig = id ? st.beans.find((b) => b.id === id) : null;
    const m = orig
      ? Object.assign({}, orig)
      : { nombre: '', tostador: '', detalle: '', notas: '', tueste: 'medio', fechaTueste: '', color: Math.floor(Math.random() * C.ACCENTS.length), foto: '', fermentado: false };
    m.proceso = C.procesoDe(m).id;
    if (typeof m.pesoInicial !== 'number') m.pesoInicial = null;
    if (typeof m.pesoRestante !== 'number') m.pesoRestante = null;
    const gTxt = (v) => (typeof v === 'number' ? esc(v) : '');
    const freshHtml = () => {
      const fr = C.frescura(m);
      return fr ? C.frescuraBadge(m) + '<span class="hint">' + esc(fr.consejo) + '</span>' : '<span class="hint">Con la fecha se calcula la frescura.</span>';
    };
    const sw = () => (C.isDark() ? C.ACCENTS_DARK : C.ACCENTS).map((c, i) => '<button type="button" class="swatch" style="--c:' + c + '" data-color="' + i + '" aria-pressed="' + (m.color === i) + '" aria-label="Color ' + (i + 1) + '"></button>').join('');
    let scanMsg = '';
    const scanHtml = () => '<div class="scan"><label class="btn soft" id="b-scan-btn">' + C.icon('camera') + 'Leer etiqueta con la cámara<input type="file" accept="image/*" id="b-scan-file" class="sr"></label>' +
      '<p class="hint" id="b-scan-st" role="status" aria-live="polite">' + esc(scanMsg || 'Fotografía la bolsa y rellenamos nombre, origen, tueste, proceso, fecha y peso. Se lee en tu teléfono: la foto no sale de él.') + '</p></div>';
    const body = () =>
      '<div class="stack">' + scanHtml() +
      '<div id="be-errs"></div>' +
      '<div class="field"><label for="b-nombre">Nombre</label><input class="in" id="b-nombre" data-autofocus value="' + esc(m.nombre) + '" placeholder="Ej.: Etiopía Guji" maxlength="60"></div>' +
      '<div class="grid2"><div class="field"><label for="b-tostador">Tostador</label><input class="in" id="b-tostador" value="' + esc(m.tostador) + '" maxlength="50"></div>' +
      '<div class="field"><label for="b-detalle">Origen / finca</label><input class="in" id="b-detalle" value="' + esc(m.detalle) + '" maxlength="70"></div></div>' +
      '<div class="field"><label for="b-notas">Notas de cata</label><input class="in" id="b-notas" value="' + esc(m.notas) + '" placeholder="Ej.: Lavanda · Limón" maxlength="90"></div>' +
      '<div class="field"><span class="label">Tueste</span><div class="seg" id="b-tueste">' + Object.keys(C.ROASTS).map((k) => '<button type="button" data-tueste="' + k + '" aria-pressed="' + (m.tueste === k) + '">' + C.ROASTS[k].nombre + '</button>').join('') + '</div></div>' +
      '<div class="field"><label for="b-fecha">Fecha de tueste</label><input class="in" id="b-fecha" type="date" value="' + esc(m.fechaTueste) + '" max="' + new Date().toISOString().slice(0, 10) + '"><div class="fresh-row" id="b-fresh">' + freshHtml() + '</div></div>' +
      '<div class="field"><span class="label">Proceso</span><div class="seg wrap" id="b-proceso">' + C.PROCESOS.map((x) => '<button type="button" data-proceso="' + esc(x.id) + '" aria-pressed="' + (m.proceso === x.id) + '">' + esc(x.nombre) + '</button>').join('') + '</div>' +
      '</div>' +
      '<div class="grid2"><div class="field"><label for="b-peso-ini">Bolsa (g)</label><input class="in mono" id="b-peso-ini" type="number" inputmode="decimal" min="0" max="10000" value="' + gTxt(m.pesoInicial) + '" placeholder="250"></div>' +
      '<div class="field"><label for="b-peso-rest">Quedan (g)</label><input class="in mono" id="b-peso-rest" type="number" inputmode="decimal" min="0" max="10000" value="' + gTxt(m.pesoRestante) + '" placeholder="Igual a la bolsa"></div></div>' +
      '<span class="hint">Cada taza registrada descuenta su dosis.</span>' +
      '<div class="field"><span class="label">Color</span><div class="swatches" id="b-sw">' + sw() + '</div></div>' +
      '<div class="field"><span class="label">Foto</span><div class="photo-pick" id="b-photo">' + photoHtml() + '</div></div>' +
      (orig ? '<button class="btn danger" type="button" data-del>Eliminar este café</button>' : '') +
      '</div>';
    const photoHtml = () => (m.foto ? '<img src="' + esc(m.foto) + '" alt="">' : '<span class="thumb" style="width:64px;height:64px"></span>') +
      '<div class="stack-s"><label class="btn ghost sm" style="cursor:pointer">' + (m.foto ? 'Cambiar' : 'Agregar foto') + '<input type="file" accept="image/*" id="b-file" class="sr"></label>' + (m.foto ? '<button type="button" class="link-btn" data-nofoto style="text-align:left">Quitar</button>' : '') + '</div>';
    C.sheet.open({
      title: orig ? 'Editar café' : 'Nuevo café', body: body(),
      foot: '<button class="btn ghost" data-sheet-close>Cancelar</button><button class="btn" data-save>Guardar</button>',
      onMount(s) {
        const el = s.el;
        el.addEventListener('input', (e) => {
          const map = { 'b-nombre': 'nombre', 'b-tostador': 'tostador', 'b-detalle': 'detalle', 'b-notas': 'notas', 'b-fecha': 'fechaTueste' };
          if (map[e.target.id]) m[map[e.target.id]] = e.target.value;
          if (e.target.id === 'b-fecha') C.$('#b-fresh', el).innerHTML = freshHtml();
          if (e.target.id === 'b-peso-ini' || e.target.id === 'b-peso-rest') {
            const v = parseFloat(String(e.target.value).replace(',', '.'));
            m[e.target.id === 'b-peso-ini' ? 'pesoInicial' : 'pesoRestante'] = isFinite(v) && v >= 0 ? Math.round(v * 10) / 10 : null;
          }
        });
        el.addEventListener('change', async (e) => {
          if (e.target.id === 'b-scan-file') {
            const f = e.target.files[0];
            e.target.value = '';
            if (!f) return;
            const stEl = C.$('#b-scan-st', el);
            C.$('#b-scan-btn', el).setAttribute('aria-disabled', 'true');
            try {
              const r = await C.etiquetaLeer(f, (p, t) => { stEl.textContent = t + ' ' + Math.round(p * 100) + ' %'; });
              const n = Object.keys(r).length;
              if (!n) { scanMsg = 'No pude leer texto en la foto. Prueba con más luz, de frente y sin reflejos.'; }
              else {
                ['nombre', 'tostador', 'detalle', 'notas', 'tueste', 'proceso', 'fechaTueste'].forEach((k) => { if (r[k]) m[k] = r[k]; });
                if (r.pesoInicial) { m.pesoInicial = r.pesoInicial; m.pesoRestante = r.pesoInicial; }
                if (!m.foto) { try { m.foto = await C.resizeImage(f, 220); } catch (err) { /* la foto es opcional */ } }
                scanMsg = 'Leí ' + n + (n === 1 ? ' dato' : ' datos') + '. Revisa y corrige lo que haga falta antes de guardar.';
              }
              s.setBody(body());
              C.$('#b-scan-st', el).focus();
            } catch (err) {
              scanMsg = 'No se pudo leer la etiqueta: ' + (err && err.message ? err.message : 'error desconocido') + '. La primera vez necesita conexión para preparar el lector.';
              C.$('#b-scan-btn', el).removeAttribute('aria-disabled');
              stEl.textContent = scanMsg;
            }
            return;
          }
          if (e.target.id === 'b-file' && e.target.files[0]) {
            try { m.foto = await C.resizeImage(e.target.files[0], 220); C.$('#b-photo', el).innerHTML = photoHtml(); } catch (err) { C.toast('No se pudo cargar la foto'); }
          }
        });
        el.addEventListener('click', (e) => {
          const c = e.target.closest('[data-color]');
          if (c) { m.color = Number(c.dataset.color); C.$$('#b-sw .swatch', el).forEach((x) => x.setAttribute('aria-pressed', x === c)); return; }
          const pr = e.target.closest('[data-proceso]');
          if (pr) { m.proceso = pr.dataset.proceso; C.$$('#b-proceso button', el).forEach((x) => x.setAttribute('aria-pressed', x === pr)); return; }
          const t = e.target.closest('[data-tueste]');
          if (t) { m.tueste = t.dataset.tueste; C.$$('#b-tueste button', el).forEach((x) => x.setAttribute('aria-pressed', x === t)); return; }
          if (e.target.closest('[data-nofoto]')) { m.foto = ''; C.$('#b-photo', el).innerHTML = photoHtml(); return; }
          if (e.target.closest('[data-del]')) {
            C.confirm('¿Eliminar este café?', 'Se quita de tu lista. Las preparaciones guardadas en la bitácora no cambian.', 'Eliminar', true).then((ok) => {
              if (!ok) return;
              st.beans = st.beans.filter((b) => b.id !== id);
              C.store.sanitize(); C.store.save(); s.close(); C.toast('Café eliminado');
              if (onSaved) onSaved(null);
            });
            return;
          }
          if (e.target.closest('[data-save]')) {
            if (!m.nombre.trim()) { C.$('#be-errs', el).innerHTML = '<div class="callout warn">Ponle un nombre al café.</div>'; return; }
            let clean;
            /* Bolsa nueva sin "quedan": empieza llena. Proceso anaeróbico = antiguo "fermentado". */
            if (m.pesoInicial != null && m.pesoRestante == null) m.pesoRestante = m.pesoInicial;
            m.fermentado = m.proceso === 'anaerobico';
            try { clean = C.schema.bean(Object.assign({}, m, { id: orig ? orig.id : C.uid() })); }
            catch (err) {
              if (!(err instanceof C.schema.Invalid)) throw err;
              C.$('#be-errs', el).innerHTML = '<div class="callout warn">Revisa los datos: ' + esc(err.message) + '</div>';
              return;
            }
            if (orig) Object.assign(orig, clean); else st.beans.push(clean);
            C.store.save(); s.close();
            if (onSaved) onSaved(orig || clean);
          }
        });
      }
    });
  };

  /* ---------- Calibración del molino ---------- */
  function calibrar() {
    const st = S();
    const g = C.grinder(st.settings.grinder);
    const off0 = st.settings.offsets[g.id] || 0;
    const base = C.settingFor(g, 550, 0).value;
    const sugerido = C.fmtSetting(g, base);
    let body = '<div class="stack">' +
      '<p class="perfil">Tu ajuste habitual para filtro medio en tu ' + esc(g.nombre) + '. Corrige todas las moliendas.</p>' +
      '<div class="field"><label for="cal-v">Mi ajuste</label>' +
      C.rulerHtml('cal-ruler', { min: g.min, max: g.max, step: g.paso, value: Math.min(g.max, Math.max(g.min, Math.round((base + off0) / g.paso) * g.paso)), label: 'Mi ajuste, desliza para cambiar', dec: g.paso < 1 ? 1 : 0 }) +
      '<div class="dose-row"><div class="stepper"><button type="button" data-cal="-1" aria-label="Menos">' + C.icon('minus') + '</button><input id="cal-v" type="number" inputmode="decimal" step="' + g.paso + '" value="' + C.num(base + off0, 2) + '"><button type="button" data-cal="1" aria-label="Más">' + C.icon('plus') + '</button></div><span class="unit hint">' + esc(C.unitBase(g)) + '</span></div>' +
      '<span class="hint">Tabla: ' + esc(sugerido.main) + (sugerido.extra ? ' (' + esc(sugerido.extra) + ')' : '') + '</span></div></div>';
    C.sheet.open({
      title: 'Mi ajuste', body,
      foot: '<button class="btn ghost" data-reset>Restablecer</button><button class="btn" data-ok>Guardar</button>',
      onMount(s) {
        const inp = C.$('#cal-v', s.el);
        const readV = () => parseFloat(String(inp.value).replace(',', '.'));
        const rl = C.rulerMount(s.el, 'cal-ruler', { min: g.min, max: g.max, step: g.paso, value: base + off0, onChange: (v) => { inp.value = C.num(v, 2); } });
        inp.addEventListener('change', () => { const v = readV(); if (isFinite(v)) rl.set(v); });
        s.el.addEventListener('click', (e) => {
          const c = e.target.closest('[data-cal]');
          if (c) { const v = Math.min(g.max, Math.max(g.min, Math.round((readV() + Number(c.dataset.cal) * g.paso) * 1000) / 1000)); inp.value = C.num(v, 2); rl.set(v); return; }
          if (e.target.closest('[data-reset]')) { delete st.settings.offsets[g.id]; C.store.save(); s.close(); render(); C.toast('Ajuste restablecido'); return; }
          if (e.target.closest('[data-ok]')) {
            const v = parseFloat(String(inp.value).replace(',', '.'));
            if (!isFinite(v)) return;
            const off = Math.round((v - base) * 1000) / 1000;
            if (Math.abs(off) < 1e-6) delete st.settings.offsets[g.id]; else st.settings.offsets[g.id] = off;
            C.store.save(); s.close(); render(); C.toast('Molino calibrado');
          }
        });
      }
    });
  }

  /* ---------- Vista ---------- */
  /* Guía por método: rango real del molino en sus unidades (con tu ajuste personal aplicado) */
  function chuleta(g, off) {
    return '<div class="ajustes">' + C.GRIND_CATS.map((cat) => {
      const r = C.grinderRange(g, cat.id);
      const val = r
        ? r.map((v) => C.fmtSetting(g, Math.min(g.max, Math.max(g.min, Math.round((v + off) / g.paso) * g.paso))).main).join(' – ')
        : '';
      return '<div><span>' + esc(cat.nombre) + '</span>' + (r ? '<b class="mono">' + esc(val) + '</b>' : '<span class="muted">—</span>') + '</div>';
    }).join('') + '</div>';
  }

  function render() {
    const view = C.$('#view');
    const st = S();
    C.applyAccent(null);
    const g = C.grinder(st.settings.grinder);
    const off = st.settings.offsets[g.id] || 0;
    const set = st.settings;
    const row = (act, ico, title, sub, extra) => '<button class="row-btn" data-act="' + act + '"><span class="row-ico" aria-hidden="true">' + C.icon(ico) + '</span><div class="r-body"><span class="r-v">' + title + '</span>' + (sub ? '<span class="r-s">' + sub + '</span>' : '') + '</div>' + (extra || '') + '<span class="chev" aria-hidden="true">' + C.icon('chev') + '</span></button>';
    const sw = (k, t) => '<label class="switch"><span>' + t + '</span><input type="checkbox" data-pref="' + k + '" ' + (set[k] ? 'checked' : '') + '></label>';
    view.innerHTML =
      '<div class="view-head"><div><h1>Equipo</h1><p class="subtitle">' + esc(g.nombre) + '</p></div></div>' +
      '<div class="stack">' +

      '<section><h3 class="sec-title">Molino</h3><div class="list">' +
      row('grinder', 'grinder', esc(g.nombre), esc(g.unidad) + (g.confianza === 'media' ? '' : ' · tabla aproximada')) +
      row('calibrar', 'compass', 'Mi ajuste', off ? (off > 0 ? '+' : '') + esc(num(off, 2)) + ' ' + esc(C.unitBase(g)) + ' sobre la tabla' : 'Sin calibrar') +
      '</div>' +
      '<h3 class="sec-title">Rangos por método · ' + esc(g.unidad) + '</h3>' + chuleta(g, off) +
      C.detalles('Cómo leer tu molino', '<p class="perfil">' + esc(g.nota) + '</p>') + '</section>' +

      '<section><div class="sec-row"><h3 class="sec-title">Mis cafés</h3><button class="link-btn" data-act="bean-new">' + C.icon('plus') + 'Agregar</button></div>' +
      (st.beans.length ? '<div class="list cards-grid">' + st.beans.map((b) => {
        const inv = C.inventario(b, 15);
        const proc = C.procesoDe(b);
        return '<button class="row-btn" data-act="bean" data-id="' + esc(b.id) + '">' + C.beanThumb(b) + '<div class="r-body"><span class="r-v">' + esc(b.nombre) + '</span><span class="r-s">' + esc([b.tostador, C.ROASTS[b.tueste] ? 'tueste ' + C.ROASTS[b.tueste].nombre.toLowerCase() : '', proc.id !== 'lavado' ? proc.nombre.toLowerCase() : ''].filter(Boolean).join(' · ')) + '</span>' +
          (C.frescura(b) || inv ? '<span class="r-s bean-meta">' + C.frescuraBadge(b) + (inv ? '<span>' + esc(C.inventarioTxt(inv)) + '</span>' : '') + '</span>' : '') +
          '</div><span class="chev" aria-hidden="true">' + C.icon('chev') + '</span></button>';
      }).join('') + '</div>' : '<div class="empty">' + C.icon('bean') + '<h3>Sin cafés</h3><p>Agrega tu bolsa para ajustar temperatura y molienda.</p></div>') +
      '</section>' +

      '<section><h3 class="sec-title">Preferencias</h3><div class="list">' +
      '<div class="list-row"><span>Tema</span><div class="seg" id="theme-seg">' + [['auto', 'Auto'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, n]) => '<button data-theme="' + k + '" aria-pressed="' + (set.theme === k) + '">' + n + '</button>').join('') + '</div></div>' +
      sw('sound', 'Sonido al cambiar de paso') + sw('vibrate', 'Vibración') + sw('wake', 'Pantalla siempre encendida') +
      '</div></section>' +

      '<section><h3 class="sec-title">Datos</h3><div class="list">' +
      row('export', 'download', 'Descargar respaldo', '') +
      '<label class="row-btn" style="cursor:pointer"><span class="row-ico" aria-hidden="true">' + C.icon('upload') + '</span><div class="r-body"><span class="r-v">Importar respaldo</span></div><input type="file" accept="application/json,.json" id="imp" class="sr"></label>' +
      '<button class="row-btn danger-row" data-act="wipe"><span class="row-ico" aria-hidden="true">' + C.icon('trash') + '</span><div class="r-body"><span class="r-v">Borrar todo</span></div></button>' +
      '</div><p class="foot-note">Tus datos viven solo en este dispositivo.</p></section>' +

      C.detalles('Acerca de', '<p class="perfil">Bitácora de Café · versión 1.0. Las recetas están adaptadas de fuentes públicas (cada una indica la suya). Temperaturas, moliendas y clics son puntos de partida: cada molino, cada tueste y cada agua se desvían un poco. Calibra con tu primer café y anota qué funciona.</p>' +
        '<p class="perfil">Para instalarla: abre esta página en el teléfono y usa "Agregar a pantalla de inicio" (iPhone: botón compartir; Android: menú del navegador).</p>') +
      '</div>';
  }

  function onClick(e) {
    const t = e.target.closest('[data-act], [data-theme], [data-pref]');
    if (!t) return;
    const st = S();
    if (t.dataset.theme) { st.settings.theme = t.dataset.theme; C.store.save(); C.applyTheme(st.settings.theme); render(); return; }
    const a = t.dataset.act;
    if (a === 'grinder') {
      const sel = st.settings.grinder;
      C.sheet.open({ title: 'Elige tu molino', body: C.grinderPickerHtml(sel), onMount(s) { s.el.addEventListener('click', (ev) => { const b = ev.target.closest('.opt[data-id]'); if (!b) return; st.settings.grinder = b.dataset.id; C.store.save(); s.close(); render(); }); } });
    } else if (a === 'calibrar') calibrar();
    else if (a === 'bean-new') C.editBean(null, () => render());
    else if (a === 'bean') C.editBean(t.dataset.id, () => render());
    else if (a === 'export') {
      C.download('bitacora-cafe-' + new Date().toISOString().slice(0, 10) + '.json', C.store.export());
      C.toast('Respaldo descargado');
    } else if (a === 'wipe') {
      C.confirm('¿Borrar todos los datos?', 'Se eliminan tus recetas, cafés, bitácora y ajustes de este dispositivo. Esto no se puede deshacer; descarga un respaldo antes si quieres conservarlos.', 'Borrar todo', true).then((ok) => {
        if (!ok) return;
        C.store.reset(); C.applyTheme('auto'); render(); C.toast('Datos restablecidos');
      });
    }
  }

  function onChange(e) {
    const st = S();
    if (e.target.dataset.pref) { st.settings[e.target.dataset.pref] = e.target.checked; C.store.save(); }
    if (e.target.id === 'imp' && e.target.files[0]) {
      const file = e.target.files[0];
      e.target.value = '';
      if (file.size > C.schema.MAX_IMPORT_BYTES) { C.toast('El archivo es demasiado grande (máximo 5 MB)'); return; }
      const rd = new FileReader();
      rd.onload = () => {
        C.confirm('¿Importar este respaldo?', 'Reemplaza lo que hay ahora en este dispositivo por el contenido de "' + file.name + '".', 'Importar', true).then((ok) => {
          if (!ok) return;
          try { C.store.import(String(rd.result)); C.applyTheme(S().settings.theme); render(); C.toast('Respaldo importado'); }
          catch (err) { C.toast(err instanceof C.schema.Invalid ? 'Respaldo no válido: ' + err.message : 'Ese archivo no es un respaldo válido'); }
        });
      };
      rd.onerror = () => C.toast('No se pudo leer el archivo');
      rd.readAsText(file);
    }
  }

  C.views = C.views || {};
  C.views.equipo = { render, click: onClick, change: onChange };
})();
