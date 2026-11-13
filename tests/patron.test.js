/* Métodos favoritos, nombres cortos de molino, patrones de vertido (datos, geometría, esquema y visor).
   Ejecutar: node tests/patron.test.js */
const { loadApp, suite } = require('./harness');
const { C, store } = loadApp();
const { ok, done } = suite('métodos y patrones');
const rec = (id) => C.RECIPES.find((r) => r.id === id);
const calc = (id, bean) => C.compute({ recipe: rec(id), dosis: rec(id).dosis, tune: 'equilibrado', grinder: C.grinder('c3s'), offset: 0, bean: bean || null });
const invalid = (fn) => { try { fn(); return false; } catch (e) { return e instanceof C.schema.Invalid; } };
const KEY = 'bitacora-cafe.v1';
const reload = () => { C.store.saveNow(); C.store.load(); return C.store.get(); };

/* ---------- 1. Métodos: favorito + fila principal ---------- */
C.store.load();
let st = C.store.get();
ok('por defecto el favorito es Hario V60', st.settings.favMetodo === 'v60');
ok('fila principal por defecto: favorito primero y sin repetidos', st.settings.metodos[0] === 'v60' && new Set(st.settings.metodos).size === st.settings.metodos.length);
ok('todos los métodos de la fila existen', st.settings.metodos.every((id) => C.METHODS.some((m) => m.id === id)));

C.store.pinMetodo('coldbrew', true);
ok('fijar Cold brew lo agrega a la fila', st.settings.metodos.includes('coldbrew') && st.settings.metodos[0] === 'v60');
C.store.pinMetodo('aeropress', false);
ok('quitar un método lo saca de la fila', !st.settings.metodos.includes('aeropress'));
ok('el favorito no se puede quitar de la fila', C.store.pinMetodo('v60', false) === false && st.settings.metodos.includes('v60'));
ok('un método inventado no se puede fijar', C.store.pinMetodo('sifon', true) === false && !st.settings.metodos.includes('sifon'));

C.store.setFavMetodo('coldbrew');
ok('elegir favorito: pasa a ser el primero de la fila', st.settings.favMetodo === 'coldbrew' && st.settings.metodos[0] === 'coldbrew');
ok('elegir como favorito un método que no estaba fijado lo fija', (() => { C.store.setFavMetodo('moka'); return st.settings.metodos[0] === 'moka' && st.settings.metodos.includes('v60'); })());
ok('favorito inventado se rechaza', C.store.setFavMetodo('sifon') === false && st.settings.favMetodo === 'moka');

/* Persistencia entre sesiones (localStorage) */
C.store.setFavMetodo('coldbrew');
C.store.pinMetodo('v60', true);
st = reload();
ok('persiste: el favorito sobrevive a recargar', st.settings.favMetodo === 'coldbrew');
ok('persiste: la fila principal sobrevive a recargar y empieza por el favorito', st.settings.metodos[0] === 'coldbrew' && st.settings.metodos.includes('v60'));

/* La app abre directo en el favorito */
st.session.metodo = 'espresso'; st.session.receta = 'espresso-clasico';
C.store.openFavorite();
ok('al abrir: entra al método favorito con una receta de ese método', st.session.metodo === 'coldbrew' && C.recipeById(st, st.session.receta).metodo === 'coldbrew');
C.store.setFavMetodo('v60'); st.session.metodo = 'v60'; st.session.receta = 'v60-46-clasico';
C.store.openFavorite();
ok('al abrir con el favorito ya activo no pierde la receta elegida', st.session.receta === 'v60-46-clasico');
C.store.reset();
ok('restablecer vuelve a Hario V60 como favorito', C.store.get().settings.favMetodo === 'v60' && C.store.get().settings.metodos[0] === 'v60');

/* Datos corruptos o manipulados al cargar (tolerante) */
const base = JSON.parse(C.store.export()).datos;
const lenient = (settings) => { store[KEY] = JSON.stringify(Object.assign({}, base, { settings: Object.assign({}, base.settings, settings) })); C.store.load(); return C.store.get().settings; };
let cfg = lenient({ favMetodo: 'sifon', metodos: ['espresso', 'sifon', 'espresso', 7, '<script>'] });
ok('carga tolerante: favorito inventado vuelve a v60', cfg.favMetodo === 'v60');
ok('carga tolerante: se descartan ids inventados y repetidos, el favorito va primero', JSON.stringify(cfg.metodos) === JSON.stringify(['v60', 'espresso']));
cfg = lenient({ favMetodo: 'espresso', metodos: [] });
ok('carga tolerante: lista vacía → contiene al favorito', JSON.stringify(cfg.metodos) === JSON.stringify(['espresso']));
cfg = lenient({ metodos: 'v60' });
ok('carga tolerante: tipo equivocado → valores por defecto válidos', Array.isArray(cfg.metodos) && cfg.metodos[0] === cfg.favMetodo);
store[KEY] = JSON.stringify(Object.assign({}, base)); delete JSON.parse(store[KEY]).settings;
C.store.load();
ok('un guardado antiguo sin estos campos recibe los valores por defecto', C.store.get().settings.favMetodo === 'v60' && C.store.get().settings.metodos.length >= 1);

/* Importar respaldo (estricto) */
const wrap = (d) => JSON.stringify({ app: 'bitacora-cafe', datos: d });
const withSettings = (settings) => wrap(Object.assign({}, base, { settings: Object.assign({}, base.settings, settings) }));
C.store.import(withSettings({ favMetodo: 'espresso', metodos: ['espresso', 'v60', 'coldbrew'] }));
ok('importar: guarda favorito y fila', C.store.get().settings.favMetodo === 'espresso' && C.store.get().settings.metodos.join() === 'espresso,v60,coldbrew');
const before = JSON.stringify(C.store.get());
ok('importar: favorito inventado → se rechaza todo el archivo', invalid(() => C.store.import(withSettings({ favMetodo: 'sifon' }))));
ok('importar: método inventado en la fila → se rechaza', invalid(() => C.store.import(withSettings({ metodos: ['v60', 'sifon'] }))));
ok('importar: método repetido en la fila → se rechaza', invalid(() => C.store.import(withSettings({ metodos: ['v60', 'v60'] }))));
ok('importar: fila como texto → se rechaza', invalid(() => C.store.import(withSettings({ metodos: 'v60' }))));
ok('importar: HTML en un id → se rechaza', invalid(() => C.store.import(withSettings({ metodos: ['<img src=x onerror=alert(1)>'] }))));
ok('importar: más de 20 métodos → se rechaza', invalid(() => C.store.import(withSettings({ metodos: Array.from({ length: 21 }, () => 'v60') }))));
ok('tras los rechazos el estado queda intacto', JSON.stringify(C.store.get()) === before);
C.store.import(C.store.export());
ok('exportar → importar conserva favorito y fila', C.store.get().settings.favMetodo === 'espresso' && C.store.get().settings.metodos.join() === 'espresso,v60,coldbrew');
C.store.reset();

/* ---------- 2. Nombres cortos de molino (línea compacta) ---------- */
ok('todos los molinos tienen nombre corto', C.GRINDERS.every((g) => typeof g.abrev === 'string' && g.abrev.length >= 3 && g.abrev.length <= 22));
ok('los nombres cortos son únicos', new Set(C.GRINDERS.map((g) => g.abrev)).size === C.GRINDERS.length);
ok('la marca del ZP6 ("corto: true") no se pisó con el nombre corto', C.grinder('zp6').corto === true && C.grinder('zp6').abrev === '1Zpresso ZP6' && C.grinder('kultra').corto === undefined);
ok('las tandas de sabor conservan su "corto"', C.TUNES.every((t) => typeof t.corto === 'string'));
ok('C3S y S5 Pro se leen cortos', C.grinder('c3s').abrev === 'Timemore C3S' && C.grinder('s5').abrev === 'Timemore S5 Pro');

/* ---------- 3. Patrones: datos de las recetas ---------- */
const PAT_IDS = Object.keys(C.PATRONES);
ok('seis patrones definidos con nombre y descripción', PAT_IDS.length === 6 && PAT_IDS.every((k) => C.PATRONES[k].nombre && C.PATRONES[k].desc));
const v60 = C.RECIPES.filter((r) => r.metodo === 'v60');
ok('cada vertido de cada receta V60 trae su patrón', v60.every((r) => r.steps.filter((s) => s.kind === 'pour').every((s) => PAT_IDS.includes(s.pat))));
ok('los patrones de las recetas son coherentes con el tipo de paso', C.RECIPES.every((r) => r.steps.every((s) => s.pat === undefined || C.PATRON_KIND[s.kind].includes(s.pat))));
const pats = (id) => rec(id).steps.filter((s) => s.kind === 'pour').map((s) => s.pat).join();
ok('Hoffmann Ultimate: bloom en espiral lenta y dos espirales', pats('v60-hoffmann-ultimate') === 'bloom,espiral,espiral');
ok('Hoffmann una taza: bloom y cuatro pulsos (centro → borde → centro)', pats('v60-hoffmann-1taza') === 'bloom,pulso,pulso,pulso,pulso');
ok('Kasuya 4:6 (y variantes): cinco chorros al centro, sin girar', ['v60-46-clasico', 'v60-46-dulce', 'v60-46-brillante'].every((id) => pats(id) === 'centro,centro,centro,centro,centro'));
ok('Hedrick 1-2-1: bloom, dos espirales y cierre al centro', pats('v60-hedrick-121') === 'bloom,espiral,espiral,centro');
ok('el giro del V60 es el patrón "giro"', v60.every((r) => r.steps.filter((s) => s.kind === 'swirl').every((s) => !s.pat)) && calc('v60-hoffmann-ultimate').pasos.filter((p) => p.kind === 'swirl').every((p) => p.pat === 'giro'));

/* El motor completa los pasos sin patrón y respeta los métodos que no son goteadores */
const eng = (id) => calc(id).pasos.map((p) => p.kind + ':' + (p.pat || '-')).join(' ');
ok('Kalita: primer vertido chico = bloom, resto espiral, giro = giro', eng('kalita-base') === 'pour:bloom swirl:giro pour:espiral pour:espiral pour:espiral end:-');
ok('Switch: patrones por defecto en los vertidos', calc('switch-kasuya-devil').pasos.filter((p) => p.kind === 'pour').every((p) => PAT_IDS.includes(p.pat)));
ok('espresso, AeroPress, prensa y moka no llevan patrón', ['espresso-clasico', 'aeropress-hoffmann', 'french-hoffmann', 'moka-base', 'cold-listo'].every((id) => calc(id).pasos.every((p) => p.pat === undefined)));
const raw = { id: 'xcust', metodo: 'v60', nombre: 'x', dosis: 15, ratio: 16, temp: 93, grind: 550, fin: 60, steps: [{ kind: 'pour', t: 0, to: 0.2, dur: 10, text: '', pat: 'pulso' }, { kind: 'swirl', t: 10, dur: 5, text: '', pat: 'espiral' }, { kind: 'pour', t: 30, to: 1, dur: 20, text: '' }, { kind: 'end', t: 60, dur: 0, text: '' }] };
const cp = C.compute({ recipe: raw, dosis: 15, tune: 'equilibrado', grinder: C.grinder('c3s'), offset: 0, bean: null }).pasos;
ok('un patrón válido para el paso se respeta', cp[0].pat === 'pulso');
ok('un patrón que no corresponde al tipo de paso se corrige (swirl → giro)', cp[1].pat === 'giro');
ok('un vertido sin patrón recibe uno razonable', cp[2].pat === 'espiral');

/* ---------- 4. Esquema ---------- */
const mk = (steps) => ({ id: 'xr1', metodo: 'v60', nombre: 'Mi receta', dosis: 15, ratio: 16, temp: 93, grind: 550, fin: 60, steps });
ok('esquema: vertido con patrón válido', C.schema.recipe(mk([{ kind: 'pour', t: 0, to: 1, pat: 'espiral' }, { kind: 'end', t: 60 }])).steps[0].pat === 'espiral');
ok('esquema: patrón inventado se rechaza', invalid(() => C.schema.recipe(mk([{ kind: 'pour', t: 0, to: 1, pat: 'cohete' }, { kind: 'end', t: 60 }]))));
ok('esquema: HTML como patrón se rechaza', invalid(() => C.schema.recipe(mk([{ kind: 'pour', t: 0, to: 1, pat: '<b>' }, { kind: 'end', t: 60 }]))));
ok('esquema: patrón incoherente con el paso se descarta (giro en un vertido)', C.schema.recipe(mk([{ kind: 'pour', t: 0, to: 1, pat: 'giro' }, { kind: 'end', t: 60 }])).steps[0].pat === undefined);
ok('esquema: un paso sin patrón sigue siendo válido', C.schema.recipe(mk([{ kind: 'pour', t: 0, to: 1 }, { kind: 'end', t: 60 }])).steps[0].pat === undefined);
ok('esquema: "esperar" no admite patrón', C.schema.recipe(mk([{ kind: 'pour', t: 0, to: 1 }, { kind: 'wait', t: 30, pat: 'espiral' }, { kind: 'end', t: 60 }])).steps[1].pat === undefined);
const snap = C.snapshot(calc('v60-hoffmann-1taza'));
ok('la instantánea guarda el patrón de cada paso', snap.pasos.filter((p) => p.kind === 'pour').every((p) => PAT_IDS.includes(p.pat)));
ok('esquema: un registro de bitácora con patrones es válido', C.schema.brew(JSON.parse(JSON.stringify(Object.assign({}, snap, { id: 'xb1', ts: new Date().toISOString() })))).pasos.some((p) => p.pat === 'pulso'));
ok('esquema: patrón inventado en un registro se rechaza', invalid(() => C.schema.brew(Object.assign(JSON.parse(JSON.stringify(snap)), { id: 'xb2', ts: new Date().toISOString(), pasos: [Object.assign({}, snap.pasos[0], { pat: 'cohete' })] }))));
C.store.load(); st = C.store.get();
st.recipes.push(C.schema.recipe(mk([{ kind: 'pour', t: 0, to: 1, pat: 'pulso' }, { kind: 'end', t: 60 }])));
st = reload();
ok('una receta propia conserva el patrón de sus pasos al recargar', st.recipes[0].steps[0].pat === 'pulso');
C.store.import(C.store.export());
ok('exportar → importar conserva el patrón', C.store.get().recipes[0].steps[0].pat === 'pulso');
C.store.reset();

/* ---------- 5. Geometría pura ---------- */
const DRAWN = PAT_IDS.filter((k) => k !== 'centro');
ok('"centro" no tiene trazado (se dibuja con ondas)', C.patron.puntos('centro') === null && C.patron.d('centro') === '');
ok('los demás patrones tienen trazado con muchos puntos', DRAWN.every((k) => C.patron.puntos(k).length >= 50));
ok('todos los puntos son finitos y caen dentro del lienzo 0–100', DRAWN.every((k) => C.patron.puntos(k).every(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 100 && y >= 0 && y <= 100)));
ok('el trazado nunca toca las paredes (radio máximo ≤ 38 de 46)', DRAWN.every((k) => C.patron.puntos(k).every(([x, y]) => Math.hypot(x - 50, y - 50) <= 38)));
ok('bloom, espiral, pulso y remover arrancan en el centro', ['bloom', 'espiral', 'pulso', 'remover'].every((k) => { const [x, y] = C.patron.puntos(k)[0]; return Math.hypot(x - 50, y - 50) <= 4; }));
ok('el pulso vuelve al centro (centro → borde → centro)', (() => { const p = C.patron.puntos('pulso'); const e = p[p.length - 1]; const far = Math.max(...p.map(([x, y]) => Math.hypot(x - 50, y - 50))); return Math.hypot(e[0] - 50, e[1] - 50) <= 1 && far >= 25; })());
ok('el bloom se aleja del centro de forma continua hasta mojar todo', (() => { const p = C.patron.puntos('bloom'); const r = (q) => Math.hypot(q[0] - 50, q[1] - 50); return r(p[p.length - 1]) >= 28 && r(p[45]) > r(p[10]); })());
ok('el giro es un arco de radio constante ~37 alrededor del filtro', C.patron.puntos('giro').every(([x, y]) => Math.abs(Math.hypot(x - 50, y - 50) - 37) < 0.5));
ok('la ruta SVG es válida (M…L…)', DRAWN.every((k) => /^M[\d. -]+(L[\d. -]+)+$/.test(C.patron.d(k))));
ok('la longitud del trazado es positiva', DRAWN.every((k) => C.patron.largo(k) > 20));
ok('la posición a lo largo del trazado va del inicio al final', DRAWN.every((k) => { const a = C.patron.en(k, 0), b = C.patron.en(k, 1), p = C.patron.puntos(k); return a[0] === p[0][0] && a[1] === p[0][1] && Math.abs(b[0] - p[p.length - 1][0]) < 0.01 && Math.abs(b[1] - p[p.length - 1][1]) < 0.01; }));
ok('la posición fuera de rango se acota a [0, 1]', (() => { const a = C.patron.en('bloom', -3), b = C.patron.en('bloom', 9); return a[0] === C.patron.puntos('bloom')[0][0] && Math.abs(b[0] - C.patron.puntos('bloom').slice(-1)[0][0]) < 0.01; })());
ok('la posición avanza sin saltos (el cabezal es continuo)', DRAWN.every((k) => { let prev = C.patron.en(k, 0), max = 0; for (let i = 1; i <= 100; i++) { const q = C.patron.en(k, i / 100); max = Math.max(max, Math.hypot(q[0] - prev[0], q[1] - prev[1])); prev = q; } return max < 12; }));
ok('la flecha es un triángulo de 3 puntos', DRAWN.every((k) => C.patron.flecha(k).split(' ').length === 3) && C.patron.flecha('centro') === '');
ok('los íconos estáticos son SVG accesibles (decorativos) para cada patrón', PAT_IDS.every((k) => /^<svg class="pat-i"[^>]*aria-hidden="true">.*<\/svg>$/.test(C.patron.icon(k))) && C.patron.icon('cohete') === '');
ok('solo los goteadores vistos desde arriba muestran patrón', ['v60', 'kalita', 'chemex', 'switch'].every((m) => C.patron.aplica(m)) && ['espresso', 'aeropress', 'french', 'moka', 'coldbrew', 'clever'].every((m) => !C.patron.aplica(m)));

/* ---------- 6. Visor: animación sincronizada y "Reducir movimiento" (DOM simulado) ---------- */
function fakeViz() {
  const node = () => ({ style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; } });
  const n = { '.pv-path': node(), '.pv-arrow': node(), '.pv-head': node(), '.pv-ripple': node(), '.pv-g': node() };
  const classes = new Set();
  return { n, classes, el: { firstChild: { querySelector: (sel) => n[sel] }, dataset: {}, classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } } };
}
const view = (pat, f, tt, reduce) => { const v = fakeViz(); C.patron.show(v.el, pat, f, tt, reduce); return v; };
let v = view('espiral', 0.25, 4, false);
ok('animado: el trazo se dibuja hasta la fracción del paso (25 %)', v.n['.pv-path'].style.strokeDashoffset === '0.75');
ok('animado: el cabezal está sobre el trazado, en la posición exacta', v.n['.pv-head'].style.transform === 'translate(' + C.patron.en('espiral', 0.25).map((q) => Math.round(q * 100) / 100).join('px,') + 'px)' && v.n['.pv-head'].style.opacity === '');
ok('animado: sin flecha mientras dibuja', v.n['.pv-arrow'].style.opacity === '0');
v = view('espiral', 0.5, 7, false); const half = v.n['.pv-path'].style.strokeDashoffset;
v = view('espiral', 0.75, 10, false);
ok('animado: más tiempo = más trazo (sincronizado con el reloj)', Number(half) === 0.5 && Number(v.n['.pv-path'].style.strokeDashoffset) === 0.25);
v = view('espiral', 1, 20, false);
ok('terminado el vertido: trazo completo, sin cabezal, atenuado', v.n['.pv-path'].style.strokeDashoffset === '0' && v.n['.pv-head'].style.opacity === '0' && v.classes.has('is-done'));
v = view('bloom', -1, 0, false);
ok('vista previa (antes de empezar): trazo completo, con flecha y tenue', v.n['.pv-path'].style.strokeDashoffset === '0' && v.n['.pv-arrow'].style.opacity === '' && v.n['.pv-head'].style.opacity === '0' && v.classes.has('is-preview'));
v = view('pulso', 0.3, 3, true);
ok('Reducir movimiento: imagen fija del patrón completo con flecha de dirección', v.n['.pv-path'].style.strokeDashoffset === '0' && v.n['.pv-arrow'].style.opacity === '' && v.n['.pv-head'].style.opacity === '0' && v.classes.has('is-static'));
ok('Reducir movimiento: da igual el avance, la imagen es la misma', (() => { const a = view('pulso', 0.1, 1, true), b = view('pulso', 0.9, 9, true); return a.n['.pv-path'].style.strokeDashoffset === b.n['.pv-path'].style.strokeDashoffset && a.n['.pv-head'].style.transform === b.n['.pv-head'].style.transform; })());
v = view('giro', 0.5, 2.5, false);
ok('giro: la flecha circular rota con el tiempo del paso (50 % = 180°)', v.n['.pv-g'].style.transform === 'rotate(180deg)' && v.n['.pv-head'].style.opacity === '0' && v.n['.pv-arrow'].style.opacity === '');
v = view('giro', 0.5, 2.5, true);
ok('giro con Reducir movimiento: flecha circular quieta', v.n['.pv-g'].style.transform === 'rotate(0deg)');
v = view('centro', 0.4, 0.8, false);
ok('chorro al centro: punto fijo y ondas que avanzan con el reloj', v.n['.pv-head'].style.transform === 'translate(50px,50px)' && Number(v.n['.pv-ripple'].style.opacity) > 0 && v.n['.pv-path'].style.opacity === '0');
ok('chorro al centro: las ondas cambian según el tiempo (sincronizadas)', view('centro', 0.4, 0.2, false).n['.pv-ripple'].style.transform !== view('centro', 0.4, 1.0, false).n['.pv-ripple'].style.transform);
v = view('centro', 0.4, 0.8, true);
ok('chorro al centro con Reducir movimiento: anillo fijo', v.n['.pv-ripple'].style.transform === 'scale(0.62)' && v.n['.pv-ripple'].style.opacity === '0.5');
v = view(undefined, 0, 0, false);
ok('paso sin patrón (esperar, fin): se oculta todo sin errores', ['.pv-path', '.pv-arrow', '.pv-head', '.pv-ripple'].every((k) => v.n[k].style.opacity === '0'));
v = view('bloom', 0.5, 3, false); const dBloom = v.n['.pv-path'].attrs.d; C.patron.show(v.el, 'bloom', 0.9, 8, false);
ok('la geometría solo se redibuja al cambiar de patrón', v.n['.pv-path'].attrs.d === dBloom && v.el.dataset.drawn === 'bloom');
C.patron.show(v.el, 'pulso', 0.1, 1, false);
ok('al cambiar de paso se carga el trazo del nuevo patrón', v.n['.pv-path'].attrs.d === C.patron.d('pulso') && v.el.dataset.drawn === 'pulso');

process.exitCode = done() ? 1 : 0;
