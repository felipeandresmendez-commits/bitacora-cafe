/* UI de lo nuevo a 375 px: tope de dosis, molienda según dosis, regla de "Mi ajuste", bebidas, guardado automático
   al terminar y lector de etiquetas. Requiere el servidor en :5180 y puppeteer-core (ver CLAUDE.md). */
const puppeteer = require('puppeteer-core');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = process.env.BASE || 'http://localhost:5180/';
let pass = 0, fail = 0;
const ok = (l, c) => { if (c) pass++; else { fail++; console.log('  FAIL', l); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
  for (const scheme of ['light', 'dark']) {
    const page = await browser.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
    await page.setViewport({ width: 375, height: 812, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.goto(BASE, { waitUntil: 'networkidle0' });
    await page.evaluate(() => { localStorage.clear(); });
    await page.reload({ waitUntil: 'networkidle0' });
    const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const small = () => page.evaluate(() => [...document.querySelectorAll('.sheet button:not(.swatch):not(.chip):not(.link-btn), .sheet input:not(.sr), .sheet label.btn, .brew button')]
      .filter((e) => e.offsetParent && !e.disabled).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.textContent || e.id).trim().slice(0, 30), w: r.width, h: r.height }; })
      .filter((x) => x.w > 0 && (x.h < 43.5 || x.w < 43.5)));
    console.log('— ' + scheme + ' —');

    /* Dosis: V60 tiene tope de 35 g y la molienda sube con la dosis */
    await page.evaluate(() => { const C = window.Cafe; const s = C.store.get(); s.session.metodo = 'v60'; s.session.receta = 'v60-hoffmann-ultimate'; s.session.dosis = null; C.store.save(); C.go('preparar'); C.views.preparar.render(); });
    const g15 = await page.$eval('.num.big .v', (e) => e.textContent);
    for (let i = 0; i < 40; i++) { const b = await page.$('[data-act="dose-step"][data-v="1"]:not([disabled])'); if (!b) break; await b.click(); }
    const dosis = await page.$eval('#dose-input', (e) => parseFloat(e.value));
    const g35 = await page.$eval('.num.big .v', (e) => e.textContent);
    ok('V60 Hoffmann no pasa de 35 g (' + dosis + ')', dosis === 35);
    ok('el botón + queda deshabilitado en el tope', await page.$eval('[data-act="dose-step"][data-v="1"]', (e) => e.disabled));
    ok('aviso de máximo visible', /35/.test(await page.$eval('.dose-lim', (e) => e.textContent)));
    ok('con 35 g la molienda cambió (' + g15 + ' → ' + g35 + ')', g15 !== g35);
    ok('nota de molienda por dosis en la ficha', await page.evaluate(() => /lecho es más hondo/.test(document.body.textContent)));
    ok('sin scroll horizontal (Preparar)', await noScroll());

    /* Mi ajuste: regla con scroll horizontal e imán */
    await page.evaluate(() => { window.Cafe.go('equipo'); });
    await wait(200);
    await page.evaluate(() => { const b = [...document.querySelectorAll('[data-act]')].find((x) => /Mi ajuste/.test(x.textContent)); b.click(); });
    await wait(300);
    const v0 = await page.$eval('#cal-v', (e) => e.value);
    await page.$eval('#cal-ruler', (e) => { e.scrollLeft += 14 * 3; });
    await wait(300);
    const v1 = await page.$eval('#cal-v', (e) => e.value);
    ok('deslizar la regla cambia el valor (' + v0 + ' → ' + v1 + ')', v0 !== v1);
    const pin = await page.$eval('.ruler-pin', (e) => e.getBoundingClientRect().width > 0);
    ok('la regla tiene su marca central', pin);
    await page.click('[data-cal="1"]'); await wait(400);
    ok('el botón + también mueve la regla', await page.$eval('#cal-ruler', (e) => Number(e.getAttribute('aria-valuenow'))) === Number(String(await page.$eval('#cal-v', (e) => e.value)).replace(',', '.')));
    ok('Mi ajuste: áreas táctiles ≥ 44 px', (await small()).length === 0);
    ok('sin scroll horizontal (Mi ajuste)', await noScroll());
    await page.keyboard.press('Escape');
    await page.evaluate(() => { const b = document.querySelector('[data-sheet-close]'); if (b) b.click(); });
    await wait(300);

    /* Editor de café: botón de lectura de etiqueta */
    await page.evaluate(() => { window.Cafe.editBean(null, () => {}); });
    await wait(300);
    ok('editor de café ofrece leer la etiqueta', !!(await page.$('#b-scan-file')));
    const peq = await small(); ok('editor de café: áreas táctiles ≥ 44 px ' + JSON.stringify(peq), peq.length === 0);
    ok('sin scroll horizontal (editor de café)', await noScroll());
    await page.evaluate(() => { document.querySelector('[data-sheet-close]').click(); });
    await wait(300);

    /* Bebidas */
    await page.evaluate(() => { window.Cafe.go('recetas'); });
    await wait(300);
    await page.evaluate(() => { document.querySelector('[data-act="mfiltro"][data-id="bebidas"]').click(); });
    const n = await page.$$eval('[data-act="bebida"]', (e) => e.length);
    ok('hay 8 bebidas (chai y vainilla): ' + n, n === 8);
    ok('sin scroll horizontal (Bebidas)', await noScroll());
    await page.evaluate(() => { document.querySelector('[data-act="bebida"][data-id="chai-clasico"]').click(); });
    await wait(300);
    const q1 = await page.$eval('.ing-list li', (e) => e.textContent);
    await page.click('.sheet [data-n="1"]'); await wait(100);
    const q2 = await page.$eval('.ing-list li', (e) => e.textContent);
    ok('los ingredientes se escalan con los vasos (' + q1 + ' → ' + q2 + ')', q1 !== q2);
    ok('Bebidas: áreas táctiles ≥ 44 px', (await small()).length === 0);
    ok('sin scroll horizontal (detalle de bebida)', await noScroll());
    await page.evaluate(() => { document.querySelector('[data-sheet-close]').click(); });
    await wait(300);
    await page.evaluate(() => { document.querySelector('[data-act="mfiltro"][data-id=""]').click(); });
    await page.type('#rq', 'vainilla');
    ok('buscar "vainilla" encuentra bebidas', (await page.$$eval('[data-act="bebida"]', (e) => e.length)) >= 4);

    /* Terminar: se guarda sola y se puede valorar después */
    await page.evaluate(() => { const C = window.Cafe; C.go('preparar'); });
    await wait(300);
    const antes = await page.evaluate(() => window.Cafe.store.get().brews.length);
    await page.evaluate(() => { const C = window.Cafe; C.brewMode.start(C.currentResult()); });
    await wait(300);
    await page.evaluate(() => { const a = window.Cafe.store.get().active; a.estado = 'corriendo'; a.inicioTs = Date.now() - (a.snap.total + 2) * 1000; a.pausado = 0; });
    await wait(700);
    const st = await page.evaluate(() => ({ n: window.Cafe.store.get().brews.length, act: window.Cafe.store.get().active, rating: window.Cafe.store.get().brews[0] && window.Cafe.store.get().brews[0].rating }));
    ok('al terminar se guarda sola en la bitácora', st.n === antes + 1 && st.rating === 0);
    ok('el proceso termina: ya no hay preparación en curso', st.act === null);
    ok('pantalla final ofrece valorar', !!(await page.$('[data-b="rate"]')));
    ok('Preparación: áreas táctiles ≥ 44 px', (await small()).length === 0);
    await page.click('[data-b="rate"]'); await wait(300);
    await page.click('#lg-stars [data-star="4"]');
    await page.click('[data-save]'); await wait(500);
    ok('la valoración actualiza el mismo registro', await page.evaluate((n) => { const b = window.Cafe.store.get().brews; return b[0].rating === 4 && b.length === n + 1; }, antes));
    ok('sin scroll horizontal (final)', await noScroll());
    ok('sin errores de consola (' + errs.join(' | ') + ')', errs.length === 0);
    await page.close();
  }
  await browser.close();
  console.log('UI nuevo: ' + pass + ' ok, ' + fail + ' fallidas');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
