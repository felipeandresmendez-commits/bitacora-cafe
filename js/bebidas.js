/* Bebidas: chai latte y bebidas con jarabe de vainilla. No usan molino ni cronómetro: son recetas de apoyo
   (ingredientes que se escalan por vasos y pasos). Viven en la vista Recetas.
   Todo el contenido es propio del catálogo (no entra texto del usuario), pero igual todo pasa por C.esc(). */
(function () {
  const C = window.Cafe;
  const { esc } = C;

  const GEN = (txt) => ({ txt, url: '' });

  /* ing: { n: nombre, q: cantidad POR VASO, u: unidad ('ml' | 'g' | 'pza' | 'rama'), nota?: texto corto }
     porc: { def, min, max } en vasos. rinde(n): texto opcional con lo que sale al escalar. */
  C.BEBIDAS = [
    {
      id: 'chai-clasico', grupo: 'Chai latte', nombre: 'Chai latte clásico', tipo: 'Caliente', min: 15, popular: true,
      desc: 'Té negro hervido con especias y leche: cardamomo, canela, jengibre, clavo y pimienta. Se prepara en un cazo, sin máquina.',
      porc: { def: 2, min: 1, max: 8 },
      ing: [
        { n: 'Agua', q: 120, u: 'ml' }, { n: 'Té negro (Assam o Ceilán)', q: 2, u: 'g', nota: '1 cucharadita rasa' },
        { n: 'Canela en rama', q: 0.5, u: 'rama' }, { n: 'Cardamomo (vainas)', q: 2, u: 'pza', nota: 'machacadas' },
        { n: 'Clavos de olor', q: 2, u: 'pza' }, { n: 'Jengibre fresco', q: 5, u: 'g', nota: '2 rodajas finas' },
        { n: 'Pimienta negra (granos)', q: 2, u: 'pza' }, { n: 'Leche entera', q: 180, u: 'ml' },
        { n: 'Azúcar o miel', q: 10, u: 'g', nota: 'al gusto' }
      ],
      pasos: [
        'Machaca suave el cardamomo, la canela y el jengibre para liberar su aroma.',
        'Hierve el agua con las especias, tapado y a fuego bajo, 5 minutos.',
        'Agrega el té negro y deja infusionar 3 minutos más.',
        'Suma la leche y calienta a fuego medio hasta que humee y esté por hervir (2 a 3 minutos). No dejes que rebalse.',
        'Cuela, endulza y sirve caliente.'
      ],
      tips: ['Un té fuerte tipo Assam o CTC aguanta bien la leche; con hojas enteras alarga la infusión un minuto.', 'Más jengibre y pimienta = más picante; más cardamomo y canela = más dulce y aromático.', 'Con leche de avena queda más cremoso que con otras vegetales; calienta sin hervir fuerte.'],
      fuente: GEN('Técnica genérica de masala chai')
    },
    {
      id: 'chai-concentrado', grupo: 'Chai latte', nombre: 'Concentrado de chai (para varios vasos)', tipo: 'Base · se guarda', min: 25, popular: true,
      desc: 'Prepara el chai concentrado una vez y arma cada vaso en un minuto: 1 parte de concentrado por 2 de leche.',
      porc: { def: 6, min: 2, max: 20 },
      ing: [
        { n: 'Agua', q: 85, u: 'ml' }, { n: 'Té negro fuerte', q: 3, u: 'g' }, { n: 'Canela en rama', q: 0.5, u: 'rama' },
        { n: 'Cardamomo (vainas)', q: 2, u: 'pza', nota: 'machacadas' }, { n: 'Clavos de olor', q: 2, u: 'pza' },
        { n: 'Jengibre fresco', q: 6, u: 'g', nota: 'en rodajas' }, { n: 'Pimienta negra (granos)', q: 2, u: 'pza' },
        { n: 'Azúcar mascabo', q: 12, u: 'g' }
      ],
      rinde: (n) => 'Rinde unos ' + Math.round(n * 70 / 10) * 10 + ' ml de concentrado: alcanza para ' + n + ' vasos de 70 ml de concentrado + 150 ml de leche.',
      pasos: [
        'Pon el agua, las especias y el azúcar en un cazo. Hierve a fuego bajo, tapado, 10 minutos.',
        'Apaga el fuego, agrega el té y deja reposar 5 minutos.',
        'Cuela y deja enfriar.',
        'Guarda en un frasco limpio en el refrigerador hasta 7 días.',
        'Para servir caliente: 70 ml de concentrado y 150 ml de leche calentada y espumada.'
      ],
      tips: ['Agita el frasco antes de servir: las especias se asientan.', 'Congélalo en cubeteras para tener porciones listas para chai helado.'],
      fuente: GEN('Técnica genérica de concentrado de chai')
    },
    {
      id: 'chai-helado', grupo: 'Chai latte', nombre: 'Chai latte helado', tipo: 'Frío', min: 3, popular: true,
      desc: 'Concentrado de chai sobre leche fría y mucho hielo. Rápido si ya tienes el concentrado.',
      porc: { def: 1, min: 1, max: 6 },
      ing: [
        { n: 'Concentrado de chai', q: 80, u: 'ml', nota: 'receta de arriba' }, { n: 'Leche fría', q: 140, u: 'ml' },
        { n: 'Hielo', q: 150, u: 'g' }, { n: 'Canela molida', q: 0.2, u: 'g', nota: 'una pizca, opcional' }
      ],
      pasos: [
        'Llena el vaso con el hielo.',
        'Vierte la leche fría.',
        'Agrega el concentrado de chai por encima, despacio, para que quede en capas.',
        'Espolvorea canela y mezcla antes de tomar.'
      ],
      tips: ['Sin concentrado: prepara el chai clásico, déjalo enfriar en el refrigerador y úsalo en lugar de la mezcla de concentrado y leche.'],
      fuente: GEN('Técnica genérica de chai helado')
    },
    {
      id: 'chai-sucio', grupo: 'Chai latte', nombre: 'Dirty chai (chai con espresso)', tipo: 'Caliente', min: 18, popular: true,
      desc: 'Un chai latte con un shot de espresso: el dulzor especiado del chai con el amargor tostado del café.',
      porc: { def: 1, min: 1, max: 4 },
      ing: [
        { n: 'Espresso (doble)', q: 36, u: 'g', nota: '18 g de café molido → 36 g en taza' }, { n: 'Agua', q: 100, u: 'ml' },
        { n: 'Té negro (Assam o Ceilán)', q: 2, u: 'g' }, { n: 'Canela en rama', q: 0.5, u: 'rama' },
        { n: 'Cardamomo (vainas)', q: 2, u: 'pza', nota: 'machacadas' }, { n: 'Clavos de olor', q: 2, u: 'pza' },
        { n: 'Jengibre fresco', q: 5, u: 'g' }, { n: 'Leche entera', q: 170, u: 'ml' }, { n: 'Azúcar o miel', q: 10, u: 'g', nota: 'al gusto' }
      ],
      pasos: [
        'Hierve el agua con las especias, tapado, 5 minutos. Agrega el té y deja 3 minutos.',
        'Suma la leche y calienta hasta que humee, sin dejar que hierva fuerte. Cuela y endulza.',
        'Prepara el espresso directo en la taza (en la pestaña Preparar, método Espresso).',
        'Vierte el chai caliente sobre el espresso y mezcla suave.'
      ],
      tips: ['Si el café domina, usa un shot sencillo (18 g en taza) o un tueste medio-oscuro más dulce.', 'Sin máquina: una AeroPress "faux espresso" o la moka sirven de base.'],
      fuente: GEN('Técnica genérica de dirty chai'),
      cafe: { metodo: 'espresso', receta: 'espresso-clasico', texto: 'Preparar el espresso' }
    },
    {
      id: 'chai-vainilla', grupo: 'Chai latte', nombre: 'Chai latte de vainilla', tipo: 'Caliente', min: 15, popular: false,
      desc: 'El chai clásico endulzado con jarabe de vainilla en lugar de azúcar: más redondo y aromático.',
      porc: { def: 1, min: 1, max: 6 },
      ing: [
        { n: 'Agua', q: 120, u: 'ml' }, { n: 'Té negro (Assam o Ceilán)', q: 2, u: 'g' }, { n: 'Canela en rama', q: 0.5, u: 'rama' },
        { n: 'Cardamomo (vainas)', q: 2, u: 'pza', nota: 'machacadas' }, { n: 'Clavos de olor', q: 2, u: 'pza' },
        { n: 'Jengibre fresco', q: 5, u: 'g' }, { n: 'Leche entera', q: 180, u: 'ml' }, { n: 'Jarabe de vainilla', q: 15, u: 'ml', nota: '1 cucharada; 10 ml si el tuyo es muy dulce' }
      ],
      pasos: [
        'Hierve el agua con las especias, tapado, 5 minutos. Agrega el té y deja 3 minutos.',
        'Suma la leche y calienta hasta que humee, sin hervir fuerte.',
        'Cuela sobre la taza donde ya pusiste el jarabe de vainilla.',
        'Mezcla y prueba: agrega medio paso más de jarabe si quieres más dulzor.'
      ],
      tips: ['El jarabe se agrega al final y en la taza: así no pierde aroma por el calor.'],
      fuente: GEN('Técnica genérica de chai con jarabe de vainilla')
    },
    {
      id: 'vainilla-latte', grupo: 'Con jarabe de vainilla', nombre: 'Latte de vainilla', tipo: 'Caliente', min: 6, popular: true,
      desc: 'Espresso, jarabe de vainilla y leche caliente espumada: el clásico de cafetería.',
      porc: { def: 1, min: 1, max: 4 },
      ing: [
        { n: 'Espresso (doble)', q: 36, u: 'g', nota: '18 g de café → 36 g en taza' }, { n: 'Jarabe de vainilla', q: 15, u: 'ml', nota: '10 a 20 ml según el dulzor' },
        { n: 'Leche entera', q: 200, u: 'ml' }
      ],
      pasos: [
        'Pon el jarabe en la taza.',
        'Prepara el espresso encima y mezcla hasta disolver el jarabe.',
        'Calienta la leche a 60–65 °C y espúmala.',
        'Vierte la leche sobre el espresso, reteniendo la espuma con una cuchara y luego dejándola caer encima.'
      ],
      tips: ['Más allá de 65 °C la leche se pone dulzona y pierde textura.', 'Empieza con 10 ml y sube de a poco: los jarabes franceses son muy dulces.'],
      fuente: GEN('Técnica genérica de latte saborizado'),
      cafe: { metodo: 'espresso', receta: 'espresso-clasico', texto: 'Preparar el espresso' }
    },
    {
      id: 'vainilla-latte-helado', grupo: 'Con jarabe de vainilla', nombre: 'Latte helado de vainilla', tipo: 'Frío', min: 5, popular: true,
      desc: 'Lo mismo en frío: se enfría primero el espresso con el jarabe y así el hielo no lo aguada tanto.',
      porc: { def: 1, min: 1, max: 4 },
      ing: [
        { n: 'Espresso (doble)', q: 36, u: 'g' }, { n: 'Jarabe de vainilla', q: 15, u: 'ml' },
        { n: 'Leche fría', q: 150, u: 'ml' }, { n: 'Hielo', q: 120, u: 'g' }
      ],
      pasos: [
        'Prepara el espresso directo sobre el jarabe y mezcla.',
        'Llena un vaso con el hielo y vierte la leche fría.',
        'Agrega el espresso con jarabe por encima y mezcla antes de tomar.'
      ],
      tips: ['Con un cold brew concentrado en lugar de espresso queda más suave: usa 100 ml.'],
      fuente: GEN('Técnica genérica de latte helado saborizado'),
      cafe: { metodo: 'espresso', receta: 'espresso-clasico', texto: 'Preparar el espresso' }
    },
    {
      id: 'vainilla-cold-cream', grupo: 'Con jarabe de vainilla', nombre: 'Cold brew con crema dulce de vainilla', tipo: 'Frío', min: 3, popular: true,
      desc: 'Cold brew con hielo y una crema de vainilla sin montar: 3 partes de crema, 2 de leche y 1 de jarabe.',
      porc: { def: 1, min: 1, max: 6 },
      ing: [
        { n: 'Cold brew (listo para tomar)', q: 180, u: 'ml' }, { n: 'Hielo', q: 100, u: 'g' },
        { n: 'Crema para batir', q: 30, u: 'ml' }, { n: 'Leche', q: 20, u: 'ml' }, { n: 'Jarabe de vainilla', q: 10, u: 'ml' }
      ],
      pasos: [
        'Mezcla la crema, la leche y el jarabe en un frasco o con un batidor de mano, sin llegar a montar.',
        'Llena el vaso con hielo y vierte el cold brew.',
        'Cubre con la crema de vainilla, que flota formando una capa.'
      ],
      tips: ['La crema dura 3 a 4 días en el refrigerador; agita antes de usar.', 'El cold brew de la biblioteca (Cold brew clásico) rinde justo para esto.'],
      fuente: GEN('Técnica genérica de sweet cream cold brew'),
      cafe: { metodo: 'coldbrew', receta: 'cold-listo', texto: 'Preparar el cold brew' }
    }
  ];

  C.bebida = (id) => C.BEBIDAS.find((b) => b.id === id);

  /* Cantidad escalada y legible: gramos/ml redondeados con sentido; piezas en medios */
  const FR = { 0.5: '½', 0.25: '¼', 0.75: '¾' };
  function fmtQ(q, u) {
    if (u === 'pza' || u === 'rama') {
      const r = Math.round(q * 2) / 2;
      const ent = Math.floor(r), fr = r - ent;
      const t = (ent ? String(ent) : '') + (fr ? FR[fr] : '');
      return (t || '½') + ' ' + (u === 'rama' ? (r > 1 ? 'ramas' : 'rama') : (r > 1 ? 'piezas' : 'pieza'));
    }
    const r = q >= 100 ? Math.round(q / 5) * 5 : q >= 20 ? Math.round(q) : Math.round(q * 10) / 10;
    return C.num(r, r % 1 ? 1 : 0) + ' ' + u;
  }
  C.bebidaCard = (b) =>
    '<button class="opt" data-act="bebida" data-id="' + esc(b.id) + '"><div class="opt-top"><span class="opt-name">' + esc(b.nombre) + '</span><span class="badge">' + esc(b.grupo === 'Chai latte' ? 'Chai' : 'Vainilla') + '</span></div>' +
      '<div class="rmeta"><span>' + esc(b.tipo) + '</span><span>' + esc(b.min) + ' min</span></div></button>';

  /* Hoja de detalle con escalado por vasos */
  C.bebidaDetalle = (id) => {
    const b = C.bebida(id);
    if (!b) return;
    let n = b.porc.def;
    const body = () => {
      const ings = b.ing.map((i) => '<li><span class="ing-q mono">' + esc(fmtQ(i.q * n, i.u)) + '</span><span class="ing-n">' + esc(i.n) + (i.nota ? '<small>' + esc(i.nota) + '</small>' : '') + '</span></li>').join('');
      return '<div class="stack">' +
        '<div class="cata"><p>' + esc(b.desc) + '</p></div>' +
        '<div class="dose-row"><div class="stepper" role="group" aria-label="Vasos">' +
        '<button type="button" data-n="-1" aria-label="Menos vasos"' + (n <= b.porc.min ? ' disabled' : '') + '>' + C.icon('minus') + '</button>' +
        '<span class="vasos-n mono" aria-live="polite">' + n + '</span>' +
        '<button type="button" data-n="1" aria-label="Más vasos"' + (n >= b.porc.max ? ' disabled' : '') + '>' + C.icon('plus') + '</button></div>' +
        '<span class="hint">' + (n === 1 ? 'vaso' : 'vasos') + '</span></div>' +
        '<section><h3 class="sec-title">Ingredientes</h3><ul class="ing-list">' + ings + '</ul>' +
        (b.rinde ? '<p class="hint" style="margin:8px 4px 0">' + esc(b.rinde(n)) + '</p>' : '') + '</section>' +
        '<section><h3 class="sec-title">Paso a paso</h3><ol class="pasos-txt">' + b.pasos.map((p) => '<li>' + esc(p) + '</li>').join('') + '</ol></section>' +
        (b.tips.length ? '<section><h3 class="sec-title">Consejos</h3><ul class="lista">' + b.tips.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></section>' : '') +
        '<p class="fuente">Fuente: ' + esc(b.fuente.txt) + '</p></div>';
    };
    C.sheet.open({
      title: b.nombre, full: true, body: body(),
      foot: b.cafe ? '<button class="btn ghost" data-sheet-close>Cerrar</button><button class="btn" data-cafe>' + esc(b.cafe.texto) + '</button>' : '<button class="btn" data-sheet-close>Listo</button>',
      onMount(s) {
        s.el.addEventListener('click', (e) => {
          const st = e.target.closest('[data-n]');
          if (st) { n = Math.min(b.porc.max, Math.max(b.porc.min, n + Number(st.dataset.n))); s.setBody(body()); return; }
          if (e.target.closest('[data-cafe]')) {
            const ses = C.store.get().session;
            ses.metodo = b.cafe.metodo; ses.receta = b.cafe.receta; ses.dosis = null;
            C.store.save(); s.close(); C.go('preparar');
          }
        });
      }
    });
  };
})();
