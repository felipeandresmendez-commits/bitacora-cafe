/* Prueba visual en Chrome headless a 375 px: sin scroll horizontal, sin texto cortado y áreas táctiles >= 44 px.
   Requiere el servidor local (python3 -m http.server 5180) y puppeteer-core fuera del proyecto:
     npm i --prefix /tmp/cafe-test puppeteer-core@23
     NODE_PATH=/tmp/cafe-test/node_modules node tests/ui-375.test.js
   Variables opcionales: CHROME (ruta al ejecutable), BASE (URL de la app). */
const puppeteer = require('puppeteer-core');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = process.env.BASE || 'http://localhost:5180/index.html';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* Auditoría dentro de la página (se ejecuta en el navegador) */
function auditPage(label) {
  const out = { label, hscroll: document.documentElement.scrollWidth > innerWidth, small: [], clipped: [] };
  const tap = '.btn, .btn.sm, .seg button, .chip, .stars button, .step-row .in, .icon-btn, .fav, .link-btn, .swatch, .opt, .row-btn, .tab, .tile';
  document.querySelectorAll(tap).forEach((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const after = getComputedStyle(el, '::after');
    let w = r.width, h = r.height;
    if (after.content !== 'none' && after.position === 'absolute') { w = Math.max(w, parseFloat(after.width) || 0); h = Math.max(h, parseFloat(after.height) || 0); }
    if (w < 43.5 || h < 43.5) out.small.push((el.className || el.tagName) + ' ' + Math.round(w) + 'x' + Math.round(h) + ' "' + el.textContent.trim().slice(0, 20) + '"');
  });
  /* Texto cortado: la caja real del texto (Range) se sale del elemento a lo ancho, o el elemento se sale de la pantalla */
  const textSel = '.brew-time, .brew-now .big, .brew-next, button, .btn, .chip, .tab, .tile, .badge, .opt-name, .opt-sub, .r-v, .r-s, .num .v, .num .r, .ajustes span, h1, h2, .cta-sum span, .rmeta span';
  document.querySelectorAll(textSel).forEach((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    if (getComputedStyle(el).textOverflow === 'ellipsis') return;
    const rg = document.createRange(); rg.selectNodeContents(el);
    const t = rg.getBoundingClientRect();
    if (t.width && (t.right > r.right + 1 || t.left < r.left - 1)) out.clipped.push((el.className || el.tagName) + ' "' + el.textContent.trim().slice(0, 30) + '"');
    if (!el.closest('.tiles, .chips.hscroll, .chart-wrap') && (r.right > innerWidth + 0.5 || r.left < -0.5)) out.clipped.push('FUERA ' + (el.className || el.tagName) + ' "' + el.textContent.trim().slice(0, 30) + '"');
  });
  return out;
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
  const page = await browser.newPage();
  const errors = [];
  page.on('response', (r) => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url().slice(0, 100)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.setViewport({ width: 375, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(BASE + '#preparar', { waitUntil: 'networkidle0' });
  await page.evaluate(() => { localStorage.clear(); });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);

  const results = [];
  const audit = async (label) => results.push(await page.evaluate(auditPage, label));
  const go = async (tab) => { await page.evaluate((t) => { location.hash = t; }, tab); await wait(350); };
  const closeSheets = () => page.evaluate(() => window.Cafe.sheet.closeAll());

  /* Selector de molinos (lista completa) */
  await go('preparar');
  await page.click('[data-act="pick-grinder"]');
  await wait(450);
  await audit('selector de molinos');
  await page.screenshot({ path: '/tmp/cafe-test/selector.png' });
  await page.evaluate(() => document.querySelector('.sheet-body').scrollTo(0, 99999));
  await wait(150);
  await audit('selector (final)');
  await closeSheets(); await wait(300);

  /* Cada molino: ficha de Preparar y guía por método en Equipo */
  const ids = await page.evaluate(() => window.Cafe.GRINDERS.map((g) => g.id));
  const fichaChecks = [];
  for (const id of ids) {
    await page.evaluate((gid) => { const st = window.Cafe.store.get(); st.settings.grinder = gid; window.Cafe.store.saveNow(); }, id);
    await go('equipo'); await go('preparar');
    const prep = await page.evaluate(auditPage, 'preparar · ' + id);
    const rango = await page.evaluate(() => [...document.querySelectorAll('.num.big .r')].map((x) => x.textContent).join(' | '));
    fichaChecks.push(id.padEnd(14) + rango);
    await go('equipo');
    const eq = await page.evaluate(auditPage, 'equipo · ' + id);
    [prep, eq].forEach((r) => { if (r.hscroll || r.small.length || r.clipped.length) results.push(r); });
    if (id === 'kultra') await page.screenshot({ path: '/tmp/cafe-test/equipo-kultra.png', fullPage: true });
    if (id === 's5') { await go('preparar'); await page.evaluate(() => document.querySelector('#ficha-wrap').scrollIntoView()); await page.screenshot({ path: '/tmp/cafe-test/ficha-s5.png' }); }
  }
  results.push({ label: 'preparar + equipo con ' + ids.length + ' molinos', hscroll: false, small: [], clipped: [], resumen: true });

  /* Hario Switch y receta con hielo */
  await page.evaluate(() => { const st = window.Cafe.store.get(); st.settings.grinder = 'c3s'; st.session.metodo = 'switch'; st.session.receta = 'switch-kasuya-devil'; st.session.dosis = null; window.Cafe.store.saveNow(); });
  await go('equipo'); await go('preparar');
  await audit('receta Switch');
  await page.evaluate(() => { const st = window.Cafe.store.get(); st.session.metodo = 'v60'; st.session.receta = 'v60-japones-helado'; window.Cafe.store.saveNow(); });
  await go('equipo'); await go('preparar');
  await audit('V60 japonés helado');
  await page.evaluate(() => document.querySelector('#ficha-wrap').scrollIntoView());
  await page.screenshot({ path: '/tmp/cafe-test/helado.png' });
  const hielo = await page.evaluate(() => document.querySelector('#ficha-wrap').textContent.includes('Hielo en la jarra'));

  /* Resto de pantallas */
  for (const tab of ['recetas', 'bitacora']) { await go(tab); await audit(tab); }
  await go('preparar');
  await page.click('[data-act="start"]'); await wait(400);
  await page.click('[data-b="go"]'); await wait(500);
  await audit('temporizador');

  await page.setViewport({ width: 1280, height: 900 });
  await wait(300);
  const desk = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);

  let fails = 0;
  results.forEach((r) => {
    const bad = r.hscroll || r.small.length || r.clipped.length;
    if (bad) fails++;
    console.log((bad ? 'FAIL ' : 'ok   ') + r.label.padEnd(34) + (r.hscroll ? ' scroll-x' : '') + (r.small.length ? ' <44px: ' + r.small.join('; ') : '') + (r.clipped.length ? ' cortes: ' + r.clipped.join('; ') : ''));
  });
  console.log('\nRango mostrado en la ficha por molino (receta Ultimate V60):');
  fichaChecks.forEach((l) => console.log('  ' + l));
  console.log('hielo visible en la ficha:', hielo, '| desktop 1280 scroll-x:', desk, '| errores consola:', errors.length ? errors : 'ninguno');
  if (!hielo || desk || errors.length) fails++;
  await browser.close();
  process.exitCode = fails ? 1 : 0;
})();
