/* Estado persistente en localStorage. Todo queda en el dispositivo; no hay servidor ni cuentas. */
(function () {
  const C = window.Cafe;
  const KEY = 'bitacora-cafe.v1';
  const OLD_KEY = 'bitacora-v60'; // de la versión anterior (artefacto), solo para migrar preferencias

  const DATA_V = 3;
  const defaults = () => ({
    v: DATA_V,
    settings: { grinder: 'c3s', offsets: {}, theme: 'auto', sound: true, vibrate: true, wake: true, favMetodo: 'v60', metodos: ['v60', 'aeropress', 'espresso'] },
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

  /* Cuando cambia la tabla de un molino, "Mi ajuste" (un desvío sobre la tabla) se recalcula para
     conservar el ajuste REAL que el usuario calibró a molienda media (550 µm).
     [base, escala]: valor de la tabla anterior a 550 µm; escala convierte unidades (S5 Pro: clics → décimas).
     v1 → v2: Timemore, Comandante, JX-Pro, K6 y Ode. v2 → v3: Niche Zero (pasa a la guía oficial). */
  const BASE_V1 = { c3s: [16, 1], s5: [68, 0.1], comandante: [24, 1], jxpro: [60, 1], k6: [75, 1], ode: [4, 1] };
  const BASE_V2 = { niche: [27, 1] };
  function migrate(st, fromV) {
    if (fromV >= DATA_V) return;
    const table = Object.assign({}, fromV < 3 ? BASE_V2 : {}, fromV < 2 ? BASE_V1 : {});
    const off = st.settings.offsets;
    Object.keys(table).forEach((id) => {
      if (typeof off[id] !== 'number') return;
      const g = C.grinder(id);
      const [base, escala] = table[id];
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
    /* Métodos: el favorito siempre existe y va primero en la fila principal; sin repetidos ni ids inventados */
    const ids = C.METHODS.map((m) => m.id);
    const cfg = state.settings;
    if (!ids.includes(cfg.favMetodo)) cfg.favMetodo = 'v60';
    cfg.metodos = [cfg.favMetodo].concat((Array.isArray(cfg.metodos) ? cfg.metodos : []).filter((id, i, a) => ids.includes(id) && id !== cfg.favMetodo && a.indexOf(id) === i));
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
    /* Al abrir la app se entra directo al método favorito (con su primera receta) */
    openFavorite() {
      const s = state.session;
      if (s.metodo === state.settings.favMetodo) return;
      s.metodo = state.settings.favMetodo; s.receta = ''; s.dosis = null;
      sanitize();
    },
    /* Fila principal de métodos: fija o quita un método (el favorito no se puede quitar) */
    pinMetodo(id, on) {
      const cfg = state.settings;
      if (!C.METHODS.some((m) => m.id === id) || id === cfg.favMetodo) return false;
      cfg.metodos = cfg.metodos.filter((x) => x !== id);
      if (on) cfg.metodos.push(id);
      sanitize();
      return true;
    },
    /* Elige el método favorito: pasa a ser el primero de la fila y se muestra siempre */
    setFavMetodo(id) {
      if (!C.METHODS.some((m) => m.id === id)) return false;
      state.settings.favMetodo = id;
      sanitize();
      return true;
    },
    /* Descuenta gramos de la bolsa de un café (sin bajar de 0). Devuelve el inventario o null si no lleva control. */
    descontar(beanId, gramos) {
      const b = beanId ? state.beans.find((x) => x.id === beanId) : null;
      if (!b || typeof b.pesoRestante !== 'number' || !(gramos > 0)) return null;
      b.pesoRestante = Math.max(0, Math.round((b.pesoRestante - gramos) * 10) / 10);
      return C.inventario(b, gramos);
    },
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
