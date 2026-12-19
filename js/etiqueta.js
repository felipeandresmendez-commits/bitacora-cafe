/* Leer la bolsa de café desde una foto, SIN enviar nada a internet.
   OCR en el dispositivo con Tesseract.js (carpeta vendor/tesseract, propia: no hay CDN ni servidor) + un
   intérprete de texto que reconoce nombre, tostador, origen, notas, tueste, proceso, fecha de tueste y peso.
   El resultado es una SUGERENCIA: rellena el editor de café y la persona revisa antes de guardar. */
(function () {
  const C = window.Cafe;

  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const limpia = (s, max) => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s:·\-–—|•*]+|[\s·\-–—|•*:]+$/g, '').trim().slice(0, max);

  const PAISES = ['colombia', 'etiopia', 'ethiopia', 'brasil', 'brazil', 'guatemala', 'costa rica', 'kenia', 'kenya', 'peru', 'mexico', 'honduras',
    'el salvador', 'panama', 'nicaragua', 'ruanda', 'rwanda', 'burundi', 'bolivia', 'ecuador', 'indonesia', 'sumatra', 'yemen', 'tanzania', 'uganda',
    'india', 'vietnam', 'papua', 'jamaica', 'republica dominicana', 'haiti', 'venezuela', 'china', 'laos', 'tailandia', 'thailand'];
  const CLAVES_ORIGEN = /(region|finca|farm|estate|productor|producer|altitud|altitude|masl|msnm|m\.s\.n\.m|variedad|variety|varietal|cooperativa|coop\b|lote|lot\b|origen|origin|cosecha|harvest|washing station|beneficio)/;
  const IGNORA_NOMBRE = /(peso|neto|net\b|net wt|tostad|roast|fecha|lote|www\.|http|@|\.com|\.cl|\.co\b|notas|notes|sabor|flavor|flavour|proceso|process|altitud|variedad|variety|moler|molido|grano|beans|ingredientes|vence|consumir|best before|exp\b|origen|origin|\d\s*g\b|kg\b|cata\b|specialty|especialidad|100%|arabica)/;

  const titulo = (t) => t.split(' ').map((w) => (w.length > 2 && w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w)).join(' ');
  const MESES = { ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12 };
  const ymd = (y, m, d) => {
    if (y < 100) y += 2000;
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return '';
    const hoy = new Date();
    if (dt > hoy || y < 2015) return '';
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  };
  const fechaEn = (txt) => {
    let m = txt.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
    if (m) { const r = ymd(+m[1], +m[2], +m[3]); if (r) return r; }
    m = txt.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/);
    if (m) {
      let d = +m[1], mo = +m[2];
      if (mo > 12 && d <= 12) { const t = d; d = mo; mo = t; } /* mes/día de textos en inglés */
      const r = ymd(+m[3], mo, d); if (r) return r;
    }
    m = txt.match(/\b(\d{1,2})\s*(?:de\s+)?([a-z]{3})[a-z]*\.?\s*(?:de\s+|,?\s*)(\d{2}|\d{4})\b/);
    if (m && MESES[m[2]]) { const r = ymd(+m[3], MESES[m[2]], +m[1]); if (r) return r; }
    m = txt.match(/\b([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/);
    if (m && MESES[m[1]]) { const r = ymd(+m[3], MESES[m[1]], +m[2]); if (r) return r; }
    return '';
  };

  /* lineas: [{ text, h }] (h = alto de la línea en px; 0 si no se conoce). Devuelve solo lo que reconoció. */
  C.etiquetaParse = (lineas) => {
    const L = lineas.map((l) => ({ t: limpia(l.text, 160), n: norm(l.text), h: Number(l.h) || 0 })).filter((l) => l.t.length > 1);
    const out = {};
    const todo = L.map((l) => l.n).join('\n');

    /* Peso de la bolsa */
    const pesos = [...todo.matchAll(/(\d{1,4}(?:[.,]\d+)?)\s*(kg|gramos|grs?|g)\b/g)]
      .map((m) => (m[2] === 'kg' ? parseFloat(m[1].replace(',', '.')) * 1000 : parseFloat(m[1].replace(',', '.'))))
      .filter((g) => g >= 50 && g <= 5000);
    if (pesos.length) out.pesoInicial = Math.round(pesos[0]);

    /* Fecha de tueste: primero junto a la palabra clave; nunca una fecha de vencimiento */
    for (const l of L) {
      if (/(vence|vencimiento|consumir|caduc|best before|bb\b|exp)/.test(l.n)) continue;
      if (/(tostad|tueste|roast|torref)/.test(l.n)) { const f = fechaEn(l.n); if (f) { out.fechaTueste = f; break; } }
    }
    if (!out.fechaTueste) {
      const f = L.filter((l) => !/(vence|vencimiento|consumir|caduc|best before|bb\b|exp)/.test(l.n)).map((l) => fechaEn(l.n)).find(Boolean);
      if (f) out.fechaTueste = f;
    }

    /* Tueste y proceso */
    if (/\b(medium[\s-]*dark|medio[\s-]*oscuro|dark|oscuro|italian|french roast)\b/.test(todo) && !/\b(medium|medio)\b/.test(todo)) out.tueste = 'oscuro';
    else if (/\b(light|claro|ligero|clara)\b/.test(todo) && !/\b(medium|medio|dark|oscuro)\b/.test(todo)) out.tueste = 'claro';
    else if (/\b(medium|medio|media)\b/.test(todo)) out.tueste = 'medio';
    /* Proceso: se busca primero en la línea que dice "proceso"; si no, en el resto menos las notas de cata
       (un "miel" en "arándano y miel" no es un honey) */
    const lProc = L.filter((l) => /proces/.test(l.n)).map((l) => l.n).join('\n');
    const sinNotas = L.filter((l) => !/^(notas?|notes|tasting|flavou?rs?|sabor|perfil|cata)\b/.test(l.n)).map((l) => l.n).join('\n');
    const proc = (txt) => {
      if (/(anaerob|fermentaci|carbonic|wine yeast|levadura|thermal shock)/.test(txt)) return 'anaerobico';
      if (/\bhoney\b|\bmiel\b/.test(txt)) return 'honey';
      if (/\bnatural\b|\bsecado\b|dry process/.test(txt)) return 'natural';
      if (/\b(washed|lavado|humedo|wet process)\b/.test(txt)) return 'lavado';
      return '';
    };
    const pr = proc(lProc) || proc(sinNotas);
    if (pr) out.proceso = pr;

    /* Notas de cata */
    for (let i = 0; i < L.length; i++) {
      const m = L[i].t.match(/^(?:notas?(?:\s+de\s+cata)?|notes|tasting notes|flavou?rs?|sabor(?:es)?|perfil|cata)\s*[:\-–]?\s*(.*)$/i);
      if (!m) continue;
      let txt = m[1];
      if (!txt && L[i + 1]) txt = L[i + 1].t;
      txt = limpia(txt.replace(/\s*[,;/|•]\s*|\s+[-–]\s+/g, ' · '), 90);
      if (txt) { out.notas = txt; break; }
    }

    /* Tostador */
    for (const l of L) {
      const m = l.t.match(/(?:tostado(?:\s+por)?|roasted\s+by|tostador(?:es)?|roaster)\s*[:\-–]?\s*(.+)$/i);
      if (m && limpia(m[1], 50).length > 2 && !fechaEn(norm(m[1]))) { out.tostador = limpia(titulo(m[1]), 50); break; }
    }
    if (!out.tostador) {
      const r = L.find((l) => /(roasters?|roastery|tostaduria|tostadores|\bcoffee\b|\bcafe\b)/.test(l.n) && l.t.length <= 50 && !IGNORA_NOMBRE.test(l.n.replace(/coffee|cafe/g, '')));
      if (r) out.tostador = limpia(titulo(r.t), 50);
    }

    /* Nombre: la línea más grande de la etiqueta (y la contigua de tamaño parecido); si no hay tamaños, la primera válida */
    const cand = L.map((l, i) => ({ l, i })).filter(({ l }) => {
      const letras = (l.t.match(/[a-záéíóúüñ]/gi) || []).length;
      return l.t.length >= 3 && l.t.length <= 60 && letras / l.t.length >= 0.6 && !IGNORA_NOMBRE.test(l.n) && !(out.tostador && l.t === out.tostador);
    });
    if (cand.length) {
      const hMax = Math.max(...cand.map((c) => c.l.h));
      const base = hMax > 0 ? cand.find((c) => c.l.h === hMax) : cand[0];
      let nom = base.l.t;
      const sig = L[base.i + 1];
      if (hMax > 0 && sig && sig.h >= hMax * 0.6 && sig.t.length <= 30 && cand.some((c) => c.i === base.i + 1)) nom += ' ' + sig.t;
      out.nombre = limpia(titulo(nom), 60);
    }
    /* Origen / finca: líneas con un país o con palabras de origen */
    const origen = L.filter((l) => (PAISES.some((p) => new RegExp('\\b' + p + '\\b').test(l.n)) || CLAVES_ORIGEN.test(l.n)) && !/(tostad|roast|vence|peso|net\b)/.test(l.n))
      .map((l) => limpia(l.t.replace(/^(?:origen|origin|region|región)\s*[:\-–]?\s*/i, ''), 70)).filter((t) => t.length > 2);
    /* Lo que ya está en el nombre ("Etiopía Guji") no se repite en el origen, salvo que sea lo único que hay */
    const nn = norm(out.nombre || '');
    const extra = origen.filter((t) => !nn || !nn.includes(norm(t)));
    const lista = extra.length ? extra : origen;
    if (lista.length) out.detalle = limpia(titulo([...new Set(lista)].slice(0, 2).join(' · ')), 70);

    return out;
  };

  /* ---------- OCR en el dispositivo ---------- */
  const BASE = () => new URL('vendor/tesseract/', document.baseURI).href;
  const cargaScript = (src) => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar el lector de etiquetas'));
    document.head.appendChild(s);
  });

  /* Foto → lienzo en grises y contraste, hasta 1800 px: más legible para el OCR y liviano para el iPhone */
  const aLienzo = (file) => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 1800 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const ctx = c.getContext('2d');
      ctx.filter = 'grayscale(1) contrast(1.35)';
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen')); };
    img.src = url;
  });

  let worker = null;
  /* Lee la foto y devuelve la sugerencia { nombre, tostador, detalle, notas, tueste, proceso, fechaTueste, pesoInicial }.
     onProgreso(0..1, texto) para la barra de avance. */
  C.etiquetaLeer = async (file, onProgreso) => {
    if (!file || !/^image\//.test(file.type)) throw new Error('Elige una foto');
    const avance = (f, t) => { if (onProgreso) onProgreso(Math.max(0, Math.min(1, f)), t); };
    avance(0.02, 'Preparando lector…');
    if (!window.Tesseract) await cargaScript(BASE() + 'tesseract.min.js');
    if (!worker) {
      worker = await window.Tesseract.createWorker('spa+eng', 1, {
        workerPath: BASE() + 'worker.min.js', corePath: BASE() + 'core', langPath: BASE() + 'lang', gzip: true, workerBlobURL: false,
        logger: (m) => { if (m.status === 'recognizing text') avance(0.2 + 0.78 * m.progress, 'Leyendo etiqueta…'); else if (m.status && /load|init/.test(m.status)) avance(0.02 + 0.18 * (m.progress || 0), 'Preparando lector…'); }
      });
    }
    avance(0.2, 'Leyendo etiqueta…');
    const lienzo = await aLienzo(file);
    const res = await worker.recognize(lienzo);
    const d = res.data || {};
    let lineas = d.lines;
    if (!lineas && d.blocks) lineas = d.blocks.flatMap((b) => (b.paragraphs || []).flatMap((p) => p.lines || []));
    lineas = (lineas || []).map((l) => ({ text: l.text, h: l.bbox ? l.bbox.y1 - l.bbox.y0 : 0 }));
    if (!lineas.length && d.text) lineas = d.text.split('\n').map((t) => ({ text: t, h: 0 }));
    avance(1, 'Listo');
    return C.etiquetaParse(lineas);
  };
})();
