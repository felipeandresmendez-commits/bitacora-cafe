/* Esquemas estrictos de los datos guardados. Se usan al importar un respaldo (modo estricto: cualquier
   campo inválido rechaza el archivo), al cargar desde localStorage (modo tolerante: descarta solo lo
   inválido y conserva el resto) y en los editores antes de guardar. Solo se copian los campos conocidos. */
(function () {
  const C = window.Cafe;

  class Invalid extends Error {}
  const OMIT = Symbol('omit');
  let lenient = false;

  const fail = (path, msg) => { throw new Invalid(path + ': ' + msg); };
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  const CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g; // conserva \t, \n y \r
  const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const PHOTO_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
  const SEED_PHOTO_RE = /^assets\/cafes\/[a-z0-9-]{1,40}\.(?:jpg|png|webp)$/;
  const T_MAX = 172800; // 48 h en segundos

  /* ---------- Validadores básicos ---------- */
  const str = (max, min = 0) => (v, p) => {
    if (typeof v !== 'string') fail(p, 'debe ser texto');
    const s = v.replace(CTRL, '').trim();
    if (s.length < min) fail(p, min === 1 ? 'no puede estar vacío' : 'muy corto');
    if (s.length > max) fail(p, 'supera ' + max + ' caracteres');
    return s;
  };
  const num = (min, max, int) => (v, p) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) fail(p, 'debe ser un número');
    if (int && !Number.isInteger(v)) fail(p, 'debe ser un número entero');
    if (v < min || v > max) fail(p, 'fuera de rango (' + min + ' a ' + max + ')');
    return v;
  };
  const bool = (v, p) => { if (typeof v !== 'boolean') fail(p, 'debe ser verdadero o falso'); return v; };
  const oneOf = (list) => (v, p) => {
    const l = typeof list === 'function' ? list() : list;
    if (!l.includes(v)) fail(p, 'valor no permitido');
    return v;
  };
  const id = (v, p) => { if (typeof v !== 'string' || !ID_RE.test(v)) fail(p, 'identificador no válido'); return v; };
  const idOrEmpty = (v, p) => (v === '' ? '' : id(v, p));
  const isoTs = (v, p) => { if (typeof v !== 'string' || v.length > 40 || isNaN(Date.parse(v))) fail(p, 'fecha no válida'); return v; };
  const ymd = (v, p) => {
    if (v === '') return '';
    if (typeof v !== 'string' || !DATE_RE.test(v) || isNaN(Date.parse(v + 'T12:00:00'))) fail(p, 'fecha no válida (AAAA-MM-DD)');
    return v;
  };
  const httpsUrl = (v, p) => {
    if (typeof v !== 'string' || v.length > 500) fail(p, 'URL no válida');
    let u;
    try { u = new URL(v); } catch (e) { fail(p, 'URL no válida'); }
    if (u.protocol !== 'https:') fail(p, 'solo se permiten enlaces https');
    return u.href;
  };
  const photo = (v, p) => {
    if (v === '') return '';
    if (typeof v !== 'string' || v.length > 400000 || !(PHOTO_RE.test(v) || SEED_PHOTO_RE.test(v))) fail(p, 'foto no válida');
    return v;
  };

  /* ---------- Combinadores ---------- */
  /* Campo opcional: si falta usa el valor por defecto (u omite el campo). En modo tolerante, si es inválido también. */
  const opt = (fn, def) => (v, p) => {
    const fallback = () => (def === undefined ? OMIT : typeof def === 'function' ? def() : def);
    if (v === undefined) return fallback();
    if (!lenient) return fn(v, p);
    try { return fn(v, p); } catch (e) { if (e instanceof Invalid) return fallback(); throw e; }
  };
  const nullable = (fn) => (v, p) => (v === null ? null : fn(v, p));
  const obj = (shape, after) => (v, p) => {
    if (!isObj(v)) fail(p, 'debe ser un objeto');
    const out = {};
    Object.keys(shape).forEach((k) => {
      const r = shape[k](own(v, k), p + '.' + k);
      if (r !== OMIT) out[k] = r;
    });
    return after ? after(out, p) : out;
  };
  /* Lista: en modo estricto falla con el primer elemento inválido; en tolerante lo descarta. */
  const arr = (item, max, o = {}) => (v, p) => {
    if (!Array.isArray(v)) fail(p, 'debe ser una lista');
    if (v.length > max && !lenient) fail(p, 'demasiados elementos (máximo ' + max + ')');
    const out = [];
    const seen = new Set();
    v.slice(0, max).forEach((x, i) => {
      const ip = p + '[' + i + ']';
      let r;
      try { r = item(x, ip); } catch (e) { if (lenient && e instanceof Invalid) return; throw e; }
      if (o.uniqueBy) {
        const k = o.uniqueBy(r);
        if (seen.has(k)) { if (lenient) return; fail(ip, 'identificador repetido'); }
        seen.add(k);
      }
      out.push(r);
    });
    if (o.min && out.length < o.min) fail(p, 'necesita al menos ' + o.min + ' elemento(s)');
    return out;
  };
  const record = (keyOk, val, max) => (v, p) => {
    if (!isObj(v)) fail(p, 'debe ser un objeto');
    const out = {};
    Object.keys(v).slice(0, max).forEach((k) => {
      const kp = p + '.' + k;
      try {
        if (!keyOk(k)) fail(kp, 'clave no permitida');
        out[k] = val(v[k], kp);
      } catch (e) { if (!(lenient && e instanceof Invalid)) throw e; }
    });
    return out;
  };

  /* ---------- Listas permitidas (se leen al validar, cuando data.js ya cargó) ---------- */
  const GRINDER_IDS = () => C.GRINDERS.map((g) => g.id);
  const METHOD_IDS = () => C.METHODS.map((m) => m.id);
  const TUNE_IDS = () => C.TUNES.map((t) => t.id);
  const ROAST_IDS = () => Object.keys(C.ROASTS);
  const TAG_IDS = () => (C.TAGS || []).map((t) => t[0]);
  const STEP_KINDS = ['pour', 'swirl', 'stir', 'wait', 'press', 'end'];
  const BUILTIN_IDS = () => C.RECIPES.map((r) => r.id);
  const PROCESO_IDS = () => C.PROCESOS.map((x) => x.id);
  const PATRON_IDS = () => Object.keys(C.PATRONES);
  const DIAG_IDS = () => C.DIAGS.map((x) => x.id);
  const gramos = nullable(num(0, 10000));

  /* ---------- Esquemas del dominio ---------- */
  const settings = obj({
    grinder: opt(oneOf(GRINDER_IDS)),
    offsets: opt(record((k) => GRINDER_IDS().includes(k), num(-100, 100), 50)),
    theme: opt(oneOf(['auto', 'light', 'dark'])),
    sound: opt(bool), vibrate: opt(bool), wake: opt(bool),
    favMetodo: opt(oneOf(METHOD_IDS)),
    metodos: opt(arr(oneOf(METHOD_IDS), 20, { uniqueBy: (m) => m }))
  });

  const session = obj({
    metodo: opt(oneOf(METHOD_IDS)),
    receta: opt(idOrEmpty),
    bean: opt(idOrEmpty),
    dosis: opt(nullable(num(0.5, 500))),
    tune: opt(oneOf(TUNE_IDS)),
    modo: opt(oneOf(['cafe', 'agua']))
  });

  const bean = obj({
    id,
    nombre: str(80, 1),
    tostador: opt(str(80), ''),
    detalle: opt(str(120), ''),
    notas: opt(str(200), ''),
    tueste: opt(oneOf(ROAST_IDS), 'medio'),
    fechaTueste: opt(ymd, ''),
    color: opt(num(0, C.ACCENTS.length - 1, true), 0),
    foto: opt(photo, ''),
    fermentado: opt(bool, false),
    proceso: opt(oneOf(PROCESO_IDS)),
    pesoInicial: opt(gramos, null),
    pesoRestante: opt(gramos, null)
  }, (b) => {
    /* Inventario coherente: nunca quedan más gramos que los de la bolsa */
    if (typeof b.pesoInicial === 'number' && typeof b.pesoRestante === 'number' && b.pesoRestante > b.pesoInicial) b.pesoRestante = b.pesoInicial;
    return b;
  });

  const recipeStep = obj({
    kind: oneOf(STEP_KINDS),
    t: num(0, T_MAX),
    dur: opt(num(0, T_MAX), 0),
    text: opt(str(300), ''),
    to: opt(num(0, 1)),
    pat: opt(oneOf(PATRON_IDS))
  }, (s, p) => {
    if (s.kind === 'pour' && s.to === undefined) fail(p + '.to', 'un vertido necesita su porcentaje de agua');
    if (s.kind !== 'pour') delete s.to;
    /* El patrón debe ser coherente con el tipo de paso (vertido, giro o remoción); si no, se descarta */
    if (s.pat !== undefined && !(C.PATRON_KIND[s.kind] || []).includes(s.pat)) delete s.pat;
    return s;
  });

  const recipe = obj({
    id,
    custom: opt(bool, true),
    metodo: oneOf(METHOD_IDS),
    nombre: str(120, 1),
    autor: opt(str(80), 'Mía'),
    tipo: opt(str(80), 'Mi receta'),
    popular: opt(bool, false),
    desc: opt(str(400), ''),
    dosis: num(0.5, 500),
    ratio: num(1, 30),
    hielo: opt(num(0, 0.6), 0),
    temp: nullable(num(50, 100)),
    grind: num(50, 3000),
    fin: num(0, T_MAX),
    long: opt(bool, false),
    steps: arr(recipeStep, 60, { min: 1 }),
    tips: opt(arr(str(500), 30), () => []),
    fuente: opt(nullable(obj({ txt: str(160, 1), url: opt(httpsUrl) })), null),
    perfil: opt(str(300), ''),
    ideal: opt(str(300), ''),
    tonica: opt(nullable(obj({ base: opt(nullable(num(1, 1000)), null), factor: num(0.5, 8) })), null)
  }, (r, p) => {
    if (BUILTIN_IDS().includes(r.id)) fail(p + '.id', 'coincide con una receta incluida');
    r.custom = true; r.popular = false;
    return r;
  });

  const snapStep = obj({
    kind: oneOf(STEP_KINDS),
    t: num(0, T_MAX),
    dur: opt(num(0, T_MAX)),
    titulo: opt(str(300)),
    detalle: opt(str(300)),
    total: opt(num(0, 20000)),
    prevTotal: opt(num(0, 20000)),
    agua: opt(num(-20000, 20000)),
    text: opt(str(300)),
    pat: opt(oneOf(PATRON_IDS))
  });

  const snapShape = {
    recetaId: id,
    nombre: str(120, 1),
    metodo: oneOf(METHOD_IDS),
    autor: opt(str(80), ''),
    beanId: opt(idOrEmpty, ''),
    beanNombre: opt(str(80), ''),
    color: opt(nullable(num(0, C.ACCENTS.length - 1, true)), null),
    grinderId: id,
    grinderNombre: str(80, 1),
    dosis: num(0.5, 500),
    agua: num(0, 20000),
    hielo: opt(num(0, 20000), 0),
    tonica: opt(num(0, 20000), 0),
    temp: nullable(num(0, 100)),
    um: opt(num(0, 5000)),
    settingMain: str(20, 1),
    settingExtra: opt(str(40), ''),
    unidad: str(20, 1),
    tune: opt(oneOf(TUNE_IDS), 'equilibrado'),
    total: num(0, T_MAX),
    largo: opt(bool, false),
    unit: oneOf(['g', 'ml']),
    pasos: arr(snapStep, 80, { min: 1 })
  };
  const snapshot = obj(snapShape);

  const brew = obj(Object.assign({}, snapShape, {
    id,
    ts: isoTs,
    tiempo: opt(nullable(num(0, T_MAX)), null),
    rating: opt(num(0, 5, true), 0),
    tags: opt(arr(oneOf(TAG_IDS), 20, { uniqueBy: (t) => t }), () => []),
    notas: opt(str(2000), ''),
    diagnostico: opt(oneOf(DIAG_IDS)),
    consejo: opt(str(300), '')
  }));

  const active = obj({
    titulo: str(120, 1),
    snap: snapshot,
    estado: oneOf(['listo', 'corriendo', 'pausa', 'terminado']),
    inicioTs: opt(nullable(num(0, 1e14)), null),
    pausado: opt(num(0, 1e12), 0),
    pausaTs: opt(nullable(num(0, 1e14)), null),
    final: opt(nullable(num(0, T_MAX)), null)
  });

  const byId = { uniqueBy: (x) => x.id };
  const stateShape = obj({
    v: opt(num(1, 99, true)),
    settings: opt(settings),
    session: opt(session),
    beans: opt(arr(bean, 300, byId)),
    recipes: opt(arr(recipe, 500, byId)),
    favorites: opt(arr(id, 1000, { uniqueBy: (x) => x }), () => []),
    brews: opt(arr(brew, 10000, byId)),
    active: opt(nullable(active), null)
  });

  /* Ejecuta un validador en el modo indicado y devuelve el valor limpio (o lanza Invalid). */
  function run(fn, value, path, isLenient) {
    const prev = lenient;
    lenient = !!isLenient;
    try { return fn(value, path); } finally { lenient = prev; }
  }

  C.schema = {
    Invalid,
    MAX_IMPORT_BYTES: 5 * 1024 * 1024,
    /* Estado completo. lenient=true: descarta lo inválido (carga local). false: rechaza (importar). */
    state(raw, o) {
      const isLenient = !!(o && o.lenient);
      if (isLenient) {
        let out;
        try { out = run(stateShape, raw, 'datos', true); } catch (e) { if (e instanceof Invalid) return {}; throw e; }
        return out;
      }
      if (!isObj(raw) || !['settings', 'session', 'beans', 'recipes', 'brews'].some((k) => own(raw, k) !== undefined)) {
        throw new Invalid('El archivo no contiene datos de la Bitácora');
      }
      return run(stateShape, raw, 'datos', false);
    },
    recipe: (r) => run(recipe, r, 'receta', false),
    bean: (b) => run(bean, b, 'café', false),
    brew: (b) => run(brew, b, 'registro', false)
  };
})();
