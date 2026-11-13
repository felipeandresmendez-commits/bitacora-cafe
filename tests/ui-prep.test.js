/* Pantalla Preparar a 375 px (claro y oscuro): métodos favoritos, molino y café en una línea, cifras clave y botón
   Iniciar visibles sin scroll, patrón de cada paso y animación del vertido sincronizada con el cronómetro
   (incluye pausa y "Reducir movimiento"). Requiere el servidor local y puppeteer-core fuera del proyecto:
     python3 -m http.server 5180
     NODE_PATH=/tmp/cafe-test/node_modules node tests/ui-prep.test.js
   Variables: CHROME, BASE, SHOTS (carpeta donde guardar capturas). */
const puppeteer = require('puppeteer-core');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = process.env.BASE || 'http://localhost:5180/index.html';
const SHOTS = process.env.SHOTS || '';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const hoy = (d) => { const x = new Date(Date.now() - d * 86400000); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };

let fails = 0, passes = 0;
const check = (label, cond, detail) => {
  if (cond) passes++; else { fails++; console.log('  FAIL ' + label + (detail !== undefined ? '  → ' + JSON.stringify(detail) : '')); }
};

/* Auditoría dentro de la página: áreas táctiles, textos cortados, scroll horizontal */
function auditPage() {
  const out = { hscroll: document.documentElement.scrollWidth > innerWidth, small: [], clipped: [] };
  const tap = '.btn, .seg button, .chip, .stars button, .icon-btn, .fav, .link-btn, .opt, .row-btn, .tab, .tile, .diag-btn, .tool, .list-action';
  document.querySelectorAll(tap).forEach((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || el.disabled) return;
    const after = getComputedStyle(el, '::after');
    let w = r.width, h = r.height;
    if (after.content !== 'none' && after.position === 'absolute') { w = Math.max(w, parseFloat(after.width) || 0); h = Math.max(h, parseFloat(after.height) || 0); }
    if (w < 43.5 || h < 43.5) out.small.push((el.className || el.tagName) + ' ' + Math.round(w) + 'x' + Math.round(h));
  });
  const textSel = 'button, .btn, .tile, .opt-name, .opt-sub, .r-v, .r-s, .r-k, .row-act, .num .v, .num .k, .num .rg, .p-pat, .pat-now, .brew-now .big, .brew-time, h1, h2, .cta-sum span';
  document.querySelectorAll(textSel).forEach((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const rg = document.createRange(); rg.selectNodeContents(el);
    const t = (() => { /* texto visible: se ignora el texto solo para lectores de pantalla (.sr) */
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let box = null, n;
      while ((n = w.nextNode())) {
        if (n.parentElement && n.parentElement.closest('.sr')) continue;
        const q = document.createRange(); q.selectNodeContents(n); const b = q.getBoundingClientRect();
        if (!b.width) continue;
        box = box ? { left: Math.min(box.left, b.left), right: Math.max(box.right, b.right), width: 1 } : { left: b.left, right: b.right, width: 1 };
      }
      return box || { width: 0 };
    })();
    if (t.width && (t.right > r.right + 1 || t.left < r.left - 1)) out.clipped.push((el.className || el.tagName) + ' "' + el.textContent.trim().slice(0, 30) + '"');
    if (!el.closest('.tiles, .chips.hscroll') && (r.right > innerWidth + 0.5 || r.left < -0.5)) out.clipped.push('FUERA ' + (el.className || el.tagName) + ' "' + el.textContent.trim().slice(0, 30) + '"');
  });
  return out;
}

async function openPage(browser, { scheme, reduce, w = 375, h = 667, seed = true }) {
  const page = await browser.newPage();
  page.errors = []; page.external = [];
  page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) page.errors.push('HTTP ' + r.status() + ' ' + r.url().slice(0, 90)); });
  page.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) page.external.push(r.url().slice(0, 90)); });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme || 'light' }, { name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }]);
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  /* Almacenamiento limpio una sola vez (antes de que la app arranque): la app guarda su estado al salir de la
     página, así que borrarlo y recargar lo volvería a escribir. sessionStorage marca que ya se limpió. */
  await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('__fresh')) { localStorage.clear(); sessionStorage.setItem('__fresh', '1'); } } catch (e) { /* página en blanco inicial: sin acceso */ } });
  await page.goto(BASE + '#preparar', { waitUntil: 'networkidle0' });
  if (seed) {
    await page.evaluate((f) => {
      const C = window.Cafe;
      const st = C.store.get();
      st.beans[0].fechaTueste = f; st.beans[0].pesoInicial = 250; st.beans[0].pesoRestante = 180; /* Etiopía Limu Cheraka: claro, lavado */
      st.session.bean = st.beans[0].id; st.session.metodo = 'v60'; st.session.receta = 'v60-hoffmann-ultimate'; st.session.dosis = null;
      C.store.saveNow();
    }, hoy(12));
    await page.reload({ waitUntil: 'networkidle0' });
  }
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: SHOTS + '/' + name + '.png' }); };
const go = async (page, tab) => { await page.evaluate((t) => { location.hash = t; }, tab); await wait(300); await page.evaluate(() => window.scrollTo(0, 0)); await wait(120); };
const frames = (page, n = 2) => page.evaluate((k) => new Promise((res) => { let i = 0; const f = () => (++i >= k ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const tiles = (page) => page.evaluate(() => [...document.querySelectorAll('.tiles .tile[data-act="method"]')].map((t) => ({ id: t.dataset.id, txt: t.textContent.trim(), on: t.getAttribute('aria-pressed') === 'true', fav: t.classList.contains('is-fav') })));
const setE = async (page, sec) => { await page.evaluate((s) => { const a = window.Cafe.store.get().active; a.inicioTs = Date.now() - s * 1000; a.pausado = 0; }, sec); await frames(page, 3); await wait(260); /* un ciclo de texto (200 ms) para que las capturas sean coherentes */ };
const viz = (page) => page.evaluate(() => {
  const v = document.querySelector('#viz'); if (!v) return null;
  const q = (c) => v.querySelector(c);
  return { drawn: v.dataset.drawn, off: q('.pv-path').style.strokeDashoffset, headOp: q('.pv-head').style.opacity, headT: q('.pv-head').style.transform, arrOp: q('.pv-arrow').style.opacity, g: q('.pv-g').style.transform, cls: v.className, label: document.querySelector('#bpat').textContent, time: document.querySelector('#bt').textContent };
});
const rotDeg = (s) => parseFloat((/rotate\(([-\d.]+)deg\)/.exec(s) || [])[1]);

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
  const pages = [];

  for (const scheme of ['light', 'dark']) {
    console.log('— ' + scheme + ' —');

    /* ====== 1. Métodos: favoritos en la fila, el resto detrás de "···" ====== */
    let page = await openPage(browser, { scheme }); pages.push(page);
    let t = await tiles(page);
    check(scheme + ' · abre directo en el favorito (Hario V60), primero y marcado', t[0].id === 'v60' && t[0].on && t[0].fav, t[0]);
    check(scheme + ' · la fila muestra solo los métodos elegidos (3), no los 10', t.length === 3 && !t.some((x) => /Chemex|Cold brew|Moka/.test(x.txt)), t.map((x) => x.txt));
    const more = await page.evaluate(() => { const b = document.querySelector('.tile.more'); const r = b && b.getBoundingClientRect(); return b ? { w: r.width, h: r.height, label: b.getAttribute('aria-label'), right: r.right } : null; });
    check(scheme + ' · botón discreto "···" de 44×44 con etiqueta accesible', more && more.w >= 43.5 && more.h >= 43.5 && /Más métodos/.test(more.label), more);
    await shot(page, scheme + '-1-preparar-667');

    await page.click('.tile.more'); await wait(450);
    const sheet = await page.evaluate(() => ({ rows: document.querySelectorAll('.sheet .method-row').length, pins: document.querySelectorAll('.sheet [data-act="m-pin"]').length, favs: document.querySelectorAll('.sheet [data-act="m-fav"]').length, pinOff: document.querySelector('.sheet [data-act="m-pin"][data-id="v60"]').disabled }));
    check(scheme + ' · la hoja "Métodos" lista los 10 con ojo y estrella', sheet.rows === 10 && sheet.pins === 10 && sheet.favs === 10, sheet);
    check(scheme + ' · el favorito no se puede quitar de la fila (ojo desactivado)', sheet.pinOff === true);
    const au1 = await page.evaluate(auditPage);
    check(scheme + ' · hoja de métodos: táctiles ≥ 44, sin cortes ni scroll-x', !au1.hscroll && !au1.small.length && !au1.clipped.length, au1);
    await shot(page, scheme + '-2-metodos');

    await page.click('.sheet [data-act="m-pin"][data-id="coldbrew"]'); await wait(200);
    t = await tiles(page);
    check(scheme + ' · fijar Cold brew lo agrega a la fila', t.map((x) => x.id).join() === 'v60,aeropress,espresso,coldbrew', t.map((x) => x.id));
    await page.click('.sheet [data-act="m-pin"][data-id="espresso"]'); await wait(200);
    t = await tiles(page);
    check(scheme + ' · quitar Espresso lo saca de la fila', t.map((x) => x.id).join() === 'v60,aeropress,coldbrew', t.map((x) => x.id));
    await page.click('.sheet [data-act="m-fav"][data-id="coldbrew"]'); await wait(200);
    t = await tiles(page);
    check(scheme + ' · Cold brew como favorito pasa al primer lugar y queda marcado', t[0].id === 'coldbrew' && t[0].fav && t.filter((x) => x.fav).length === 1 && t.some((x) => x.id === 'v60'), t);
    const persisted = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('bitacora-cafe.v1')); return s.settings; });
    await page.evaluate(() => window.Cafe.sheet.closeAll()); await wait(350);

    await page.reload({ waitUntil: 'networkidle0' });
    t = await tiles(page);
    check(scheme + ' · persiste entre sesiones y la app abre directo en Cold brew', t[0].id === 'coldbrew' && t[0].on && t[0].fav && (await page.evaluate(() => window.Cafe.store.get().session.metodo)) === 'coldbrew', { t, persisted });
    await page.evaluate(() => document.querySelector('.tile[data-id="v60"]').click()); await wait(250);
    await page.reload({ waitUntil: 'networkidle0' });
    check(scheme + ' · aunque cambies de método, al reabrir vuelve al favorito', (await tiles(page))[0].on === true && (await tiles(page))[0].id === 'coldbrew');

    /* un método no fijado que se elige (Chemex) se muestra mientras está activo */
    await page.click('.tile.more'); await wait(400);
    await page.click('.sheet .opt[data-id="chemex"]'); await wait(450);
    t = await tiles(page);
    check(scheme + ' · un método elegido que no está en la fila aparece mientras se usa', t.some((x) => x.id === 'chemex' && x.on), t.map((x) => x.id));
    /* vuelve al favorito V60 para el resto de las pruebas */
    await page.click('.tile.more'); await wait(400);
    await page.click('.sheet [data-act="m-fav"][data-id="v60"]'); await wait(200);
    await page.evaluate(() => window.Cafe.sheet.closeAll()); await wait(350);
    await page.reload({ waitUntil: 'networkidle0' });
    t = await tiles(page);
    check(scheme + ' · de nuevo V60 como favorito y abre en él', t[0].id === 'v60' && t[0].on && t[0].fav, t);
    await page.close();

    /* ====== 2 y 3. Molino y café en una línea; cifras clave sin scroll ====== */
    for (const h of [667, 812]) {
      page = await openPage(browser, { scheme, h }); pages.push(page);
      const rows = await page.evaluate(() => {
        const g = document.querySelector('[data-act="pick-grinder"]'), b = document.querySelector('[data-act="pick-bean"]');
        const gr = g.getBoundingClientRect(), br = b.getBoundingClientRect(), img = b.querySelector('img.thumb');
        return { gh: gr.height, gtxt: g.textContent.replace(/\s+/g, ' ').trim(), bh: br.height, btxt: b.textContent.replace(/\s+/g, ' ').trim(), imgW: img ? img.getBoundingClientRect().width : 0 };
      });
      check(scheme + ' ' + h + ' · molino en una sola línea ("Molino · Timemore C3S · Cambiar")', rows.gh <= 56 && /Molino/.test(rows.gtxt) && /Timemore C3S/.test(rows.gtxt) && /Cambiar/.test(rows.gtxt), rows);
      check(scheme + ' ' + h + ' · café en una fila compacta: foto pequeña, nombre y tostador', rows.bh <= 64 && rows.imgW > 0 && rows.imgW <= 36 && /Etiopía Limu Cheraka/.test(rows.btxt) && /Coffee Culture/.test(rows.btxt), rows);
      check(scheme + ' ' + h + ' · sin notas de cata ni inventario a la vista en la fila', !/Lavanda|Limón|Quedan|CO₂/.test(rows.btxt), rows.btxt);

      /* primer viewport: molienda, café, agua, °C, tiempo y botón Iniciar sin hacer scroll */
      const vp = await page.evaluate(() => {
        const vh = innerHeight, cta = document.querySelector('#cta').getBoundingClientRect(), btn = document.querySelector('.btn-cta').getBoundingClientRect();
        const cells = [...document.querySelectorAll('.ficha .nums .num')].slice(0, 5).map((e) => { const r = e.getBoundingClientRect(); return { k: e.querySelector('.k').textContent.trim(), v: e.querySelector('.v').textContent.trim(), top: Math.round(r.top), bottom: Math.round(r.bottom) }; });
        return { vh, scrollY: window.scrollY, ctaTop: Math.round(cta.top), btnTop: Math.round(btn.top), btnBottom: Math.round(btn.bottom), btnTxt: document.querySelector('.btn-cta').textContent.trim(), cells };
      });
      check(scheme + ' ' + h + ' · 5 cifras clave (molienda, café, agua, °C, tiempo)', vp.cells.length === 5 && vp.cells.map((c) => c.k).join('|').replace(/\s+/g, '').startsWith('Molienda'), vp.cells);
      check(scheme + ' ' + h + ' · las cifras caben encima de la barra de acción, sin hacer scroll', vp.scrollY === 0 && vp.cells.every((c) => c.top >= 0 && c.bottom <= vp.ctaTop + 1), vp);
      check(scheme + ' ' + h + ' · botón "Iniciar" visible y completo', /Iniciar/.test(vp.btnTxt) && vp.btnTop >= 0 && vp.btnBottom <= vp.vh, vp);
      check(scheme + ' ' + h + ' · las cifras tienen valor (molienda en clics, g, °C, mm:ss)', /clics/.test(vp.cells[0].v) && /g/.test(vp.cells[1].v) && /g/.test(vp.cells[2].v) && /°C/.test(vp.cells[3].v) && /\d:\d\d/.test(vp.cells[4].v), vp.cells.map((c) => c.v));
      const au = await page.evaluate(auditPage);
      check(scheme + ' ' + h + ' · Preparar: táctiles ≥ 44, sin cortes ni scroll horizontal', !au.hscroll && !au.small.length && !au.clipped.length, au);
      await shot(page, scheme + '-3-preparar-' + h);
      if (h === 667) {
        /* otros molinos: la fila sigue siendo una línea y las cifras siguen visibles (dial, 1Zpresso con vuelta.número.clic) */
        for (const id of ['s5', 'kultra', 'mignon-specialita']) {
          await page.evaluate((gid) => { window.Cafe.store.get().settings.grinder = gid; window.Cafe.store.saveNow(); }, id);
          await go(page, 'equipo'); await go(page, 'preparar');
          const m = await page.evaluate(() => ({ gh: document.querySelector('[data-act="pick-grinder"]').getBoundingClientRect().height, ctaTop: document.querySelector('#cta').getBoundingClientRect().top, last: Math.max(...[...document.querySelectorAll('.ficha .nums .num')].slice(0, 5).map((e) => e.getBoundingClientRect().bottom)), btn: document.querySelector('.btn-cta').getBoundingClientRect().bottom, vh: innerHeight }));
          check(scheme + ' · ' + id + ': molino en una línea y cifras visibles a 375×667', m.gh <= 56 && m.last <= m.ctaTop + 1 && m.btn <= m.vh, m);
        }
        await page.evaluate(() => { window.Cafe.store.get().settings.grinder = 'c3s'; window.Cafe.store.saveNow(); });
        await go(page, 'equipo'); await go(page, 'preparar');
      }

      if (h === 812) {
        /* tocar el molino expande la lista y cambiarlo actualiza la línea */
        await page.click('[data-act="pick-grinder"]'); await wait(450);
        const n = await page.evaluate(() => document.querySelectorAll('.sheet .opt[data-id]').length);
        check(scheme + ' · tocar el molino abre la lista completa (22)', n === 22, n);
        await shot(page, scheme + '-4-molinos');
        await page.click('.sheet .opt[data-id="s5"]'); await wait(450);
        check(scheme + ' · elegir otro molino actualiza la línea ("Timemore S5 Pro")', await page.evaluate(() => /Timemore S5 Pro/.test(document.querySelector('[data-act="pick-grinder"]').textContent)));
        await page.click('[data-act="pick-bean"]'); await wait(450);
        const lst = await page.evaluate(() => document.querySelector('.sheet').textContent);
        check(scheme + ' · tocar el café abre la lista con tostador, notas e inventario', /Lavanda/.test(lst) && /Quedan 180 g/.test(lst), lst.slice(0, 120));
        await shot(page, scheme + '-5-cafes');
        await page.evaluate(() => window.Cafe.sheet.closeAll()); await wait(350);
      }
      await page.close();
    }

    /* ====== 4. Cada paso muestra su patrón de vertido ====== */
    page = await openPage(browser, { scheme, h: 812 }); pages.push(page);
    const pasos = await page.evaluate(() => [...document.querySelectorAll('.ficha .pasos li')].map((li) => ({ txt: li.querySelector('.p-txt').textContent, pat: (li.querySelector('.p-pat') || {}).textContent || '', icon: !!li.querySelector('.p-pat svg.pat-i') })));
    const NOMBRES = ['Espiral lenta', 'Espiral', 'Chorro al centro', 'Pulso fino', 'Giro del V60', 'Remover'];
    const conPat = pasos.filter((p) => p.pat);
    check(scheme + ' · Ultimate V60: bloom, giro, dos vertidos, giro (5 pasos con patrón) con su ícono', conPat.length === 5 && conPat.every((p) => p.icon && NOMBRES.includes(p.pat)) && conPat.map((p) => p.pat).join() === 'Espiral lenta,Giro del V60,Espiral,Espiral,Giro del V60', conPat.map((p) => p.pat));
    check(scheme + ' · el paso final ("termina de drenar") no lleva patrón', pasos[pasos.length - 1].pat === '', pasos[pasos.length - 1]);
    await page.evaluate(() => { const st = window.Cafe.store.get(); st.session.receta = 'v60-46-clasico'; window.Cafe.store.saveNow(); });
    await go(page, 'equipo'); await go(page, 'preparar');
    const k46 = await page.evaluate(() => [...document.querySelectorAll('.ficha .p-pat')].map((x) => x.textContent));
    check(scheme + ' · Kasuya 4:6: cinco chorros al centro, sin giros', k46.length === 5 && k46.every((x) => x === 'Chorro al centro'), k46);
    await page.evaluate(() => { const st = window.Cafe.store.get(); st.session.receta = 'v60-hoffmann-1taza'; window.Cafe.store.saveNow(); });
    await go(page, 'equipo'); await go(page, 'preparar');
    const h1 = await page.evaluate(() => [...document.querySelectorAll('.ficha .p-pat')].map((x) => x.textContent));
    check(scheme + ' · Hoffmann una taza: cuatro pulsos finos', h1.filter((x) => x === 'Pulso fino').length === 4, h1);
    await page.evaluate(() => { const st = window.Cafe.store.get(); st.session.metodo = 'espresso'; st.session.receta = 'espresso-clasico'; window.Cafe.store.saveNow(); });
    await go(page, 'equipo'); await go(page, 'preparar');
    check(scheme + ' · espresso: sin patrones de goteador', (await page.evaluate(() => document.querySelectorAll('.ficha .p-pat').length)) === 0);
    await page.evaluate(() => { const st = window.Cafe.store.get(); st.session.metodo = 'v60'; st.session.receta = 'v60-hoffmann-ultimate'; window.Cafe.store.saveNow(); });
    await go(page, 'equipo'); await go(page, 'preparar');
    /* el detalle de receta también los muestra */
    await go(page, 'recetas');
    await page.evaluate(() => [...document.querySelectorAll('[data-act="open"]')].find((x) => x.dataset.id === 'v60-hedrick-121').click()); await wait(500);
    const det = await page.evaluate(() => [...document.querySelectorAll('.sheet .p-pat')].map((x) => x.textContent));
    check(scheme + ' · detalle de receta (Hedrick 1-2-1): bloom, espirales y cierre al centro', det.filter((x) => x === 'Espiral lenta').length === 1 && det.filter((x) => x === 'Chorro al centro').length === 1, det);
    await page.evaluate(() => window.Cafe.sheet.closeAll()); await wait(350);

    /* Duplicar una receta oficial y guardarla conserva el patrón de cada paso */
    await go(page, 'recetas');
    await page.evaluate(() => [...document.querySelectorAll('[data-act="open"]')].find((x) => x.dataset.id === 'v60-hoffmann-1taza').click()); await wait(500);
    await page.click('.sheet [data-d="copy"]'); await wait(700);
    await page.evaluate(() => document.querySelector('.sheet [data-save]').click()); await wait(600);
    const dup = await page.evaluate(() => { const r = window.Cafe.store.get().recipes[0]; return r ? { id: r.id, custom: r.custom, builtIn: r.builtIn, pats: r.steps.filter((x) => x.kind === 'pour').map((x) => x.pat).join(), swirls: r.steps.filter((x) => x.kind === 'swirl').map((x) => x.pat || '-').join() } : null; });
    check(scheme + ' · duplicar una receta oficial conserva el patrón de cada vertido', dup && dup.custom === true && dup.builtIn === undefined && dup.pats === 'bloom,pulso,pulso,pulso,pulso', dup);
    await page.evaluate((id) => { const st = window.Cafe.store.get(); st.session.metodo = 'v60'; st.session.receta = id; window.Cafe.store.saveNow(); }, dup && dup.id);
    await go(page, 'equipo'); await go(page, 'preparar');
    check(scheme + ' · la copia muestra sus cuatro pulsos finos en Preparar', (await page.evaluate(() => [...document.querySelectorAll('.ficha .p-pat')].filter((x) => x.textContent === 'Pulso fino').length)) === 4);

    /* ====== 5. Temperatura según el café (banda visible en la ficha) ====== */
    await go(page, 'preparar');
    const TEMP = async (bean) => {
      await page.evaluate((b) => { const st = window.Cafe.store.get(); st.beans.unshift(Object.assign({ id: 'xt' + Math.floor(Math.random() * 1e6) }, b)); st.session.bean = st.beans[0].id; window.Cafe.store.saveNow(); }, bean);
      await go(page, 'equipo'); await go(page, 'preparar');
      return page.evaluate(() => { const c = [...document.querySelectorAll('.ficha .nums .num')].find((n) => n.querySelector('.k').textContent.trim() === 'Temp.'); return { v: parseInt(c.querySelector('.v').textContent, 10), band: (c.querySelector('.r') || {}).textContent }; });
    };
    let tp = await TEMP({ nombre: 'Etiopía Guji', detalle: 'Oromía, Etiopía', notas: 'Jazmín · Limón', tueste: 'claro' });
    check(scheme + ' · etíope lavado claro: 94–96 °C', tp.v >= 94 && tp.v <= 96 && tp.band === '94–96', tp);
    tp = await TEMP({ nombre: 'Brasil Cerrado', notas: 'Chocolate · Caramelo', tueste: 'medio' });
    check(scheme + ' · chocolate / caramelo: 92–93 °C', tp.v >= 92 && tp.v <= 93 && tp.band === '92–93', tp);
    tp = await TEMP({ nombre: 'Colombia Natural', notas: 'Frutos rojos', tueste: 'medio', proceso: 'natural' });
    check(scheme + ' · natural: 88–91 °C', tp.v >= 88 && tp.v <= 91 && tp.band === '88–91', tp);
    tp = await TEMP({ nombre: 'Wine Yeast', tueste: 'claro', proceso: 'anaerobico', fermentado: true });
    check(scheme + ' · fermentado: 88–91 °C', tp.v >= 88 && tp.v <= 91 && tp.band === '88–91', tp);
    await page.close();

    /* ====== 6. Cronómetro: patrón animado y sincronizado con el reloj ====== */
    page = await openPage(browser, { scheme, h: 740 }); pages.push(page);
    await page.click('[data-act="start"]'); await wait(450);
    let z = await viz(page);
    check(scheme + ' · antes de empezar: vista previa tenue del primer patrón (espiral lenta)', z && z.cls.includes('is-preview') && z.drawn === 'bloom' && /Espiral lenta/.test(z.label), z);
    await shot(page, scheme + '-6-timer-listo');
    await page.click('[data-b="go"]'); await wait(300);
    await setE(page, 7.5);
    z = await viz(page);
    check(scheme + ' · bloom a mitad del paso (7,5 s de 15): trazo al ~50 %, cabezal visible, sin flecha', z && Math.abs(parseFloat(z.off) - 0.5) < 0.08 && z.headOp === '' && z.arrOp === '0' && z.drawn === 'bloom' && /Espiral lenta/.test(z.label), z);
    await shot(page, scheme + '-7-timer-bloom');
    const o1 = parseFloat(z.off); await wait(500); z = await viz(page);
    check(scheme + ' · con el paso en curso el trazo avanza con el reloj', parseFloat(z.off) < o1, { antes: o1, despues: z.off });
    await setE(page, 17.5); z = await viz(page);
    check(scheme + ' · giro del V60 (17,5 s): flecha circular a mitad de vuelta (~180°)', z.drawn === 'giro' && Math.abs(rotDeg(z.g) - 180) < 25 && z.headOp === '0' && z.arrOp === '' && /Giro del V60/.test(z.label), z);
    await shot(page, scheme + '-8-timer-giro');
    await setE(page, 60); z = await viz(page);
    check(scheme + ' · primer vertido en espiral (60 s, mitad de 45→75)', z.drawn === 'espiral' && Math.abs(parseFloat(z.off) - 0.5) < 0.08 && /Espiral ·/.test(z.label) && /sin tocar las paredes/.test(z.label), z);
    await setE(page, 90); z = await viz(page);
    check(scheme + ' · último tramo del segundo vertido (90 s): casi todo el trazo, cabezal al final', z.drawn === 'espiral' && parseFloat(z.off) < 0.55 && z.headOp === '', z);
    await setE(page, 60);
    await page.click('[data-b="pause"]'); await wait(300);
    const p1 = await viz(page); await wait(600); const p2 = await viz(page);
    check(scheme + ' · en pausa el dibujo se congela junto con el reloj', p1.off === p2.off && p1.headT === p2.headT && p1.time === p2.time && (await page.evaluate(() => document.querySelector('.dial').classList.contains('paused'))), { p1, p2 });
    const aut = await page.evaluate(auditPage);
    check(scheme + ' · cronómetro: táctiles ≥ 44, sin cortes ni scroll horizontal', !aut.hscroll && !aut.small.length && !aut.clipped.length, aut);
    await shot(page, scheme + '-9-timer-pausa');
    await page.click('[data-b="pause"]'); await wait(200);
    /* sincronía al volver de segundo plano: el dibujo salta al punto exacto */
    await setE(page, 7.5);
    await page.evaluate(() => { window.Cafe.store.get().active.inicioTs = Date.now() - 12500; document.dispatchEvent(new Event('visibilitychange')); });
    z = await page.evaluate(() => ({ off: document.querySelector('#viz .pv-path').style.strokeDashoffset, time: document.querySelector('#bt').textContent }));
    check(scheme + ' · al volver de segundo plano (12,5 s) se dibuja de inmediato el punto exacto (~83 %)', Math.abs(parseFloat(z.off) - (1 - 12.5 / 15)) < 0.06 && z.time === '0:13', z);
    /* vertido terminado: Hoffmann una taza deja huecos entre pulsos (el pulso de 45 s termina a los 60 s y el siguiente empieza a los 70 s) */
    await page.evaluate(() => { window.Cafe.store.get().active = null; document.querySelector('#brew-root').innerHTML = ''; document.body.style.overflow = ''; const st = window.Cafe.store.get(); st.session.receta = 'v60-hoffmann-1taza'; window.Cafe.store.saveNow(); });
    await go(page, 'equipo'); await go(page, 'preparar');
    await page.click('[data-act="start"]'); await wait(450);
    await page.click('[data-b="go"]'); await wait(300);
    await setE(page, 52.5); z = await viz(page);
    check(scheme + ' · pulso fino (52,5 s, mitad de 45→60): trazo a ~50 % con cabezal', z.drawn === 'pulso' && Math.abs(parseFloat(z.off) - 0.5) < 0.08 && z.headOp === '' && /Pulso fino/.test(z.label), z);
    await shot(page, scheme + '-8b-timer-pulso');
    await setE(page, 65); z = await viz(page);
    check(scheme + ' · pasado el pulso (65 s, antes del siguiente): trazo completo, atenuado y sin cabezal', z.drawn === 'pulso' && z.off === '0' && z.cls.includes('is-done') && z.headOp === '0', z);
    check(scheme + ' · sin errores de consola ni pedidos externos (sin Google Fonts)', page.errors.length === 0 && page.external.length === 0, { errors: page.errors, external: page.external });
    await page.close();
  }

  /* ====== 7. "Reducir movimiento": imagen fija del patrón ====== */
  for (const scheme of ['light', 'dark']) {
    const page = await openPage(browser, { scheme, reduce: true, h: 740 }); pages.push(page);
    check(scheme + ' · el sistema pide reducir movimiento', await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches));
    await page.click('[data-act="start"]'); await wait(450);
    await page.click('[data-b="go"]'); await wait(300);
    await setE(page, 7.5); await wait(300);
    let z = await viz(page);
    check(scheme + ' · reducir movimiento: patrón completo y quieto con flecha de dirección, sin cabezal', z.cls.includes('is-static') && z.off === '0' && z.arrOp === '' && z.headOp === '0' && z.drawn === 'bloom' && /Espiral lenta/.test(z.label), z);
    await shot(page, scheme + '-10-timer-reducido-bloom');
    const a1 = await viz(page); await wait(700); const a2 = await viz(page);
    check(scheme + ' · reducir movimiento: no cambia con el paso del tiempo dentro del mismo paso', a1.off === a2.off && a1.headT === a2.headT && a1.g === a2.g, { a1, a2 });
    await setE(page, 60); await wait(350); z = await viz(page);
    check(scheme + ' · reducir movimiento: al cambiar de paso muestra el patrón de ese paso (espiral), también fijo', z.drawn === 'espiral' && z.off === '0' && z.arrOp === '' && /Espiral ·/.test(z.label), z);
    await setE(page, 17.5); await wait(350); z = await viz(page);
    check(scheme + ' · reducir movimiento: el giro es una flecha circular quieta (0°)', z.drawn === 'giro' && rotDeg(z.g) === 0 && z.arrOp === '', z);
    await shot(page, scheme + '-11-timer-reducido-giro');
    const anim = await page.evaluate(() => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.viz, .dial')).length);
    check(scheme + ' · reducir movimiento: ninguna animación CSS corriendo en el dibujo ni el dial', anim === 0, anim);
    const au = await page.evaluate(auditPage);
    check(scheme + ' · reducir movimiento: sin cortes ni scroll horizontal', !au.hscroll && !au.small.length && !au.clipped.length, au);
    await page.close();
  }

  await browser.close();
  console.log('\nUI Preparar: ' + passes + ' ok, ' + fails + ' fallidas');
  process.exitCode = fails ? 1 : 0;
})();
