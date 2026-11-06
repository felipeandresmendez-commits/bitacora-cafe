/* Estado persistente en localStorage. Todo queda en el dispositivo; no hay servidor ni cuentas. */
(function () {
  const C = window.Cafe;
  const KEY = 'bitacora-cafe.v1';
  const OLD_KEY = 'bitacora-v60'; // de la versión anterior (artefacto), solo para migrar preferencias

  const DATA_V = 2;
  const defaults = () => ({
    v: DATA_V,
    settings: { grinder: 'c3s', offsets: {}, theme: 'auto', sound: true, vibrate: true, wake: true },
    session: { metodo: 'v60', receta: 'v60-hoffmann-ultimate', bean: '', dosis: null, tune: 'equilibrado' },
    beans: C.SEED_BEANS.map((b) => Object.assign({}, b)),
    recipes: [],
    favorites: [],
    brews: [],
    active: null
  });

  /* Combina datos ya validados por C.schema con los valores por defecto */
  function merge(clean) {
    const d = defaults();
    const out = Object.assign(d, clean);
    out.v = DATA_V;
    out.settings = Object.assign(defaults().settings, clean.settings || {});
    out.settings.offsets = Object.assign({}, (clean.settings && clean.settings.offsets) || {});
    out.session = Object.assign(defaults().session, clean.session || {});
    return out;
  }

  /* v1 → v2: cambiaron las tablas de algunos molinos. "Mi ajuste" guarda un desvío sobre la tabla,
     así que se recalcula para conservar el ajuste REAL que el usuario calibró a molienda media (550 µm).
     base = valor de la tabla v1 a 550 µm; escala convierte unidades (S5 Pro: clics → décimas del dial). */
  const V1_BASE = { c3s: [16, 1], s5: [68, 0.1], comandante: [24, 1], jxpro: [60, 1], k6: [75, 1], ode: [4, 1] };
  function migrate(st, fromV) {
    if (fromV >= 2) return;
    const off = st.settings.offsets;
    Object.keys(V1_BASE).forEach((id) => {
      if (typeof off[id] !== 'number') return;
      const g = C.grinder(id);
      const [base, escala] = V1_BASE[id];
      const real = (base + off[id]) * escala;
      const nuevo = Math.round((real - C.settingFor(g, 550, 0).value) / g.paso) * g.paso;
      if (Math.abs(nuevo) < 1e-6) delete off[id]; else off[id] = Math.round(nuevo * 1000) / 1000;
    });
  }

  let mem = null; // respaldo si localStorage no está disponible
  let state = defaults();

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = mem; }
    if (raw) {
      try {
        /* Modo tolerante: si algo guardado está corrupto o fue manipulado, se descarta solo eso */
        const clean = C.schema.state(JSON.parse(raw), { lenient: true });
        state = merge(clean);
        migrate(state, clean.v || 1);
      } catch (e) { state = defaults(); }
    } else {
      /* Primera vez: rescata el molino y el café elegidos en la versión anterior */
      try {
        const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
        if (old) {
          if (old.molino === 's5') state.settings.grinder = 's5';
          const map = { cheraka: 'seed-cheraka', limu: 'seed-limu', tarrazu: 'seed-tarrazu', qawale: 'seed-qawale', huila: 'seed-huila', wineyeast: 'seed-wineyeast' };
          if (map[old.cafe]) state.session.bean = map[old.cafe];
          if (old.dosis) state.session.dosis = Number(old.dosis) || null;
        }
      } catch (e) {}
    }
    sanitize();
  }

  function sanitize() {
    if (!C.GRINDERS.some((g) => g.id === state.settings.grinder)) state.settings.grinder = 'c3s';
    const s = state.session;
    if (!C.METHODS.some((m) => m.id === s.metodo)) s.metodo = 'v60';
    const rec = C.recipeById(state, s.receta);
    if (!rec || rec.metodo !== s.metodo) {
      const first = C.allRecipes(state).find((r) => r.metodo === s.metodo);
      s.receta = first ? first.id : '';
      s.dosis = null;
    }
    if (s.bean && !state.beans.some((b) => b.id === s.bean)) s.bean = '';
    if (!C.TUNES.some((t) => t.id === s.tune)) s.tune = 'equilibrado';
  }

  let timer = null;
  function save() {
    clearTimeout(timer);
    timer = setTimeout(saveNow, 150);
  }
  function saveNow() {
    clearTimeout(timer);
    const raw = JSON.stringify(state);
    try { localStorage.setItem(KEY, raw); } catch (e) { mem = raw; }
  }
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

  C.store = {
    get: () => state,
    load, save, saveNow, sanitize,
    reset() { state = defaults(); sanitize(); saveNow(); },
    export() {
      return JSON.stringify({ app: 'bitacora-cafe', exportado: new Date().toISOString(), datos: state }, null, 2);
    },
    /* Modo estricto: cualquier campo con tipo o rango inválido rechaza el archivo completo
       y el estado actual queda intacto. Lanza C.schema.Invalid con el motivo. */
    import(text) {
      if (typeof text !== 'string' || text.length > C.schema.MAX_IMPORT_BYTES) throw new C.schema.Invalid('El archivo es demasiado grande (máximo 5 MB)');
      let obj;
      try { obj = JSON.parse(text); } catch (e) { throw new C.schema.Invalid('El archivo no es JSON válido'); }
      const wrapped = obj && typeof obj === 'object' && !Array.isArray(obj) && Object.prototype.hasOwnProperty.call(obj, 'datos');
      if (wrapped && obj.app !== 'bitacora-cafe') throw new C.schema.Invalid('El archivo no es un respaldo de la Bitácora');
      const clean = C.schema.state(wrapped ? obj.datos : obj, { lenient: false });
      const next = merge(clean);
      migrate(next, clean.v || 1);
      next.active = null;
      state = next;
      sanitize();
      saveNow();
    }
  };
})();
