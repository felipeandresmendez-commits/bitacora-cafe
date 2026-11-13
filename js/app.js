/* Arranque, navegación entre pestañas y despacho de eventos a cada vista. */
(function () {
  const C = window.Cafe;
  const TABS = [
    { id: 'preparar', nombre: 'Preparar', icon: 'brew' },
    { id: 'recetas', nombre: 'Recetas', icon: 'book' },
    { id: 'bitacora', nombre: 'Bitácora', icon: 'log' },
    { id: 'equipo', nombre: 'Equipo', icon: 'gear' }
  ];
  let current = null;

  C.currentView = () => current;

  function renderTabs() {
    C.$('#tabs').innerHTML = TABS.map((t) =>
      '<button class="tab" data-tab="' + t.id + '" ' + (t.id === current ? 'aria-current="page"' : '') + '>' + C.icon(t.icon) + '<span>' + t.nombre + '</span></button>'
    ).join('');
  }

  function show(id, opts) {
    if (!C.views[id]) id = 'preparar';
    const prev = current && C.views[current];
    if (prev && prev.unmount) prev.unmount();
    C.sheet.closeAll();
    current = id;
    renderTabs();
    C.views[id].render();
    if (!(opts && opts.keepScroll)) window.scrollTo(0, 0);
    const nombre = TABS.find((t) => t.id === id).nombre;
    document.title = nombre + ' · Bitácora de Café';
    C.$('#nav-title').textContent = nombre;
    onScroll();
  }

  C.go = (id) => {
    if (location.hash.replace('#', '') === id) show(id);
    else location.hash = id;
  };

  /* Repinta el aviso de "preparación en curso" si estamos en Preparar */
  C.refreshActive = () => {
    if (current === 'preparar') C.views.preparar.render();
  };

  function dispatch(type) {
    return (e) => {
      const v = C.views[current];
      if (v && v[type]) v[type](e);
    };
  }

  /* Barra de navegación estilo iOS: el título pequeño aparece al pasar el título grande */
  function onScroll() {
    document.body.classList.toggle('scrolled', window.scrollY > 44);
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  function init() {
    C.store.load();
    C.applyTheme(C.store.get().settings.theme);
    C.store.openFavorite();
    C.restoreActive();

    const view = C.$('#view');
    ['click', 'change', 'input', 'keydown'].forEach((t) => view.addEventListener(t, dispatch(t)));
    C.$('#cta').addEventListener('click', dispatch('click'));
    C.$('#tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]');
      if (b) C.go(b.dataset.tab);
    });
    window.addEventListener('hashchange', () => show(location.hash.replace('#', '') || 'preparar'));
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const fn = () => { C.applyTheme(C.store.get().settings.theme); if (current) C.views[current].render(); };
      if (mq.addEventListener) mq.addEventListener('change', fn);
    }

    show(location.hash.replace('#', '') || 'preparar');

    /* Si había una preparación en curso (cold brew, por ejemplo), el aviso aparece en Preparar */
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
