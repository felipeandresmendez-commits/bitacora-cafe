/* Cerebro barista, Brújula, inventario, tónica, cronómetro y biblioteca oficial.
   Ejecutar: node tests/brain.test.js */
const { loadApp, suite } = require('./harness');
const { C } = loadApp();
const { ok, done } = suite('cerebro barista');
const DAY = 86400000;
/* Fecha local de hace d días (AAAA-MM-DD), como la escribe el selector de fecha */
const hace = (d) => { const x = new Date(Date.now() - d * DAY); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const cerca = (a, b) => Math.abs(a - b) < 0.5;
const rec = (id) => C.RECIPES.find((r) => r.id === id);
const calc = (id, bean, grinder) => C.compute({ recipe: rec(id), dosis: rec(id).dosis, tune: 'equilibrado', grinder: C.grinder(grinder || 'c3s'), offset: 0, bean });
const throwsInvalid = (fn) => { try { fn(); return false; } catch (e) { return e instanceof C.schema.Invalid; } };

/* ---------- Semáforo de frescura ---------- */
ok('sin fecha → sin semáforo', C.frescura({ fechaTueste: '' }) === null);
[[0, 'fresco'], [1, 'fresco'], [5, 'fresco'], [6, 'optimo'], [30, 'optimo'], [31, 'viejo'], [90, 'viejo']].forEach(([d, id]) =>
  ok('día ' + d + ' → ' + id, C.frescura({ fechaTueste: hace(d) }).id === id));
const base = calc('v60-hoffmann-ultimate', { tueste: 'medio' });
const fresco = calc('v60-hoffmann-ultimate', { tueste: 'medio', fechaTueste: hace(2) });
const optimo = calc('v60-hoffmann-ultimate', { tueste: 'medio', fechaTueste: hace(15) });
const viejo = calc('v60-hoffmann-ultimate', { tueste: 'medio', fechaTueste: hace(45) });
const segundoVertido = (r) => r.pasos.filter((p) => p.kind === 'pour')[1].t;
ok('muy fresco: el bloom llega a 60 s (antes 45 s)', segundoVertido(base) === 45 && segundoVertido(fresco) === 60);
ok('muy fresco: avisa CO₂ y agitar', fresco.notas.some((n) => n.includes('CO₂')));
ok('óptimo: sin cambios respecto a la receta', segundoVertido(optimo) === 45 && optimo.temp === base.temp && optimo.um === base.um);
const c46 = calc('v60-46-clasico', { tueste: 'medio' }), c46v = calc('v60-46-clasico', { tueste: 'medio', fechaTueste: hace(45) });
ok('perdiendo aromáticos: molienda más fina y +1 °C dentro de la banda', viejo.um < base.um && c46v.temp === c46.temp + 1);
ok('perdiendo aromáticos: sugiere acortar el ratio', viejo.notas.some((n) => n.includes('acorta el ratio')));
ok('bloom fresco en inmersión no mueve pasos, sugiere agitar', calc('french-hoffmann', { fechaTueste: hace(1) }).notas.some((n) => n.includes('Agita')));
ok('bloom fresco tope +20 s (Switch: 30 s → 50 s)', segundoVertido(calc('switch-kasuya-devil', { fechaTueste: hace(1) })) === 50);

/* ---------- Temperatura dinámica: depende del café, no de un valor fijo ---------- */
const hot = C.RECIPES.filter((rc) => rc.temp != null);
const within = (pred, lo, hi) => hot.every((rc) => { const t = calc(rc.id, pred).temp; return t >= lo && t <= hi; });
ok('naturales (todos los tuestes): 88–91 °C en cualquier receta', ['claro', 'medio', 'oscuro'].every((t) => within({ tueste: t, proceso: 'natural' }, 88, 91)));
ok('fermentados / anaeróbicos: 88–91 °C en cualquier receta', ['claro', 'medio', 'oscuro'].every((t) => within({ tueste: t, proceso: 'anaerobico' }, 88, 91)));
ok('el antiguo "fermentado: true" cuenta como anaeróbico (88–91 °C)', within({ tueste: 'medio', fermentado: true }, 88, 91));
ok('perfil chocolate / caramelo (lavado medio): 92–93 °C', within({ tueste: 'medio', notas: 'Chocolate amargo · Caramelo' }, 92, 93));
ok('perfil cocoa / azúcar morena: 92–93 °C', within({ tueste: 'medio', notas: 'Mandarina · Cocoa · Azúcar morena' }, 92, 93));
ok('lavado claro etíope: 94–96 °C', within({ tueste: 'claro', nombre: 'Etiopía Guji', detalle: 'Oromía, Etiopía' }, 94, 96));
ok('los cafés de ejemplo caen en su banda', ['seed-cheraka', 'seed-limu'].every((id) => within(C.SEED_BEANS.find((b) => b.id === id), 94, 96)) &&
  ['seed-tarrazu', 'seed-qawale', 'seed-huila'].every((id) => within(C.SEED_BEANS.find((b) => b.id === id), 92, 93)) && within(C.SEED_BEANS.find((b) => b.id === 'seed-wineyeast'), 88, 91));
ok('honey: 90–93 °C', within({ tueste: 'medio', proceso: 'honey' }, 90, 93));
ok('tueste oscuro lavado: 89–92 °C', within({ tueste: 'oscuro' }, 89, 92));
const TP = (id, bean) => calc(id, bean).temp;
ok('mismo café y receta: natural < honey < lavado', TP('v60-hoffmann-1taza', { tueste: 'medio', proceso: 'natural' }) < TP('v60-hoffmann-1taza', { tueste: 'medio', proceso: 'honey' }) && TP('v60-hoffmann-1taza', { tueste: 'medio', proceso: 'honey' }) <= TP('v60-hoffmann-1taza', { tueste: 'medio' }));
ok('tueste claro ≥ medio ≥ oscuro en un lavado', TP('v60-46-clasico', { tueste: 'claro' }) >= TP('v60-46-clasico', { tueste: 'medio' }) && TP('v60-46-clasico', { tueste: 'medio' }) >= TP('v60-46-clasico', { tueste: 'oscuro' }));
ok('ya no es un 100 °C fijo: ninguna combinación pasa de 96 °C', hot.every((rc) => [null, { tueste: 'claro', nombre: 'Etiopía' }, { tueste: 'medio' }, { tueste: 'oscuro' }, { tueste: 'claro', proceso: 'honey' }].every((b) => calc(rc.id, b).temp <= 96)));
ok('sin café: la receta, con el agua hirviendo templada a 95 °C (Ultimate 100 → 95; Kasuya 93)', TP('v60-hoffmann-ultimate', null) === 95 && TP('v60-46-clasico', null) === 93);
ok('la receta empuja dentro de la banda (Hoffmann > Kasuya con el mismo café)', TP('v60-hoffmann-ultimate', { tueste: 'claro', nombre: 'Etiopía' }) > TP('v60-46-clasico', { tueste: 'claro', nombre: 'Etiopía' }));
ok('el perfil de sabor ajusta dentro de la banda sin salirse', calc('v60-46-clasico', { tueste: 'claro', nombre: 'Etiopía' }, 'c3s').tempBanda.join('-') === '94-96');
const dulceT = C.compute({ recipe: rec('v60-46-clasico'), dosis: 20, tune: 'dulce', grinder: C.grinder('c3s'), offset: 0, bean: { tueste: 'claro', nombre: 'Etiopía' } }).temp;
const frutalT = C.compute({ recipe: rec('v60-46-clasico'), dosis: 20, tune: 'frutal', grinder: C.grinder('c3s'), offset: 0, bean: { tueste: 'claro', nombre: 'Etiopía' } }).temp;
ok('"más dulce" sube y "más frutal" baja, siempre dentro de la banda', dulceT > frutalT && dulceT <= 96 && frutalT >= 94);
ok('explica la temperatura en las notas', calc('v60-46-clasico', { tueste: 'claro', nombre: 'Etiopía' }).notas.some((n) => n.includes('banda de 94 a 96')));
ok('cold brew sin temperatura no se toca', calc('cold-listo', { proceso: 'natural' }).temp === null);
ok('el café semilla fermentado es anaeróbico', C.procesoDe(C.SEED_BEANS.find((b) => b.id === 'seed-wineyeast')).id === 'anaerobico');

/* ---------- Inventario ---------- */
const st = C.store.get();
st.beans.push({ id: 'xbolsa', nombre: 'Bolsa de prueba', tueste: 'medio', pesoInicial: 250, pesoRestante: 20 });
let inv = C.store.descontar('xbolsa', 15);
ok('descuenta la dosis: 20 − 15 = 5 g', inv.gramos === 5 && st.beans.find((b) => b.id === 'xbolsa').pesoRestante === 5);
ok('tazas aproximadas (5 g / 15 g = 0)', inv.tazas === 0);
inv = C.store.descontar('xbolsa', 15);
ok('nunca baja de 0 g', inv.gramos === 0 && st.beans.find((b) => b.id === 'xbolsa').pesoRestante === 0);
ok('café sin control de inventario → no descuenta', C.store.descontar('seed-limu', 15) === null);
ok('café inexistente → no descuenta', C.store.descontar('nope', 15) === null);
ok('texto de inventario', C.inventarioTxt(C.inventario({ pesoRestante: 180 }, 15)) === 'Quedan 180 g · ≈ 12 tazas de 15 g');
const b1 = C.schema.bean({ id: 'xb1', nombre: 'X', pesoInicial: 250, pesoRestante: 400 });
ok('esquema: quedan nunca supera la bolsa', b1.pesoRestante === 250);
ok('esquema: gramos negativos se rechazan', throwsInvalid(() => C.schema.bean({ id: 'xb2', nombre: 'X', pesoRestante: -5 })));
ok('esquema: proceso desconocido se rechaza', throwsInvalid(() => C.schema.bean({ id: 'xb3', nombre: 'X', proceso: '<script>' })));

/* ---------- Brújula del café ---------- */
const snap = C.snapshot(calc('v60-hoffmann-ultimate', null));
ok('5 diagnósticos', C.DIAGS.length === 5);
ok('ácido/aguado → más fino o +2 °C', /más fino/.test(C.consejoPara('sub', snap)) && /sube 2 °C/.test(C.consejoPara('sub', snap)));
ok('amargo/seco → más grueso o −2 °C', /más grueso/.test(C.consejoPara('sobre', snap)) && /baja 2 °C/.test(C.consejoPara('sobre', snap)));
ok('en clics del molino (C3S: "1–2 clics")', C.consejoPara('sub', snap).includes('1–2 clics'));
ok('muy débil → más café', /sube 1 g/.test(C.consejoPara('debil', snap)));
ok('muy intenso → menos café', /baja 1 g/.test(C.consejoPara('intenso', snap)));
ok('equilibrado → repetir', /repite/.test(C.consejoPara('equilibrado', snap)));
ok('cold brew: corrige con tiempo, no con temperatura', /2 h/.test(C.consejoPara('sub', C.snapshot(calc('cold-listo', null)))));
ok('dirección del molino', C.diagDir('sub') === -1 && C.diagDir('sobre') === 1 && C.diagDir('debil') === 0);
const brew = Object.assign({}, snap, { id: 'xbrew1', ts: new Date().toISOString(), diagnostico: 'sub', consejo: C.consejoPara('sub', snap) });
ok('esquema: registro con diagnóstico y consejo es válido', C.schema.brew(JSON.parse(JSON.stringify(brew))).diagnostico === 'sub');
ok('esquema: diagnóstico inventado se rechaza', throwsInvalid(() => C.schema.brew(Object.assign({}, brew, { diagnostico: 'raro' }))));
ok('esquema: consejo > 300 caracteres se rechaza', throwsInvalid(() => C.schema.brew(Object.assign({}, brew, { consejo: 'x'.repeat(301) }))));

/* ---------- Tónica ---------- */
const et = calc('espresso-tonic', null);
ok('espresso tonic: 36 g de espresso sobre 108 ml de tónica (1:3)', et.agua === 36 && et.tonica.ml === 108 && et.tonica.base === 36);
const ct = calc('cold-tonic', null);
ok('cold brew tonic: 60 ml de concentrado y 150 ml de tónica por vaso', ct.tonica.base === 60 && ct.tonica.ml === 150);
ok('cold brew tonic: calcula cuántos vasos rinde', ct.tonica.vasos === Math.floor((700 - 200) / 60));
ok('tónica en la preparación', et.prep.some((t) => t.includes('108 ml de tónica')));
ok('snapshot guarda la tónica y pasa el esquema', C.schema.brew(JSON.parse(JSON.stringify(Object.assign({}, C.snapshot(et), { id: 'xt1', ts: new Date().toISOString() })))).tonica === 108);
ok('receta propia con tónica pasa el esquema', C.schema.recipe({ id: 'xmt', metodo: 'espresso', nombre: 'Mi tonic', dosis: 18, ratio: 2, temp: 93, grind: 250, fin: 28, tonica: { base: null, factor: 3 }, steps: [{ kind: 'pour', t: 0, to: 1 }, { kind: 'end', t: 28 }] }).tonica.factor === 3);
ok('factor de tónica absurdo se rechaza', throwsInvalid(() => C.schema.recipe({ id: 'xmt2', metodo: 'espresso', nombre: 'x', dosis: 18, ratio: 2, temp: 93, grind: 250, fin: 28, tonica: { factor: 99 }, steps: [{ kind: 'pour', t: 0, to: 1 }, { kind: 'end', t: 28 }] })));

/* ---------- Biblioteca oficial ---------- */
ok('todas las recetas incluidas son builtIn', C.RECIPES.every((r) => r.builtIn === true));
ok('todas tienen perfil en taza e ideal para', C.RECIPES.every((r) => r.perfil && r.ideal));
ok('ninguna receta propia puede usar el id de una oficial', throwsInvalid(() => C.schema.recipe({ id: 'cold-tonic', metodo: 'coldbrew', nombre: 'x', dosis: 50, ratio: 7, temp: null, grind: 1000, fin: 60, steps: [{ kind: 'pour', t: 0, to: 1 }, { kind: 'end', t: 60 }] })));
const fake = C.schema.recipe({ id: 'xmia9', builtIn: true, popular: true, metodo: 'v60', nombre: 'x', dosis: 15, ratio: 16, temp: 93, grind: 550, fin: 60, steps: [{ kind: 'pour', t: 0, to: 1 }, { kind: 'end', t: 60 }] });
ok('una receta importada no puede hacerse pasar por oficial', fake.builtIn === undefined && fake.custom === true && fake.popular === false);
ok('Kasuya Devil/God, Switch 50/50 y AeroPress de Wendelboe con fuente https', ['switch-kasuya-devil', 'switch-chronicler-5050', 'aeropress-wendelboe', 'aeropress-faux-espresso'].every((id) => rec(id).fuente.url.startsWith('https://')));
ok('cold brew clásico 1:13 y 16 h', rec('cold-listo').ratio === 13 && rec('cold-listo').fin === 16 * 3600);
ok('japonés helado: 60 % caliente / 40 % hielo', rec('v60-japones-helado').hielo === 0.4);
ok('moka con corte en frío', rec('moka-base').steps.some((p) => /agua fría/.test(p.text)));

/* ---------- Cronómetro: tiempo por marcas de reloj, no por conteo ---------- */
const r = calc('v60-hoffmann-ultimate', null);
const s2 = C.store.get();
s2.active = { titulo: 'x', snap: C.snapshot(r), estado: 'corriendo', inicioTs: Date.now() - 125000, pausado: 0, pausaTs: null, final: null };
ok('vuelve del bloqueo: tras 125 s reales quedan total − 125 (±0,5 s)', cerca(C.brewMode.remaining(), r.total - 125));
s2.active.pausado = 20000;
ok('las pausas se descuentan con marcas reales', cerca(C.brewMode.remaining(), r.total - 105));
s2.active = { titulo: 'x', snap: C.snapshot(r), estado: 'pausa', inicioTs: Date.now() - 60000, pausado: 0, pausaTs: Date.now() - 30000, final: null };
ok('en pausa el reloj no avanza aunque pase el tiempo', cerca(C.brewMode.remaining(), r.total - 30));
s2.active = { titulo: 'x', snap: C.snapshot(r), estado: 'corriendo', inicioTs: Date.now() - (r.total + 500) * 1000, pausado: 0, pausaTs: null, final: null };
const nBrews = s2.brews.length;
C.restoreActive();
ok('si terminó mientras la app estaba cerrada, se guarda sola en la bitácora y el proceso termina', s2.active === null && s2.brews.length === nBrews + 1 && s2.brews[0].tiempo === Math.round(r.total) && s2.brews[0].rating === 0);
s2.brews.shift();

/* ---------- Dosis por receta y molienda según la cantidad ---------- */
const dosisRg = C.dosisRango(rec('v60-hoffmann-ultimate'));
ok('V60 Hoffmann: rango 10–35 g (tope de 35 g)', dosisRg[0] === 10 && dosisRg[1] === 35);
ok('todo rango de receta contiene su dosis base y cabe en 1–200 g', C.RECIPES.every((x) => { const g = C.dosisRango(x); return g[0] <= x.dosis && x.dosis <= g[1] && g[0] >= 1 && g[1] <= 200; }));
const gr0 = calc('v60-hoffmann-ultimate', null);
const grSel = (rid, dosis) => C.compute({ recipe: rec(rid), dosis, tune: 'equilibrado', grinder: C.grinder('c3s'), offset: 0, bean: null });
ok('con más café en V60 la molienda sube (más gruesa)', grSel('v60-hoffmann-ultimate', 30).um > gr0.um && grSel('v60-hoffmann-ultimate', 10).um < gr0.um);
ok('con la dosis de la receta la molienda no cambia', grSel('v60-hoffmann-ultimate', rec('v60-hoffmann-ultimate').dosis).um === gr0.um);
ok('en prensa y espresso la dosis no cambia la molienda', grSel('french-clasica', 60).um === grSel('french-clasica', 30).um && grSel('espresso-clasico', 20).um === grSel('espresso-clasico', 18).um);
s2.active = null;

/* ---------- Seguridad del respaldo con los campos nuevos ---------- */
const good = JSON.parse(C.store.export()).datos;
good.beans = [{ id: 'xb9', nombre: 'Bolsa', proceso: 'natural', pesoInicial: 250, pesoRestante: 100 }];
good.brews = [Object.assign({}, brew, { id: 'xbr9' })];
const wrap = (d) => JSON.stringify({ app: 'bitacora-cafe', datos: d });
C.store.import(wrap(good));
ok('importa café con proceso e inventario y registro con brújula', C.store.get().beans[0].pesoRestante === 100 && C.store.get().brews[0].diagnostico === 'sub');
const before = JSON.stringify(C.store.get());
const bad = (fn) => { const d = JSON.parse(JSON.stringify(good)); fn(d); return wrap(d); };
ok('un consejo con HTML queda como texto plano (C.esc lo escapa al pintar)', C.schema.brew(Object.assign({}, brew, { consejo: '<img src=x onerror=alert(1)>' })).consejo.startsWith('<img'));
ok('rechaza gramos como texto', throwsInvalid(() => C.store.import(bad((d) => { d.beans[0].pesoRestante = '100'; }))));
ok('rechaza diagnóstico inválido', throwsInvalid(() => C.store.import(bad((d) => { d.brews[0].diagnostico = 'x'; }))));
ok('rechaza tónica fuera de rango', throwsInvalid(() => C.store.import(bad((d) => { d.brews[0].tonica = -1; }))));
ok('rechaza > 5 MB', throwsInvalid(() => C.store.import(' '.repeat(5 * 1024 * 1024 + 1))));
C.store.import('{"app":"bitacora-cafe","datos":{"beans":[],"__proto__":{"polluted":1}}}');
ok('__proto__ no contamina', ({}).polluted === undefined);
C.store.import(wrap(good));
ok('estado intacto tras los rechazos', JSON.stringify(C.store.get()) === before);

process.exitCode = done() ? 1 : 0;
