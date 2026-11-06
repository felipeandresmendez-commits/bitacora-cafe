/* Catálogo de molinos y recetas: integridad de datos, lecturas por molino, coherencia receta × molino
   y migración de calibraciones. Ejecutar: node tests/catalog.test.js */
const { loadApp, suite } = require('./harness');
const { C, store } = loadApp();
const { ok, done } = suite('catálogo');
const near = (a, b) => Math.abs(a - b) < 1e-6;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const FMTS = ['int', 'dec', 'decimas', 'thirds', 'quarters', 'rnc', 'clicsVuelta'];
const CAT_IDS = C.GRIND_CATS.map((c) => c.id);

/* ---------- 1. Molinos ---------- */
const gids = C.GRINDERS.map((g) => g.id);
ok('ids de molino únicos', new Set(gids).size === gids.length);
['c3s', 's3', 's5', 'comandante', 'comandante-rc', 'jxpro', 'kultra', 'zp6', 'k6', 'ode', 'opus', 'encore-esp', 'niche', 'df64', 'mignon-specialita', 'mignon-zero', 'lagom-mini', 'hario'].forEach((id) =>
  ok('existe el molino ' + id, gids.includes(id)));
['c3s', 's5', 'comandante', 'jxpro', 'k6', 'hario', 'encore', 'ode', 'wilfa', 'niche', 'breville', 'generico'].forEach((id) =>
  ok('se conserva el id histórico ' + id + ' (datos guardados)', gids.includes(id)));

C.GRINDERS.forEach((g) => {
  const t = g.id + ': ';
  ok(t + 'id válido para el esquema', ID_RE.test(g.id));
  ok(t + 'formato conocido', FMTS.includes(g.fmt));
  ok(t + 'min < max y paso > 0', g.min < g.max && g.paso > 0);
  ok(t + 'unidad corta (cabe en el esquema)', typeof g.unidad === 'string' && g.unidad.length <= 20 && C.unitBase(g).length <= 20);
  ok(t + 'tiene nota', typeof g.nota === 'string' && g.nota.length > 10);
  ok(t + 'puntos >= 2', Array.isArray(g.puntos) && g.puntos.length >= 2);
  ok(t + 'puntos crecientes (más micras = número mayor)', g.puntos.every((p, i) => i === 0 || (p[0] > g.puntos[i - 1][0] && p[1] > g.puntos[i - 1][1])));
  if (g.fmt === 'rnc') ok(t + 'rnc con cpr/cpn', g.cpr > 0 && g.cpn > 0 && g.cpr % g.cpn === 0);
  if (g.fmt === 'clicsVuelta') ok(t + 'clicsVuelta con cpr', g.cpr > 0);
  if (g.rangos) {
    ok(t + 'rangos solo con categorías conocidas', Object.keys(g.rangos).every((k) => CAT_IDS.includes(k)));
    ok(t + 'rangos declaran todas las categorías', CAT_IDS.every((k) => k in g.rangos));
    Object.entries(g.rangos).forEach(([k, r]) => {
      if (r === null) return;
      ok(t + k + ' [desde <= hasta]', r[0] <= r[1]);
      ok(t + k + ' dentro de min..max', r[0] >= g.min - 1e-9 && r[1] <= g.max + 1e-9);
      ok(t + k + ' múltiplo del paso', r.every((v) => near(Math.round(v / g.paso) * g.paso, v)));
    });
    const finest = C.GRIND_CATS.find((c) => g.rangos[c.id]);
    ok(t + 'minUm cae dentro de su categoría más fina', g.minUm < finest.hi);
  }
  /* El selector de calibración y los esquemas aceptan el id y un offset */
  let accepted = true;
  try { C.schema.state({ settings: { grinder: g.id, offsets: { [g.id]: g.paso } } }); } catch (e) { accepted = false; }
  ok(t + 'el esquema acepta el molino y su calibración', accepted);
});

/* Rangos pedidos explícitamente (unidad real del barista) */
const R = (id, cat) => JSON.stringify(C.grinderRange(C.grinder(id), cat));
ok('C3S espresso 7–9', R('c3s', 'espresso') === '[7,9]');
ok('C3S AeroPress/Moka 10–13', R('c3s', 'aeropress') === '[10,13]');
ok('C3S V60 13–16', R('c3s', 'pourover') === '[13,16]');
ok('C3S prensa/cold brew 18–24', R('c3s', 'prensa') === '[18,24]');
ok('Comandante espresso 8–12', R('comandante', 'espresso') === '[8,12]');
ok('Comandante AeroPress/Moka 13–18', R('comandante', 'aeropress') === '[13,18]');
ok('Comandante V60 20–26', R('comandante', 'pourover') === '[20,26]');
ok('Comandante Chemex 25–30', R('comandante', 'filtro') === '[25,30]');
ok('Comandante prensa 28–35', R('comandante', 'prensa') === '[28,35]');
ok('Red Clix = doble de clics que el estándar', C.GRIND_CATS.every((c) => {
  const a = C.grinderRange(C.grinder('comandante'), c.id), b = C.grinderRange(C.grinder('comandante-rc'), c.id);
  return a && b && b[1] === a[1] * 2;
}));
ok('K6 espresso 30–45', R('k6', 'espresso') === '[30,45]');
ok('K6 AeroPress/Moka 50–70', R('k6', 'aeropress') === '[50,70]');
ok('K6 V60 75–95', R('k6', 'pourover') === '[75,95]');
ok('K6 prensa 100–120', R('k6', 'prensa') === '[100,120]');
ok('Ode Gen 2 sin espresso', C.grinderRange(C.grinder('ode'), 'espresso') === null);
ok('ZP6 sin espresso', C.grinderRange(C.grinder('zp6'), 'espresso') === null);
ok('Opus cubre espresso a prensa', ['espresso', 'aeropress', 'pourover', 'filtro', 'prensa'].every((k) => C.grinderRange(C.grinder('opus'), k)));
ok('Encore ESP cubre espresso a prensa', ['espresso', 'aeropress', 'pourover', 'filtro', 'prensa'].every((k) => C.grinderRange(C.grinder('encore-esp'), k)));
ok('S3 y S5 Pro en escala 0–10 con décimas', ['s3', 's5'].every((id) => { const g = C.grinder(id); return g.min === 0 && g.max <= 10 && g.paso === 0.1; }));

/* ---------- 2. Lecturas en la unidad real ---------- */
const F = (id, v) => C.fmtSetting(C.grinder(id), v);
ok('K-Ultra 72 clics → 0.7.2', F('kultra', 72).main === '0.7.2' && F('kultra', 72).extra === '72 clics');
ok('K-Ultra 105 clics → 1.0.5', F('kultra', 105).main === '1.0.5');
ok('JX-Pro 62 clics → 1.5.2', F('jxpro', 62).main === '1.5.2');
ok('ZP6 45 clics → 4.5 (sin vuelta 0)', F('zp6', 45).main === '4.5');
ok('ZP6 95 clics → 1.0.5', F('zp6', 95).main === '1.0.5');
ok('K6 90 clics → 90 (1 vuelta + 30)', F('k6', 90).main === '90' && F('k6', 90).extra === '1 vuelta + 30');
ok('K6 120 clics → 2 vueltas', F('k6', 120).extra === '2 vueltas');
ok('S5 Pro 6,8', F('s5', 6.8).main === '6,8');
ok('S3 5,0 conserva el decimal', F('s3', 5).main === '5,0');
ok('Opus 4,25 → 4¼', F('opus', 4.25).main === '4¼');
ok('Ode 4⅓', F('ode', 13 / 3).main === '4⅓');
ok('Comandante 24 clics', F('comandante', 24).main === '24');

/* ---------- 3. Métodos y recetas ---------- */
ok('todos los métodos tienen categoría de molienda', C.METHODS.every((m) => CAT_IDS.includes(m.cat)));
ok('existe el método Hario Switch', !!C.METHODS.find((m) => m.id === 'switch'));
const rids = C.RECIPES.map((r) => r.id);
ok('ids de receta únicos', new Set(rids).size === rids.length);
['v60-46-clasico', 'v60-hoffmann-1taza', 'v60-hedrick-121', 'switch-kasuya-devil', 'switch-chronicler-5050', 'switch-helado', 'aeropress-hoffmann', 'aeropress-gagne', 'aeropress-wendelboe', 'aeropress-faux-espresso', 'aeropress-tonic', 'v60-japones-helado', 'cold-listo', 'cold-hot-bloom', 'cold-tonic', 'espresso-tonic', 'french-hoffmann', 'moka-base'].forEach((id) =>
  ok('existe la receta ' + id, rids.includes(id)));
C.RECIPES.forEach((r) => {
  const t = r.id + ': ';
  ok(t + 'id válido', ID_RE.test(r.id));
  ok(t + 'método existe', C.METHODS.some((m) => m.id === r.metodo));
  ok(t + 'pasos ordenados por tiempo', r.steps.every((s, i) => i === 0 || s.t >= r.steps[i - 1].t));
  const pours = r.steps.filter((s) => s.kind === 'pour');
  /* Moka no tiene vertidos (el agua va en la base); el resto debe llegar al 100 % del agua */
  ok(t + 'vertidos acumulados no bajan y el último llega al 100 %', r.metodo === 'moka' ? pours.length === 0 : pours.length > 0 && pours.every((p, i) => i === 0 || p.to >= pours[i - 1].to) && near(pours[pours.length - 1].to, 1));
  ok(t + 'termina con paso "end" en fin', r.steps[r.steps.length - 1].kind === 'end' && r.steps[r.steps.length - 1].t === r.fin);
  ok(t + 'hielo entre 0 y 60 %', r.hielo === undefined || (r.hielo > 0 && r.hielo <= 0.6));
  ok(t + 'fuente con enlace https o sin enlace', !r.fuente || !r.fuente.url || r.fuente.url.startsWith('https://'));
  ok(t + 'molienda dentro de los niveles', r.grind >= 100 && r.grind <= 1100);
});

/* ---------- 4. Receta × molino × perfil × tueste: todo válido para el esquema ---------- */
const beans = [null, { tueste: 'claro' }, { tueste: 'medio' }, { tueste: 'oscuro' }];
let combos = 0, invalid = 0, outOfRange = 0, roastOrder = 0;
C.RECIPES.forEach((rc) => C.GRINDERS.forEach((g) => {
  C.TUNES.forEach((tn) => beans.forEach((bean) => {
    combos++;
    const r = C.compute({ recipe: rc, dosis: rc.dosis, tune: tn.id, grinder: g, offset: 0, bean });
    try {
      C.schema.brew(JSON.parse(JSON.stringify(Object.assign({}, C.snapshot(r), { id: 'x' + combos, ts: new Date().toISOString() }))));
      if (!(r.settingMain && r.settingMain.length <= 20)) throw new Error('settingMain');
      if (r.rango !== null && !(Array.isArray(r.rango) && r.rango.length === 2)) throw new Error('rango');
    } catch (e) { invalid++; if (invalid < 5) console.log('  inválido:', rc.id, g.id, tn.id, bean && bean.tueste, e.message); }
  }));
  /* Valor recomendado (perfil equilibrado, sin café) dentro del rango del método, ±1 paso;
     si queda fuera, la app debe estar avisando que el molino no es para eso. */
  const base = C.compute({ recipe: rc, dosis: rc.dosis, tune: 'equilibrado', grinder: g, offset: 0, bean: null });
  const raw = C.grinderRange(g, base.cat.id);
  const inRange = raw && base.setting >= raw[0] - g.paso - 1e-9 && base.setting <= raw[1] + g.paso + 1e-9;
  if (!inRange && !base.avisos.length) { outOfRange++; console.log('  fuera de rango sin aviso:', rc.id, g.id, base.setting, raw); }
  /* El tueste mueve la molienda en la dirección correcta: claro ≤ medio ≤ oscuro */
  const v = ['claro', 'medio', 'oscuro'].map((t) => C.compute({ recipe: rc, dosis: rc.dosis, tune: 'equilibrado', grinder: g, offset: 0, bean: { tueste: t } }).setting);
  if (!(v[0] <= v[1] && v[1] <= v[2])) { roastOrder++; console.log('  orden de tueste:', rc.id, g.id, v); }
}));
ok('receta × molino × perfil × tueste: ' + combos + ' combinaciones válidas para C.schema', invalid === 0);
ok('valor recomendado dentro del rango del método (o con aviso)', outOfRange === 0);
ok('tueste claro → más fino, oscuro → más grueso en todas', roastOrder === 0);

/* Caso de uso: el usuario elige su molino y la receta le muestra su unidad */
const hoff = C.RECIPES.find((r) => r.id === 'v60-hoffmann-ultimate');
const rC3 = C.compute({ recipe: hoff, dosis: 15, tune: 'equilibrado', grinder: C.grinder('c3s'), offset: 0, bean: null });
const rS5 = C.compute({ recipe: hoff, dosis: 15, tune: 'equilibrado', grinder: C.grinder('s5'), offset: 0, bean: null });
ok('Ultimate V60 en C3S → 15 clics, rango 13 a 16', rC3.settingMain === '15' && rC3.unidad === 'clics' && rC3.rango.join('-') === '13-16');
ok('Ultimate V60 en S5 Pro → dial 6,0, rango 5,0 a 7,0', rS5.settingMain === '6,0' && rS5.unidad === 'dial' && rS5.rango.join('-') === '5,0-7,0');
const esp = C.RECIPES.find((r) => r.id === 'espresso-clasico');
ok('Espresso en Ode Gen 2 avisa que no es para espresso', C.compute({ recipe: esp, dosis: 18, tune: 'equilibrado', grinder: C.grinder('ode'), offset: 0, bean: null }).avisos.some((a) => a.includes('no está pensado')));
ok('Calibración personal desplaza el valor', C.compute({ recipe: hoff, dosis: 15, tune: 'equilibrado', grinder: C.grinder('c3s'), offset: 2, bean: null }).settingMain === '17');

/* ---------- 5. Receta con hielo ---------- */
const iced = C.RECIPES.find((r) => r.id === 'v60-japones-helado');
const ri = C.compute({ recipe: iced, dosis: 20, tune: 'equilibrado', grinder: C.grinder('c3s'), offset: 0, bean: null });
ok('helado: 300 g totales = 180 g calientes + 120 g de hielo', ri.aguaTotal === 300 && ri.agua === 180 && ri.hielo === 120);
ok('helado: el último vertido llega al agua caliente', ri.pasos.filter((p) => p.kind === 'pour').pop().total === 180);
ok('helado: indica poner el hielo en la preparación', ri.prep.some((t) => t.includes('120 g de hielo')));
ok('helado: dosis desde agua caliente es coherente', near(C.dosisParaAgua(iced, 180, 'equilibrado'), 20));
let customOk = true;
try {
  const c = C.schema.recipe({ id: 'xmia1', metodo: 'v60', nombre: 'Mi helado', dosis: 20, ratio: 15, hielo: 0.4, temp: 95, grind: 500, fin: 150,
    steps: iced.steps.map((s) => Object.assign({}, s, { text: s.text || '' })) });
  customOk = c.hielo === 0.4;
} catch (e) { customOk = false; console.log('  ', e.message); }
ok('receta propia con hielo pasa el esquema', customOk);
let bad = false;
try { C.schema.recipe({ id: 'xmia2', metodo: 'v60', nombre: 'x', dosis: 20, ratio: 15, hielo: 0.9, temp: 95, grind: 500, fin: 10, steps: [{ kind: 'pour', t: 0, to: 1 }, { kind: 'end', t: 10 }] }); } catch (e) { bad = e instanceof C.schema.Invalid; }
ok('hielo > 60 % se rechaza', bad);

/* ---------- 6. Migración de calibración v1 → v2 ---------- */
const v1 = { v: 1, settings: { grinder: 's5', offsets: { c3s: 2, s5: 5, jxpro: -3, niche: 1 } }, brews: [] };
store['bitacora-cafe.v1'] = JSON.stringify(v1);
C.store.load();
let st = C.store.get();
const real = (id) => C.settingFor(C.grinder(id), 550, st.settings.offsets[id] || 0).value;
ok('migración C3S: conserva tu ajuste real (16 + 2 = 18 clics)', real('c3s') === 18);
ok('migración S5 Pro: 68 + 5 clics = dial 7,3', near(real('s5'), 7.3));
ok('migración JX-Pro: 60 − 3 = 57 clics', real('jxpro') === 57);
ok('migración Niche v2→v3 (guía oficial): conserva 27 + 1 = 28', real('niche') === 28);
ok('datos quedan en versión 3', st.v === 3);
store['bitacora-cafe.v1'] = JSON.stringify(st);
C.store.load();
ok('migrar es idempotente (v3 no se vuelve a migrar)', real('c3s') === 18 && near(real('s5'), 7.3) && real('niche') === 28);
store['bitacora-cafe.v1'] = JSON.stringify({ v: 2, settings: { grinder: 'niche', offsets: { niche: -2, c3s: 1 } }, brews: [] });
C.store.load();
st = C.store.get();
ok('desde v2 solo migra el Niche (27 − 2 = 25) y deja la C3S', real('niche') === 25 && st.settings.offsets.c3s === 1);
C.store.import(JSON.stringify({ app: 'bitacora-cafe', datos: v1 }));
st = C.store.get();
ok('importar un respaldo v1 también migra', real('c3s') === 18);

process.exitCode = done() ? 1 : 0;
