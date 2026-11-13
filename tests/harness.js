/* Carga el código real de la app en un contexto aislado (sin navegador) para las pruebas. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');

function loadApp(files) {
  const store = {};
  const ctx = {
    console, URL, Date, Math, JSON, Number, String, Object, Array, Set, Symbol, Promise, Error, isNaN, isFinite, parseFloat, parseInt,
    setTimeout, clearTimeout, setInterval, clearInterval,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    document: { addEventListener() {}, querySelector: () => null, documentElement: { getAttribute: () => null, style: { setProperty() {} } } },
    matchMedia: () => ({ matches: false }), navigator: {}
  };
  ctx.window = ctx; ctx.window.addEventListener = () => {};
  vm.createContext(ctx);
  (files || ['data', 'engine', 'schema', 'store', 'ui', 'patron', 'cronometro']).forEach((f) =>
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f + '.js'), 'utf8'), ctx, { filename: f + '.js' }));
  return { C: ctx.Cafe, store };
}

function suite(name) {
  let pass = 0, fail = 0;
  const ok = (label, cond) => { if (cond) pass++; else { fail++; console.log('  FAIL', label); } };
  const done = () => { console.log(name + ': ' + pass + ' ok, ' + fail + ' fallidas'); return fail; };
  return { ok, done };
}

module.exports = { loadApp, suite };
