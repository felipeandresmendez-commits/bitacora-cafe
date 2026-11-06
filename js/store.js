/* Estado persistente en localStorage. Todo queda en el dispositivo; no hay servidor ni cuentas. */
(function () {
  const C = window.Cafe;
  const KEY = 'bitacora-cafe.v1';
  const OLD_KEY = 'bitacora-v60'; // de la versión anterior (artefacto), solo para migrar preferencias

  const defaults = () => ({
    v: 1,
    settings: { grinder: 'c3s', offsets: {}, theme: 'auto', sound: true, vibrate: true, wake: true },
    session: { metodo: 'v60', receta: 'v60-hoffmann-ultimate', bean: '', dosis: null, tune: 'equilibrado' },
    beans: C.SEED_BEANS.map((b) => Object.assign({}, b)),
    recipes: [],
    favorites: [],
    brews: [],
    active: null
  });

  let mem = null; // respaldo si localStorage no está disponible
  let state = defaults();

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = mem; }
    if (raw) {
      try {
        const saved = JSON.parse(raw);
        state = Object.assign(defaults(), saved);
        state.settings = Object.assign(defaults().settings, saved.settings || {});
        state.session = Object.assign(defaults().session, saved.session || {});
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
    import(text) {
      const obj = JSON.parse(text);
      const d = obj && obj.datos ? obj.datos : obj;
      if (!d || typeof d !== 'object' || !Array.isArray(d.brews || [])) throw new Error('Archivo no válido');
      state = Object.assign(defaults(), d);
      state.settings = Object.assign(defaults().settings, d.settings || {});
      state.session = Object.assign(defaults().session, d.session || {});
      state.active = null;
      sanitize();
      saveNow();
    }
  };
})();
