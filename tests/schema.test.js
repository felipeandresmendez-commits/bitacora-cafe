const { loadApp } = require('./harness');
const { C, store } = loadApp();
let pass = 0, failn = 0;
const ok = (name, cond) => { if (cond) pass++; else { failn++; console.log('FAIL', name); } };
const throws = (name, fn) => { try { fn(); failn++; console.log('FAIL (no lanzó)', name); } catch (e) { ok(name + ' -> ' + e.message, e instanceof C.schema.Invalid); } };

C.store.load();
const st = C.store.get();
// Brew real generado por el motor
const rec = C.RECIPES[0];
const r = C.compute({ recipe: rec, dosis: 15, tune: 'equilibrado', grinder: C.grinder('c3s'), offset: 0, bean: st.beans[0] });
const brew = Object.assign({}, C.snapshot(r), { id: C.uid(), ts: new Date().toISOString(), tiempo: 200, rating: 4, tags: ['dulce'], notas: 'Rica\nOtra línea' });
ok('brew real valida', !!C.schema.brew(JSON.parse(JSON.stringify(brew))));
// Todas las recetas incluidas con todos los molinos generan snapshots válidos
let allOk = true;
C.RECIPES.forEach((rc) => C.GRINDERS.forEach((g) => { try { C.schema.brew(JSON.parse(JSON.stringify(Object.assign({}, C.snapshot(C.compute({ recipe: rc, dosis: rc.dosis, tune: 'intenso', grinder: g, offset: 0, bean: null })), { id: 'x1', ts: new Date().toISOString() })))); } catch (e) { allOk = false; console.log(rc.id, g.id, e.message); } }));
ok('todas las recetas x molinos -> snapshot válido', allOk);
// Receta propia como la guarda el editor (copia de una incluida)
const custom = { id: C.uid(), custom: true, metodo: rec.metodo, nombre: rec.nombre + ' (mía)', autor: 'Mía', tipo: 'Mi receta', popular: false, desc: 'x', dosis: 15, ratio: 16.67, temp: 93, grind: 550, fin: 210, long: false, steps: rec.steps.map((s) => ({ kind: s.kind, t: s.t, dur: s.dur, text: '', ...(s.kind === 'pour' ? { to: s.to } : {}) })), tips: ['a'], fuente: null };
ok('receta propia valida', !!C.schema.recipe(custom));

// Ida y vuelta: exportar -> importar
st.brews.push(brew); st.recipes.push(custom); st.favorites.push(custom.id); st.settings.offsets.c3s = 1.5;
st.active = { titulo: 'X', snap: C.snapshot(r), estado: 'corriendo', inicioTs: Date.now(), pausado: 0, pausaTs: null, final: null };
const exp = C.store.export();
C.store.import(exp);
const st2 = C.store.get();
ok('import conserva brews', st2.brews.length === 1 && st2.brews[0].notas === 'Rica\nOtra línea');
ok('import conserva receta y favorito', st2.recipes.length === 1 && st2.favorites[0] === custom.id);
ok('import conserva offsets', st2.settings.offsets.c3s === 1.5);
ok('import descarta active', st2.active === null);
ok('import conserva cafés semilla con foto assets/', st2.beans.length === C.SEED_BEANS.length && st2.beans[0].foto.startsWith('assets/'));

// Ataques / datos inválidos: deben rechazarse y dejar el estado intacto
const base = JSON.parse(exp).datos;
const mut = (fn) => { const d = JSON.parse(JSON.stringify(base)); fn(d); return JSON.stringify({ app: 'bitacora-cafe', datos: d }); };
const before = JSON.stringify(C.store.get());
throws('temp con HTML', () => C.store.import(mut((d) => { d.brews[0].temp = '<img src=x onerror=alert(1)>'; })));
throws('agua como string', () => C.store.import(mut((d) => { d.brews[0].agua = '250'; })));
throws('dosis negativa', () => C.store.import(mut((d) => { d.recipes[0].dosis = -5; })));
throws('ratio Infinity (null en JSON)', () => C.store.import(mut((d) => { d.recipes[0].ratio = null; })));
throws('rating 9', () => C.store.import(mut((d) => { d.brews[0].rating = 9; })));
throws('tag desconocido', () => C.store.import(mut((d) => { d.brews[0].tags = ['<b>']; })));
throws('notas > 2000', () => C.store.import(mut((d) => { d.brews[0].notas = 'a'.repeat(2001); })));
throws('foto javascript:', () => C.store.import(mut((d) => { d.beans[0].foto = 'javascript:alert(1)'; })));
throws('foto data:svg', () => C.store.import(mut((d) => { d.beans[0].foto = 'data:image/svg+xml;base64,PHN2Zz4='; })));
throws('fuente url javascript:', () => C.store.import(mut((d) => { d.recipes[0].fuente = { txt: 'x', url: 'javascript:alert(1)' }; })));
throws('id con comillas', () => C.store.import(mut((d) => { d.brews[0].id = '" onmouseover="x'; })));
throws('metodo inventado', () => C.store.import(mut((d) => { d.brews[0].metodo = 'sifon'; })));
throws('receta que pisa una incluida', () => C.store.import(mut((d) => { d.recipes[0].id = C.RECIPES[0].id; })));
throws('ids repetidos', () => C.store.import(mut((d) => { d.brews.push(d.brews[0]); })));
throws('grinder inexistente', () => C.store.import(mut((d) => { d.settings.grinder = 'nope'; })));
throws('offset de molino desconocido', () => C.store.import(mut((d) => { d.settings.offsets.evil = 1; })));
throws('fecha de tueste inválida', () => C.store.import(mut((d) => { d.beans[0].fechaTueste = '2026-13-45'; })));
throws('pasos vacíos', () => C.store.import(mut((d) => { d.recipes[0].steps = []; })));
throws('vertido sin to', () => C.store.import(mut((d) => { delete d.recipes[0].steps[0].to; })));
throws('app distinta', () => C.store.import(JSON.stringify({ app: 'otra', datos: base })));
throws('JSON roto', () => C.store.import('{nope'));
throws('objeto sin datos', () => C.store.import('{"hola":1}'));
throws('demasiado grande', () => C.store.import(' '.repeat(5 * 1024 * 1024 + 1)));
ok('estado intacto tras rechazos', JSON.stringify(C.store.get()) === before);

// Whitelist: campos desconocidos y __proto__ se eliminan
C.store.import(mut((d) => { d.evil = 1; d.brews[0].extra = '<script>'; d.settings.__proto__x = 1; }));
const st3 = C.store.get();
ok('descarta campos desconocidos', !('evil' in st3) && !('extra' in st3.brews[0]));
C.store.import('{"app":"bitacora-cafe","datos":{"brews":[],"__proto__":{"polluted":true}}}');
ok('sin contaminación de prototipo', ({}).polluted === undefined && C.store.get().polluted === undefined);

// Carga tolerante: un registro corrupto se descarta, el resto se conserva
const good = JSON.parse(exp).datos;
good.brews.push(Object.assign({}, good.brews[0], { id: 'xbad', dosis: 'NaN' }));
good.settings.theme = 'neon';
store['bitacora-cafe.v1'] = JSON.stringify(good);
C.store.load();
const st4 = C.store.get();
ok('load tolerante conserva el bueno y descarta el malo', st4.brews.length === 1 && st4.brews[0].id === brew.id);
ok('load tolerante corrige theme inválido a defecto', st4.settings.theme === 'auto');
ok('load tolerante conserva active válido', st4.active && st4.active.estado === 'corriendo');
store['bitacora-cafe.v1'] = '"cadena"';
C.store.load();
ok('load con basura -> defaults', C.store.get().brews.length === 0 && C.store.get().beans.length === C.SEED_BEANS.length);

console.log('schema: ' + pass + ' ok, ' + failn + ' fallidas');
process.exitCode = failn ? 1 : 0;
