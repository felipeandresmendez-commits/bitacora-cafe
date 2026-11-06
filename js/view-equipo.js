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
    const sw = () => (C.isDark() ? C.ACCENTS_DARK : C.ACCENTS).map((c, i) => '<button type="button" class="swatch" style="--c:' + c + '" data-color="' + i + '" aria-pressed="' + (m.color === i) + '" aria-label="Color ' + (i + 1) + '"></button>').join('');
    const body = () =>
      '<div class="stack">' +
      '<div id="be-errs"></div>' +
      '<div class="field"><label for="b-nombre">Nombre</label><input class="in" id="b-nombre" data-autofocus value="' + esc(m.nombre) + '" placeholder="Ej.: Etiopía Guji" maxlength="60"></div>' +
      '<div class="grid2"><div class="field"><label for="b-tostador">Tostador</label><input class="in" id="b-tostador" value="' + esc(m.tostador) + '" maxlength="50"></div>' +
      '<div class="field"><label for="b-detalle">Origen / finca</label><input class="in" id="b-detalle" value="' + esc(m.detalle) + '" maxlength="70"></div></div>' +
      '<div class="field"><label for="b-notas">Notas de cata</label><input class="in" id="b-notas" value="' + esc(m.notas) + '" placeholder="Ej.: Lavanda · Limón" maxlength="90"></div>' +
      '<div class="field"><span class="label">Tueste</span><div class="seg" id="b-tueste">' + Object.keys(C.ROASTS).map((k) => '<button type="button" data-tueste="' + k + '" aria-pressed="' + (m.tueste === k) + '">' + C.ROASTS[k].nombre + '</button>').join('') + '</div></div>' +
      '<div class="field"><label for="b-fecha">Fecha de tueste</label><input class="in" id="b-fecha" type="date" value="' + esc(m.fechaTueste) + '" max="' + new Date().toISOString().slice(0, 10) + '"><span class="hint">Opcional. Con la fecha la app ajusta la molienda si el café está muy fresco o viejo.</span></div>' +
      '<label class="switch" style="border:0;padding:0"><span>Café fermentado<small>Wine yeast, anaeróbico, carbónico</small></span><input type="checkbox" id="b-ferm" ' + (m.fermentado ? 'checked' : '') + '></label>' +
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
          if (e.target.id === 'b-ferm') m.fermentado = e.target.checked;
        });
        el.addEventListener('change', async (e) => {
          if (e.target.id === 'b-file' && e.target.files[0]) {
            try { m.foto = await C.resizeImage(e.target.files[0], 220); C.$('#b-photo', el).innerHTML = photoHtml(); } catch (err) { C.toast('No se pudo cargar la foto'); }
          }
        });
        el.addEventListener('click', (e) => {
          const c = e.target.closest('[data-color]');
          if (c) { m.color = Number(c.dataset.color); C.$$('#b-sw .swatch', el).forEach((x) => x.setAttribute('aria-pressed', x === c)); return; }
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
    let body = '<div class="stack">' +
      '<p>Si ya sabes qué ajuste te funciona en tu <b>' + esc(g.nombre) + '</b>, díselo a la app y corregirá <b>todas</b> las moliendas de golpe.</p>' +
      '<div class="field"><label for="cal-v">Mi ajuste habitual para filtro (molienda media, como sal de mesa)</label>' +
      '<div class="dose-row"><div class="stepper"><button type="button" data-cal="-1" aria-label="Menos">−</button><input id="cal-v" type="number" inputmode="decimal" step="' + g.paso + '" value="' + C.num(base + off0, 2) + '"><button type="button" data-cal="1" aria-label="Más">+</button></div><span class="unit hint">' + esc(g.unidad) + '</span></div>' +
      '<span class="hint">Sin ajuste, la app sugiere <b>' + C.fmtSetting(g, base).main + '</b>.</span></div></div>';
    C.sheet.open({
      title: 'Mi ajuste', body,
      foot: '<button class="btn ghost" data-reset>Restablecer</button><button class="btn" data-ok>Guardar</button>',
      onMount(s) {
        const inp = C.$('#cal-v', s.el);
        s.el.addEventListener('click', (e) => {
          const c = e.target.closest('[data-cal]');
          if (c) { inp.value = C.num(Math.round((parseFloat(String(inp.value).replace(',', '.')) + Number(c.dataset.cal) * g.paso) * 1000) / 1000, 2); return; }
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
  function chuleta(g, off) {
    return '<div class="ajustes">' + C.GRIND_LEVELS.map((l) => {
      const v = C.settingFor(g, l.um, off);
      const f = C.fmtSetting(g, v.value);
      return '<div style="grid-template-columns:1fr auto"><span><b>' + esc(l.nombre) + '</b> <span class="hint">· ' + esc(l.desc.toLowerCase()) + (v.tooFine ? ' · poco recomendable' : '') + '</span></span><span class="mono"><b>' + esc(f.main) + '</b>' + (f.extra ? ' <span class="hint">' + esc(f.extra) + '</span>' : '') + '</span></div>';
    }).join('') + '</div>';
  }

  function render() {
    const view = C.$('#view');
    const st = S();
    C.applyAccent(null);
    const g = C.grinder(st.settings.grinder);
    const off = st.settings.offsets[g.id] || 0;
    const set = st.settings;
    view.innerHTML =
      '<div class="view-head"><div><span class="eyebrow">Tu configuración</span><h1>Equipo</h1></div></div>' +
      '<div class="stack">' +

      '<section><div class="sec-head"><h3>Molino</h3></div><div class="stack-s">' +
      '<button class="row-btn" data-act="grinder"><div class="r-body"><span class="r-k">Molino principal</span><span class="r-v">' + esc(g.nombre) + '</span><span class="r-s">' + esc(g.unidad) + ' · ' + (g.confianza === 'media' ? 'tabla razonable' : 'tabla aproximada, calibra') + '</span></div><span class="chev" aria-hidden="true">›</span></button>' +
      '<button class="row-btn" data-act="calibrar"><div class="r-body"><span class="r-k">Mi ajuste</span><span class="r-v">' + (off ? (off > 0 ? '+' : '') + num(off, 2) + ' ' + esc(g.unidad) + ' sobre la tabla' : 'Sin calibrar') + '</span><span class="r-s">Corrige las moliendas según lo que a ti te funciona</span></div><span class="chev" aria-hidden="true">›</span></button>' +
      '<p class="hint">' + esc(g.nota) + '</p>' +
      '<div><div class="label" style="margin-bottom:6px">Chuleta de tu molino</div>' + chuleta(g, off) + '</div></div></section>' +

      '<section><div class="sec-head"><h3>Mis cafés</h3><button class="btn sm soft" data-act="bean-new">+ Agregar</button></div><div class="cards-grid stack-s">' +
      (st.beans.length ? st.beans.map((b) => {
        const d = C.roastAgeDays(b);
        return '<button class="row-btn" data-act="bean" data-id="' + esc(b.id) + '">' + C.beanThumb(b) + '<div class="r-body"><span class="r-v">' + esc(b.nombre) + '</span><span class="r-s">' + esc([b.tostador, C.ROASTS[b.tueste] ? 'tueste ' + C.ROASTS[b.tueste].nombre.toLowerCase() : '', d != null ? 'hace ' + d + ' d' : ''].filter(Boolean).join(' · ')) + '</span></div><span class="dot" style="--c:' + C.beanColor(b) + '"></span><span class="chev" aria-hidden="true">›</span></button>';
      }).join('') : '<div class="empty" style="grid-column:1/-1"><p>Aún no tienes cafés guardados. Agrégalos para que la app ajuste temperatura y molienda al tueste y a la frescura.</p></div>') +
      '</div></section>' +

      '<section><div class="sec-head"><h3>Preferencias</h3></div><div class="card">' +
      '<div class="field" style="padding-bottom:12px"><span class="label">Tema</span><div class="seg" id="theme-seg">' + [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, n]) => '<button data-theme="' + k + '" aria-pressed="' + (set.theme === k) + '">' + n + '</button>').join('') + '</div></div>' +
      '<label class="switch"><span>Sonido en el temporizador<small>Un aviso al cambiar de paso</small></span><input type="checkbox" data-pref="sound" ' + (set.sound ? 'checked' : '') + '></label>' +
      '<label class="switch"><span>Vibración<small>Solo en teléfonos que lo permiten</small></span><input type="checkbox" data-pref="vibrate" ' + (set.vibrate ? 'checked' : '') + '></label>' +
      '<label class="switch"><span>Mantener pantalla encendida<small>Mientras preparas, para no tocarla con las manos mojadas</small></span><input type="checkbox" data-pref="wake" ' + (set.wake ? 'checked' : '') + '></label>' +
      '</div></section>' +

      '<section><div class="sec-head"><h3>Tus datos</h3></div><div class="card stack-s">' +
      '<p class="hint">Todo se guarda solo en este dispositivo: no hay cuenta ni servidor. Haz un respaldo de vez en cuando, o para pasar tus datos a otro teléfono.</p>' +
      '<div class="grid2"><button class="btn soft" data-act="export">Descargar respaldo</button><label class="btn ghost" style="cursor:pointer">Importar respaldo<input type="file" accept="application/json,.json" id="imp" class="sr"></label></div>' +
      '<button class="btn danger" data-act="wipe">Borrar todo y empezar de cero</button></div></section>' +

      '<section class="fuente"><div class="sec-head"><h3 style="color:var(--ink)">Acerca de</h3></div><p>Bitácora de Café · versión 1.0. Las recetas populares están adaptadas de fuentes públicas (cada una indica la suya). Temperaturas, moliendas y clics son puntos de partida: cada molino, cada tueste y cada agua se desvían un poco. Calibra con tu primer café y anota qué funciona.</p>' +
      '<p style="margin-top:8px">¿Instalarla como app? En el teléfono, abre esta página y usa "Agregar a pantalla de inicio" (iPhone: botón compartir; Android: menú ⋮).</p></section>' +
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
      let body = '';
      [['manual', 'Manuales'], ['electrico', 'Eléctricos'], ['otro', 'Otros']].forEach(([tp, n]) => {
        const list = C.GRINDERS.filter((g) => g.tipo === tp);
        body += '<div class="group-title">' + n + '</div><div class="stack-s">' + list.map((g) => '<button class="opt" data-id="' + g.id + '" aria-pressed="' + (g.id === sel) + '"><span class="opt-name">' + esc(g.nombre) + '</span><div class="opt-sub">' + esc(g.unidad) + ' · tabla ' + (g.confianza === 'media' ? 'razonable' : 'aproximada') + '</div></button>').join('') + '</div>';
      });
      C.sheet.open({ title: 'Elige tu molino', body, onMount(s) { s.el.addEventListener('click', (ev) => { const b = ev.target.closest('.opt[data-id]'); if (!b) return; st.settings.grinder = b.dataset.id; C.store.save(); s.close(); render(); }); } });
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
