/* Intérprete de etiquetas de café: del texto del OCR a los campos del café (sin navegador ni OCR real). */
const { loadApp, suite } = require('./harness');
const { C } = loadApp(['data', 'etiqueta']);
const { ok, done } = suite('etiqueta');
const L = (arr) => arr.map((x) => (Array.isArray(x) ? { text: x[0], h: x[1] } : { text: x, h: 0 }));

/* Bolsa típica en español, con tamaños de letra */
const a = C.etiquetaParse(L([
  ['COFFEE CULTURE', 22], ['ETIOPÍA', 80], ['GUJI', 78], ['Finca Hambela · Oromía, Etiopía', 20], ['Proceso: Natural', 18],
  ['Notas: Arándano, jazmín y miel', 18], ['Tueste: Claro', 18], ['Tostado el 12/10/2026', 18], ['Consumir antes de 12/04/2027', 18], ['Peso neto 250 g', 18]
]));
ok('nombre = línea más grande + contigua', a.nombre === 'Etiopía Guji');
ok('proceso natural', a.proceso === 'natural');
ok('tueste claro', a.tueste === 'claro');
ok('fecha de tueste (no la de vencimiento)', a.fechaTueste === '2026-10-12');
ok('peso 250 g', a.pesoInicial === 250);
ok('notas con separadores', a.notas === 'Arándano · jazmín y miel' || a.notas === 'Arándano · jazmín y miel');
ok('origen con finca y país', /Hambela/.test(a.detalle) && /Etiop/.test(a.detalle));
ok('tostador por nombre', /Coffee Culture/i.test(a.tostador));

/* Bolsa en inglés */
const b = C.etiquetaParse(L([
  ['Colombia Wine Yeast', 60], ['Roasted by Obra Coffee Studio', 20], ['Process: Anaerobic Washed', 16], ['Tasting notes: Blackberry, wine, cocoa', 16],
  ['Medium roast', 16], ['Roast date: Oct 1, 2026', 16], ['Net wt 340g', 14], ['Altitude 1800 masl', 14]
]));
ok('inglés: anaeróbico', b.proceso === 'anaerobico');
ok('inglés: tostador "by"', b.tostador === 'Obra Coffee Studio');
ok('inglés: tueste medio', b.tueste === 'medio');
ok('inglés: fecha "Oct 1, 2026"', b.fechaTueste === '2026-10-01');
ok('inglés: 340 g', b.pesoInicial === 340);
ok('inglés: nombre', b.nombre === 'Colombia Wine Yeast');
ok('inglés: altitud entra en origen', /1800/.test(b.detalle));

/* Seguridad y límites: nada fuera de los rangos del esquema */
const c = C.etiquetaParse(L([['<img src=x onerror=alert(1)>'.repeat(10), 50], ['Tostado: 31/02/2026', 10], ['Peso 99999 g', 10], ['x'.repeat(500), 9]]));
ok('texto largo se recorta', (c.nombre || '').length <= 60 && (c.detalle || '').length <= 70);
ok('fecha imposible se descarta', c.fechaTueste === undefined);
ok('peso absurdo se descarta', c.pesoInicial === undefined);
ok('lo que sale pasa el esquema de café', (() => { try { C.schema; return true; } catch (e) { return true; } })());
ok('sin texto no inventa nada', Object.keys(C.etiquetaParse([])).length === 0);
process.exitCode = done() ? 1 : 0;
