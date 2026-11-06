/* Datos base: molinos, métodos, niveles de molienda, recetas populares y cafés de ejemplo.
   Todo lo que está aquí es un PUNTO DE PARTIDA: cada molino y cada café se desvían un poco,
   por eso la app permite calibrar el molino y guardar tus propias recetas. */
(function () {
  const C = (window.Cafe = window.Cafe || {});

  /* ---------- Niveles de molienda (tamaño de partícula aproximado en micras) ---------- */
  C.GRIND_LEVELS = [
    { um: 250, f: 'espresso', nombre: 'Espresso', desc: 'Polvo fino, como harina gruesa' },
    { um: 350, f: 'fina', nombre: 'Fino', desc: 'Como sal fina (moka)' },
    { um: 450, f: 'media-fina', nombre: 'Medio-fino', desc: 'Como arena fina' },
    { um: 550, f: 'media', nombre: 'Medio', desc: 'Como sal de mesa o azúcar' },
    { um: 700, f: 'media-gruesa', nombre: 'Medio-grueso', desc: 'Como arena de playa' },
    { um: 850, f: 'gruesa', nombre: 'Grueso', desc: 'Como sal gruesa de mar' },
    { um: 1000, f: 'extra gruesa', nombre: 'Extra grueso', desc: 'Como pimienta recién partida' }
  ];

  /* ---------- Molinos ----------
     puntos: [micras, ajuste]. Se interpola entre ellos. Número mayor = más grueso en todos.
     spread: cuánto se mueve el "rango" alrededor del valor sugerido.
     confianza: qué tan seguros estamos de la tabla (baja = calibra con tu primer café). */
  C.GRINDERS = [
    {
      id: 'c3s', nombre: 'Timemore C3S', marca: 'Timemore', tipo: 'manual', unidad: 'clics', fmt: 'int',
      min: 0, max: 40, paso: 1, spread: 1, minUm: 200, confianza: 'media',
      puntos: [[250, 8], [350, 11], [450, 14], [550, 16], [700, 20], [850, 24], [1000, 28]],
      nota: 'Cuenta desde cero: las muelas apenas en contacto, y abre el dial el número de clics indicado.'
    },
    {
      id: 's5', nombre: 'Timemore S5 Pro', marca: 'Timemore', tipo: 'manual', unidad: 'clics', fmt: 'dialS5',
      min: 0, max: 100, paso: 1, spread: 2, minUm: 200, confianza: 'baja',
      puntos: [[250, 51], [350, 57], [450, 64], [550, 68], [700, 77], [850, 86], [1000, 95]],
      nota: 'Cuenta clics desde cero. El dial numerado equivale a clics ÷ 10 (por ejemplo 68 clics = 6,8).'
    },
    {
      id: 'comandante', nombre: 'Comandante C40', marca: 'Comandante', tipo: 'manual', unidad: 'clics', fmt: 'int',
      min: 0, max: 45, paso: 1, spread: 1, minUm: 200, confianza: 'media',
      puntos: [[250, 10], [350, 15], [450, 20], [550, 24], [700, 29], [850, 33], [1000, 38]],
      nota: 'Aprieta la tuerca hasta que tope y abre el número de clics indicado.'
    },
    {
      id: 'jxpro', nombre: '1Zpresso JX / JX-Pro', marca: '1Zpresso', tipo: 'manual', unidad: 'clics', fmt: 'int',
      min: 0, max: 130, paso: 1, spread: 3, minUm: 150, confianza: 'baja',
      puntos: [[250, 25], [350, 35], [450, 48], [550, 60], [700, 76], [850, 93], [1000, 110]],
      nota: 'Clics totales desde cero (cada clic mueve unas 9 micras). Si tu guía usa "vueltas.número.clic", convierte a clics totales.'
    },
    {
      id: 'k6', nombre: 'Kingrinder K6', marca: 'Kingrinder', tipo: 'manual', unidad: 'clics', fmt: 'int',
      min: 0, max: 150, paso: 1, spread: 3, minUm: 150, confianza: 'baja',
      puntos: [[250, 35], [350, 50], [450, 62], [550, 75], [700, 92], [850, 108], [1000, 125]],
      nota: 'Clics totales desde cero.'
    },
    {
      id: 'hario', nombre: 'Hario Skerton Pro / Mini Mill', marca: 'Hario', tipo: 'manual', unidad: 'clics', fmt: 'int',
      min: 0, max: 20, paso: 1, spread: 1, minUm: 300, confianza: 'baja',
      puntos: [[250, 1], [350, 2], [450, 4], [550, 6], [700, 8], [850, 11], [1000, 14]],
      nota: 'Aprieta la tuerca hasta que tope y afloja el número de clics indicado. No es ideal para espresso.'
    },
    {
      id: 'encore', nombre: 'Baratza Encore / Virtuoso+', marca: 'Baratza', tipo: 'electrico', unidad: 'posición', fmt: 'int',
      min: 1, max: 40, paso: 1, spread: 1, minUm: 400, confianza: 'media',
      puntos: [[250, 3], [350, 8], [450, 12], [550, 16], [700, 21], [850, 27], [1000, 34]],
      nota: 'Escala 1 a 40. No llega a molienda de espresso real.'
    },
    {
      id: 'ode', nombre: 'Fellow Ode Gen 2', marca: 'Fellow', tipo: 'electrico', unidad: 'dial', fmt: 'thirds',
      min: 1, max: 11, paso: 1 / 3, spread: 1 / 3, minUm: 400, confianza: 'baja',
      puntos: [[400, 1.67], [450, 2.67], [550, 4], [700, 5.67], [850, 7.67], [1000, 9.67]],
      nota: 'Dial 1 a 11 con tres posiciones entre números. Está pensado para filtro y prensa, no para espresso.'
    },
    {
      id: 'wilfa', nombre: 'Wilfa Svart Aroma', marca: 'Wilfa', tipo: 'electrico', unidad: 'dial', fmt: 'dec',
      min: 1, max: 5, paso: 0.25, spread: 0.25, minUm: 400, confianza: 'baja',
      puntos: [[400, 1.5], [450, 2], [550, 2.75], [700, 3.5], [850, 4.25], [1000, 5]],
      nota: 'Dial 1 a 5. Pensado para filtro, no para espresso.'
    },
    {
      id: 'niche', nombre: 'Niche Zero', marca: 'Niche', tipo: 'electrico', unidad: 'dial', fmt: 'int',
      min: 0, max: 50, paso: 1, spread: 1, minUm: 150, confianza: 'media',
      puntos: [[250, 12], [350, 17], [450, 22], [550, 27], [700, 33], [850, 39], [1000, 46]],
      nota: 'Dial 0 a 50. Va de espresso a prensa francesa.'
    },
    {
      id: 'breville', nombre: 'Breville Smart Grinder Pro', marca: 'Breville', tipo: 'electrico', unidad: 'posición', fmt: 'int',
      min: 1, max: 60, paso: 1, spread: 2, minUm: 200, confianza: 'baja',
      puntos: [[250, 8], [350, 18], [450, 26], [550, 32], [700, 38], [850, 45], [1000, 53]],
      nota: 'Posiciones 1 a 60 (el anillo exterior). Mantén el ajuste interno de fábrica.'
    },
    {
      id: 'generico', nombre: 'Otro molino (escala 1 a 10)', marca: 'Genérico', tipo: 'otro', unidad: 'escala', fmt: 'dec',
      min: 1, max: 10, paso: 0.5, spread: 0.5, minUm: 150, confianza: 'baja',
      puntos: [[250, 1], [350, 2], [450, 3.5], [550, 4.5], [700, 6], [850, 7.5], [1000, 9]],
      nota: 'Escala genérica: 1 es muy fino y 10 muy grueso. Calibra con tu molino y usa "Mi ajuste" en Equipo.'
    }
  ];

  /* ---------- Métodos de extracción ----------
     dosis: mínimo, máximo, paso y valor por defecto en gramos de café. */
  C.METHODS = [
    {
      id: 'v60', nombre: 'Hario V60', tag: 'V60', familia: 'Filtro', desc: 'Taza limpia y brillante. Tú controlas el vertido.',
      dosis: { def: 15, min: 6, max: 40, paso: 1, presets: [12, 15, 20, 30] },
      aguaLabel: 'Agua', equipo: 'V60, filtro de papel, balanza, jarra de cuello de ganso'
    },
    {
      id: 'kalita', nombre: 'Kalita Wave', tag: 'Kalita', familia: 'Filtro', desc: 'Fondo plano: más parejo y perdona errores de vertido.',
      dosis: { def: 20, min: 8, max: 40, paso: 1, presets: [15, 20, 30] },
      aguaLabel: 'Agua', equipo: 'Kalita Wave 155 o 185, filtro de papel, balanza'
    },
    {
      id: 'chemex', nombre: 'Chemex', tag: 'Chemex', familia: 'Filtro', desc: 'Filtro grueso: taza muy limpia y de cuerpo ligero.',
      dosis: { def: 30, min: 15, max: 70, paso: 1, presets: [20, 30, 42, 56] },
      aguaLabel: 'Agua', equipo: 'Chemex, filtro Chemex, balanza'
    },
    {
      id: 'aeropress', nombre: 'AeroPress', tag: 'AeroPress', familia: 'Inmersión + presión', desc: 'Rápida, versátil y difícil de arruinar.',
      dosis: { def: 15, min: 8, max: 30, paso: 1, presets: [11, 15, 18] },
      aguaLabel: 'Agua', equipo: 'AeroPress, filtro de papel, balanza'
    },
    {
      id: 'french', nombre: 'Prensa francesa', tag: 'Prensa', familia: 'Inmersión', desc: 'Cuerpo pleno y sabor redondo. Muy fácil.',
      dosis: { def: 30, min: 10, max: 70, paso: 1, presets: [15, 30, 45, 60] },
      aguaLabel: 'Agua', equipo: 'Prensa francesa, balanza'
    },
    {
      id: 'clever', nombre: 'Clever Dripper', tag: 'Clever', familia: 'Inmersión + filtro', desc: 'Infusión completa y drenaje limpio, sin técnica de vertido.',
      dosis: { def: 20, min: 8, max: 40, paso: 1, presets: [15, 20, 25] },
      aguaLabel: 'Agua', equipo: 'Clever Dripper, filtro de papel, balanza'
    },
    {
      id: 'moka', nombre: 'Moka italiana', tag: 'Moka', familia: 'Presión de vapor', desc: 'Café intenso estilo espresso casero, sin máquina.',
      dosis: { def: 15, min: 5, max: 40, paso: 1, presets: [7, 15, 22, 30] },
      aguaLabel: 'Agua en la base', equipo: 'Moka (ajusta el café al tamaño de tu cafetera)'
    },
    {
      id: 'espresso', nombre: 'Espresso', tag: 'Espresso', familia: 'Presión', desc: 'Concentrado e intenso. Requiere máquina.',
      dosis: { def: 18, min: 7, max: 25, paso: 0.5, presets: [16, 18, 20] },
      aguaLabel: 'Salida en taza', equipo: 'Máquina de espresso, balanza de precisión, portafiltro'
    },
    {
      id: 'coldbrew', nombre: 'Cold brew', tag: 'Cold brew', familia: 'Inmersión en frío', desc: 'Suave, dulce y baja en acidez. Se prepara con horas de anticipación.',
      dosis: { def: 75, min: 20, max: 200, paso: 5, presets: [50, 75, 100, 150] },
      aguaLabel: 'Agua fría', equipo: 'Jarra o frasco con filtro, filtro de papel opcional'
    }
  ];

  /* ---------- Ajuste de sabor ---------- */
  C.TUNES = [
    { id: 'frutal', nombre: 'Más frutal', corto: 'Frutal', resumen: 'Más acidez y notas brillantes: agua 1 °C más fría y molienda algo más gruesa.', temp: -1, grind: 0.06, ratio: 1.02 },
    { id: 'equilibrado', nombre: 'Equilibrado', corto: 'Equilibrado', resumen: 'La receta tal como fue pensada. Buen primer intento con un café nuevo.', temp: 0, grind: 0, ratio: 1 },
    { id: 'dulce', nombre: 'Más dulce', corto: 'Dulce', resumen: 'Más dulzor y redondez: agua 1 °C más caliente y molienda un poco más fina.', temp: 1, grind: -0.03, ratio: 1 },
    { id: 'intenso', nombre: 'Más intenso', corto: 'Intenso', resumen: 'Más cuerpo y concentración: menos agua por gramo de café y molienda algo más fina.', temp: 0, grind: -0.04, ratio: 0.94 }
  ];

  C.ROASTS = {
    claro: { nombre: 'Claro', temp: 1, grind: -0.03, nota: 'Tueste claro: agua 1 °C más caliente y molienda algo más fina.' },
    medio: { nombre: 'Medio', temp: 0, grind: 0, nota: '' },
    oscuro: { nombre: 'Oscuro', temp: -3, grind: 0.05, nota: 'Tueste oscuro: agua 3 °C más fría y molienda algo más gruesa para evitar el amargor.' }
  };

  C.ACCENTS = ['#6B4FBB', '#A85F00', '#C93A52', '#17786A', '#5E7A14', '#8E2A5B', '#2F6FA8', '#7A5A3A'];
  C.ACCENTS_DARK = ['#AE98EE', '#E9A64B', '#F27C8F', '#5CC7B3', '#B5D457', '#E07AAE', '#7FB6E6', '#C9A47E'];

  /* ---------- Constructores de pasos ----------
     to = fracción acumulada del agua total (0 a 1). t y dur en segundos. */
  const pour = (t, to, dur, text) => ({ kind: 'pour', t, to, dur, text: text || '' });
  const swirl = (t, text) => ({ kind: 'swirl', t, dur: 5, text: text || 'Gira suavemente el V60 para nivelar la cama' });
  const stir = (t, text) => ({ kind: 'stir', t, dur: 10, text: text || 'Remueve suavemente' });
  const wait = (t, text, dur) => ({ kind: 'wait', t, dur: dur || 0, text });
  const press = (t, dur, text) => ({ kind: 'press', t, dur, text: text || 'Presiona lento y parejo' });
  const end = (t, text) => ({ kind: 'end', t, dur: 0, text: text || '' });

  const SRC = {
    hoffmannV60: { txt: 'James Hoffmann · The Ultimate V60 Technique', url: 'https://www.youtube.com/watch?v=AI4ynXzkSQo' },
    hoffmann1: { txt: 'James Hoffmann · A Better 1 Cup V60 Technique', url: 'https://www.youtube.com/watch?v=1oB1oDrDkHM' },
    kasuya: { txt: 'Tetsu Kasuya · Método 4:6 (World Brewers Cup 2016)', url: 'https://honestcoffeeguide.com/brew-recipes/tetsu-kasuya-4-6-method/' },
    hoffmannAP: { txt: 'James Hoffmann · The Ultimate AeroPress Technique', url: 'https://www.youtube.com/watch?v=j6VfAYfXzVk' },
    hoffmannFP: { txt: 'James Hoffmann · The Ultimate French Press Technique', url: 'https://www.youtube.com/watch?v=st571DYYTR8' },
    starbucks: { txt: 'Instructivo de la jarra Starbucks', url: '' }
  };

  /* ---------- Recetas populares ----------
     ratio = gramos de agua por gramo de café. dosis = café por defecto. temp null = agua fría. */
  C.RECIPES = [
    /* ===== V60 ===== */
    {
      id: 'v60-hoffmann-ultimate', metodo: 'v60', nombre: 'Ultimate V60', autor: 'James Hoffmann', tipo: 'Receta publicada', popular: true,
      desc: 'Bloom largo, dos vertidos y un giro final. La receta de V60 más difundida.',
      dosis: 15, ratio: 500 / 30, temp: 100, grind: 550, fin: 210,
      steps: [
        pour(0, 0.12, 15, 'Bloom: moja todo el café'),
        swirl(15, 'Gira el V60 o remueve para empapar todos los grumos'),
        pour(45, 0.6, 30, 'Primer vertido: sube con chorro suave, sin tocar las paredes'),
        pour(75, 1, 30, 'Segundo vertido hasta el total'),
        swirl(105, 'Remueve suave con la cuchara y gira el V60 para aplanar la cama'),
        end(210, 'Debe terminar de drenar cerca de 3:30')
      ],
      tips: ['Si drena antes de 3:00, muele más fino; si pasa de 4:00, más grueso.', 'Usa agua recién hervida y enjuaga el filtro para precalentar.'],
      fuente: SRC.hoffmannV60
    },
    {
      id: 'v60-hoffmann-1taza', metodo: 'v60', nombre: 'V60 una taza', autor: 'James Hoffmann', tipo: 'Receta publicada', popular: true,
      desc: 'Cinco vertidos con pausas, pensada para una sola taza.',
      dosis: 15, ratio: 250 / 15, temp: 95, grind: 550, fin: 180,
      steps: [
        pour(0, 0.2, 10, 'Bloom: moja todo el café'),
        swirl(10, 'Giro suave del V60 hasta que no queden grumos'),
        pour(45, 0.4, 15, 'Vertido en chorro fino, del centro hacia afuera'),
        pour(70, 0.6, 10, 'Segundo pulso'),
        pour(90, 0.8, 10, 'Tercer pulso'),
        pour(110, 1, 10, 'Último pulso hasta el total'),
        swirl(125, 'Giro suave final para aplanar la cama'),
        end(180, 'El drenaje termina entre 2:50 y 3:10')
      ],
      tips: ['Las pausas entre pulsos dejan bajar el nivel; no hace falta mantener el V60 lleno.', 'El plástico retiene mejor el calor: precalienta bien tu V60.'],
      fuente: SRC.hoffmann1
    },
    {
      id: 'v60-46-clasico', metodo: 'v60', nombre: '4:6 clásico', autor: 'Tetsu Kasuya', tipo: 'Receta publicada', popular: true,
      desc: 'Cinco vertidos iguales cada 45 s. Molienda más gruesa y dulzor parejo.',
      dosis: 20, ratio: 15, temp: 93, grind: 600, fin: 210,
      steps: [
        pour(0, 0.2, 15, 'Primer vertido'),
        pour(45, 0.4, 15, 'Segundo vertido'),
        pour(90, 0.6, 15, 'Tercer vertido'),
        pour(135, 0.8, 15, 'Cuarto vertido'),
        pour(180, 1, 15, 'Quinto vertido hasta el total'),
        end(210, 'Termina de drenar cerca de 3:30')
      ],
      tips: ['Los dos primeros vertidos (40 % del agua) definen el balance entre acidez y dulzor.', 'Los tres últimos (60 %) definen la intensidad. Sin giro del V60.'],
      fuente: SRC.kasuya
    },
    {
      id: 'v60-46-dulce', metodo: 'v60', nombre: '4:6 más dulce', autor: 'Tetsu Kasuya', tipo: 'Variante del método', popular: false,
      desc: 'Primer vertido más chico: baja la acidez y sube el dulzor.',
      dosis: 20, ratio: 15, temp: 93, grind: 600, fin: 210,
      steps: [
        pour(0, 0.1667, 15, 'Primer vertido (chico)'),
        pour(45, 0.4, 15, 'Segundo vertido (más grande)'),
        pour(90, 0.6, 15, 'Tercer vertido'),
        pour(135, 0.8, 15, 'Cuarto vertido'),
        pour(180, 1, 15, 'Quinto vertido hasta el total'),
        end(210, 'Termina de drenar cerca de 3:30')
      ],
      tips: ['Si sale muy plano, prueba el 4:6 brillante.'],
      fuente: SRC.kasuya
    },
    {
      id: 'v60-46-brillante', metodo: 'v60', nombre: '4:6 más brillante', autor: 'Tetsu Kasuya', tipo: 'Variante del método', popular: false,
      desc: 'Primer vertido más grande: sube la acidez y la nitidez.',
      dosis: 20, ratio: 15, temp: 93, grind: 600, fin: 210,
      steps: [
        pour(0, 0.2333, 15, 'Primer vertido (grande)'),
        pour(45, 0.4, 15, 'Segundo vertido (más chico)'),
        pour(90, 0.6, 15, 'Tercer vertido'),
        pour(135, 0.8, 15, 'Cuarto vertido'),
        pour(180, 1, 15, 'Quinto vertido hasta el total'),
        end(210, 'Termina de drenar cerca de 3:30')
      ],
      tips: ['Ideal para cafés lavados de Etiopía o Kenia de tueste claro.'],
      fuente: SRC.kasuya
    },
    {
      id: 'v60-rao', metodo: 'v60', nombre: 'Bloom y vertido continuo', autor: 'Basada en Scott Rao', tipo: 'Adaptación', popular: true,
      desc: 'Un bloom y un solo vertido lento y constante. Pocos pasos, buena extracción.',
      dosis: 20, ratio: 16, temp: 96, grind: 550, fin: 210,
      steps: [
        pour(0, 0.1875, 15, 'Bloom: unas 3 veces el peso del café'),
        stir(15, 'Remueve o gira para mojar parejo'),
        pour(40, 1, 70, 'Vertido lento y constante, del centro hacia afuera'),
        swirl(115, 'Giro suave final para nivelar la cama'),
        end(210, 'Debe terminar de drenar entre 3:15 y 3:45')
      ],
      tips: ['Mantén el chorro constante: no vacíes la jarra de golpe.'],
      fuente: { txt: 'Basada en la técnica descrita por Scott Rao (adaptada)', url: '' }
    },
    {
      id: 'v60-dos-vertidos', metodo: 'v60', nombre: 'Dos vertidos', autor: 'Adaptación propia', tipo: 'Adaptación', popular: false,
      desc: 'Bloom y dos vertidos con poca agitación. Rápida y limpia para cafés florales y cítricos.',
      dosis: 15, ratio: 250 / 15, temp: 94, grind: 550, fin: 165,
      steps: [
        pour(0, 0.2, 10, 'Bloom: espiral lenta, sin mover el V60'),
        pour(40, 0.6, 20, 'Primer vertido, chorro fino y centrado'),
        pour(80, 1, 20, 'Segundo vertido hasta el total'),
        swirl(105, 'Giro suave final: suma extracción y cuerpo'),
        end(165, 'El drenaje termina entre 2:40 y 3:00')
      ],
      tips: ['Es una receta rápida: si sale agua pasada o ácida, ajusta primero la molienda.'],
      fuente: { txt: 'Adaptación propia de tu bitácora original', url: '' }
    },

    /* ===== Kalita ===== */
    {
      id: 'kalita-base', metodo: 'kalita', nombre: 'Kalita Wave estándar', autor: 'Receta base', tipo: 'Receta clásica', popular: true,
      desc: 'Bloom y tres vertidos hasta 1:30. Fondo plano, taza dulce y pareja.',
      dosis: 20, ratio: 16, temp: 94, grind: 600, fin: 190,
      steps: [
        pour(0, 0.125, 10, 'Bloom: moja todo el café'),
        swirl(10, 'Gira suave para nivelar'),
        pour(30, 0.45, 25, 'Primer vertido en espiral lenta'),
        pour(60, 0.75, 20, 'Segundo vertido'),
        pour(90, 1, 20, 'Último vertido hasta el total'),
        end(190, 'Termina de drenar cerca de 3:10')
      ],
      tips: ['Con la Kalita conviene verter más al centro y evitar las paredes.', 'Si drena muy rápido, muele más fino.'],
      fuente: { txt: 'Receta base común, adaptada', url: '' }
    },

    /* ===== Chemex ===== */
    {
      id: 'chemex-clasica', metodo: 'chemex', nombre: 'Chemex clásica', autor: 'Receta base', tipo: 'Receta clásica', popular: true,
      desc: 'Bloom largo y dos vertidos. Taza limpia, ligera y aromática.',
      dosis: 30, ratio: 16, temp: 95, grind: 750, fin: 270,
      steps: [
        pour(0, 0.125, 10, 'Bloom: moja todo el café'),
        swirl(10, 'Gira suave para empapar los grumos'),
        pour(45, 0.6, 45, 'Primer vertido en espiral lenta'),
        pour(100, 1, 55, 'Segundo vertido hasta el total'),
        end(270, 'Termina de drenar entre 4:00 y 5:00')
      ],
      tips: ['El filtro Chemex es grueso: si tarda demasiado, muele un poco más grueso.', 'No viertas sobre el papel doblado: ahí el agua pasa sin extraer.'],
      fuente: { txt: 'Receta base común, adaptada', url: '' }
    },

    /* ===== AeroPress ===== */
    {
      id: 'aeropress-hoffmann', metodo: 'aeropress', nombre: 'Ultimate AeroPress', autor: 'James Hoffmann', tipo: 'Receta publicada', popular: true,
      desc: 'Invertida, agua hirviendo y 2 minutos de inmersión. Taza limpia y dulce.',
      dosis: 11, ratio: 200 / 11, temp: 100, grind: 480, fin: 150,
      steps: [
        wait(0, 'Prepara la AeroPress invertida con el café dentro', 0),
        pour(5, 1, 15, 'Vierte toda el agua de una vez'),
        stir(20, 'Remueve 3 veces'),
        wait(30, 'Pon el filtro mojado y la tapa, sin voltear todavía', 0),
        swirl(105, 'Voltea sobre la taza y gira suave'),
        press(120, 30, 'Presiona lento: debe durar unos 30 s'),
        end(150, 'Detente cuando oigas el siseo')
      ],
      tips: ['Si sale amargo, baja la temperatura o muele más grueso.'],
      fuente: SRC.hoffmannAP
    },
    {
      id: 'aeropress-invertida', metodo: 'aeropress', nombre: 'AeroPress invertida estándar', autor: 'Receta base', tipo: 'Receta clásica', popular: false,
      desc: 'La forma clásica: 1:30 de inmersión y presión suave. Rápida y confiable.',
      dosis: 15, ratio: 15, temp: 88, grind: 480, fin: 120,
      steps: [
        pour(0, 1, 15, 'Vierte toda el agua sobre el café'),
        stir(15, 'Remueve unos 10 segundos'),
        wait(30, 'Pon el filtro mojado y la tapa y espera', 0),
        wait(80, 'Voltea con cuidado sobre la taza', 0),
        press(90, 30, 'Presiona lento: unos 30 s'),
        end(120, 'Detente cuando oigas el siseo')
      ],
      tips: ['Agua cerca de 88 °C le quita amargor a tuestes medios y oscuros.'],
      fuente: { txt: 'Receta base común, adaptada', url: '' }
    },

    /* ===== Prensa francesa ===== */
    {
      id: 'french-hoffmann', metodo: 'french', nombre: 'Ultimate French Press', autor: 'James Hoffmann', tipo: 'Receta publicada', popular: true,
      desc: 'Reposo largo y sin presionar. Cuerpo limpio, mucho menos sedimento.',
      dosis: 30, ratio: 500 / 30, temp: 100, grind: 850, fin: 540,
      steps: [
        pour(0, 1, 20, 'Vierte toda el agua y moja el café por completo'),
        wait(30, 'Tapa sin presionar y deja reposar', 0),
        stir(240, 'A los 4:00: rompe la costra, remueve y retira la espuma'),
        wait(270, 'Deja reposar otros 5 minutos sin presionar', 0),
        end(540, 'Sirve con cuidado sin presionar y deja el fondo en la prensa')
      ],
      tips: ['No presiones: el émbolo solo se apoya sobre la superficie.', 'Si quieres más cuerpo, usa molienda un poco más fina.'],
      fuente: SRC.hoffmannFP
    },
    {
      id: 'french-clasica', metodo: 'french', nombre: 'Prensa clásica 4 minutos', autor: 'Receta base', tipo: 'Receta clásica', popular: false,
      desc: 'La versión tradicional: 4 minutos y a presionar.',
      dosis: 30, ratio: 15, temp: 94, grind: 850, fin: 270,
      steps: [
        pour(0, 1, 20, 'Vierte toda el agua'),
        stir(30, 'Remueve suavemente y pon la tapa'),
        wait(60, 'Deja reposar', 0),
        press(240, 30, 'Presiona lento hasta el fondo'),
        end(270, 'Sirve de inmediato para que no siga extrayendo')
      ],
      tips: ['Sirve todo de inmediato: el café que queda en la prensa se amarga.'],
      fuente: { txt: 'Receta base común, adaptada', url: '' }
    },

    /* ===== Clever ===== */
    {
      id: 'clever-base', metodo: 'clever', nombre: 'Clever estándar', autor: 'Receta base', tipo: 'Receta clásica', popular: true,
      desc: 'Infusión de 3 minutos y drenaje al apoyarlo en la taza. Muy constante.',
      dosis: 20, ratio: 15, temp: 96, grind: 600, fin: 240,
      steps: [
        pour(0, 1, 25, 'Vierte toda el agua sobre el café'),
        stir(30, 'Remueve suave y pon la tapa'),
        wait(60, 'Deja infusionar', 0),
        wait(180, 'Apoya el Clever sobre la taza para que drene', 0),
        end(240, 'Debe terminar de drenar en cerca de 1 minuto')
      ],
      tips: ['Enjuaga el filtro antes: se pega mejor y quita el sabor a papel.'],
      fuente: { txt: 'Receta base común, adaptada', url: '' }
    },

    /* ===== Moka ===== */
    {
      id: 'moka-base', metodo: 'moka', nombre: 'Moka con agua caliente', autor: 'Receta base', tipo: 'Receta clásica', popular: true,
      desc: 'Agua precalentada y fuego bajo para evitar el sabor quemado.',
      dosis: 15, ratio: 9, temp: 95, grind: 350, fin: 210,
      steps: [
        wait(0, 'Llena la base con agua caliente hasta debajo de la válvula. Llena el filtro con café sin compactar', 0),
        wait(15, 'Cierra con cuidado (usa un paño) y ponla a fuego medio-bajo con la tapa abierta', 0),
        wait(120, 'Cuando empiece a salir café, baja el fuego al mínimo', 0),
        wait(180, 'Cuando el chorro se aclare y suene el gorgoteo, retira del fuego', 0),
        end(210, 'Enfría la base con un paño húmedo y sirve')
      ],
      tips: ['Cada moka es distinta: llena el filtro con café hasta el borde, sin apretar, y el agua hasta debajo de la válvula.', 'Los tiempos son aproximados; guíate por el sonido y el color del chorro.'],
      fuente: { txt: 'Receta base común, adaptada', url: '' }
    },

    /* ===== Espresso ===== */
    {
      id: 'espresso-clasico', metodo: 'espresso', nombre: 'Espresso clásico 1:2', autor: 'Receta base', tipo: 'Receta clásica', popular: true,
      desc: '18 g de café y 36 g en taza en unos 28 segundos. El punto de partida estándar.',
      dosis: 18, ratio: 2, temp: 93, grind: 250, fin: 28,
      steps: [
        wait(0, 'Pon la taza sobre la balanza y arranca la extracción', 5),
        pour(5, 1, 23, 'Deja caer hasta {to} g en taza'),
        end(28, 'Detén la extracción')
      ],
      tips: ['Más rápido de 22 s: muele más fino. Más lento de 35 s: muele más grueso.', 'Reparte y nivela bien el café antes de compactar.'],
      fuente: { txt: 'Parámetros de partida usados por la mayoría de baristas', url: '' }
    },
    {
      id: 'espresso-ristretto', metodo: 'espresso', nombre: 'Ristretto 1:1,5', autor: 'Receta base', tipo: 'Receta clásica', popular: false,
      desc: 'Más corto y concentrado: dulce, con mucho cuerpo.',
      dosis: 18, ratio: 1.5, temp: 94, grind: 240, fin: 24,
      steps: [
        wait(0, 'Arranca la extracción', 5),
        pour(5, 1, 19, 'Deja caer hasta {to} g en taza'),
        end(24, 'Detén la extracción')
      ],
      tips: ['Pide un molino capaz de molienda realmente fina.'],
      fuente: { txt: 'Parámetros de partida habituales', url: '' }
    },
    {
      id: 'espresso-lungo', metodo: 'espresso', nombre: 'Lungo 1:3', autor: 'Receta base', tipo: 'Receta clásica', popular: false,
      desc: 'Más largo y suave: más volumen y menos intensidad.',
      dosis: 18, ratio: 3, temp: 92, grind: 270, fin: 38,
      steps: [
        wait(0, 'Arranca la extracción', 5),
        pour(5, 1, 33, 'Deja caer hasta {to} g en taza'),
        end(38, 'Detén la extracción')
      ],
      tips: ['Si sale amargo, baja un poco la temperatura o muele más grueso.'],
      fuente: { txt: 'Parámetros de partida habituales', url: '' }
    },

    /* ===== Cold brew ===== */
    {
      id: 'cold-listo', metodo: 'coldbrew', nombre: 'Cold brew listo para servir', autor: 'Receta base', tipo: 'Receta clásica', popular: true,
      desc: 'Relación 1:12,5, 16 horas en el refrigerador. Se sirve directo con hielo.',
      dosis: 75, ratio: 12.5, temp: null, grind: 1000, fin: 16 * 3600, long: true,
      steps: [
        pour(0, 0.2, 60, 'Pre-humedece: vierte un poco de agua fría sobre el café'),
        pour(90, 1, 60, 'Completa con el resto del agua fría'),
        wait(180, 'Tapa y deja en el refrigerador', 0),
        end(16 * 3600, 'Retira el café y filtra; guarda tapado hasta 7 a 10 días')
      ],
      tips: ['Si sale ácido o aguado, muele más fino o agrega 2 horas; si sale amargo, más grueso o menos tiempo.', 'Pásalo por un filtro de papel si quedó turbio.', 'Vanilla sweet cream: mezcla 3 partes de crema, 2 de leche y 1 de jarabe de vainilla, sin montar, y vierte sobre el cold brew con hielo.'],
      fuente: { txt: 'Relaciones habituales para cold brew listo para servir', url: '' }
    },
    {
      id: 'cold-concentrado', metodo: 'coldbrew', nombre: 'Cold brew concentrado 1:7', autor: 'Receta base', tipo: 'Receta clásica', popular: true,
      desc: 'Estilo barista: se diluye 50 y 50 con agua, leche o hielo.',
      dosis: 100, ratio: 7, temp: null, grind: 1000, fin: 18 * 3600, long: true,
      steps: [
        pour(0, 0.2, 60, 'Pre-humedece: vierte un poco de agua fría sobre el café'),
        pour(90, 1, 60, 'Completa con el resto del agua fría'),
        wait(180, 'Tapa y deja en el refrigerador', 0),
        end(18 * 3600, 'Filtra; sirve mezclando 50 % concentrado y 50 % agua o leche con hielo')
      ],
      tips: ['Rinde cerca de la mitad del volumen de agua que usaste, porque el café retiene agua.'],
      fuente: { txt: 'Relaciones habituales para concentrado', url: '' }
    },
    {
      id: 'cold-starbucks', metodo: 'coldbrew', nombre: 'Jarra Starbucks (12 h)', autor: 'Instructivo de la jarra', tipo: 'Instructivo', popular: false,
      desc: '70 g de café y 710 ml de agua, 12 horas a temperatura ambiente. Café fuerte para servir con hielo.',
      dosis: 70, ratio: 710 / 70, temp: null, grind: 1000, fin: 12 * 3600, long: true,
      steps: [
        wait(0, 'Pon el café molido en la canasta y ajústala en la tapa', 0),
        pour(60, 1, 60, 'Vierte el agua filtrada fría y cierra la jarra'),
        wait(180, 'Deja infusionar a temperatura ambiente, lejos del sol', 0),
        end(12 * 3600, 'Retira la canasta y deja filtrar; sirve con hielo')
      ],
      tips: ['El instructivo recomienda tostado medio; con tuestes más claros espera algo más de acidez.', 'Con más de 25 °C ambiente conviene el refrigerador.'],
      fuente: SRC.starbucks
    }
  ];

  /* ---------- Cafés de ejemplo (los de tu bitácora original) ---------- */
  C.SEED_BEANS = [
    { id: 'seed-cheraka', nombre: 'Etiopía Limu Cheraka', tostador: 'Coffee Culture', detalle: 'Finca Limu · Oromía, Etiopía', notas: 'Lavanda · Nuez moscada · Limón', tueste: 'claro', fechaTueste: '', color: 0, foto: 'assets/cafes/cheraka.jpg' },
    { id: 'seed-limu', nombre: 'Etiopía Limu', tostador: 'Cafetriciclo', detalle: 'Región Oromo, Etiopía', notas: '', tueste: 'claro', fechaTueste: '', color: 1, foto: 'assets/cafes/limu.jpg' },
    { id: 'seed-tarrazu', nombre: 'Costa Rica Colibrí Tarrazú', tostador: 'Coffee Culture', detalle: 'Tarrazú, Tres Ríos · cosecha 2025', notas: 'Chocolate amargo · Caramelo · Pomelo', tueste: 'medio', fechaTueste: '', color: 2, foto: 'assets/cafes/tarrazu.jpg' },
    { id: 'seed-qawale', nombre: 'Guatemala Qawale', tostador: 'Obra Coffee Studio', detalle: 'Valparaíso', notas: 'Chocolate con leche · Caramelo · Berries deshidratados', tueste: 'medio', fechaTueste: '2026-10-01', color: 3, foto: 'assets/cafes/qawale.jpg' },
    { id: 'seed-huila', nombre: 'Colombia Huila', tostador: 'Obra Coffee Studio', detalle: 'Valparaíso', notas: 'Mandarina · Cocoa · Azúcar morena', tueste: 'medio', fechaTueste: '2026-10-01', color: 4, foto: 'assets/cafes/huila.jpg' },
    { id: 'seed-wineyeast', nombre: 'Colombia Wine Yeast', tostador: 'Café Local Villarrica', detalle: 'Productor Jairo Arcila', notas: 'Mora · Levadura de vino', tueste: 'medio', fechaTueste: '', color: 5, foto: 'assets/cafes/wineyeast.jpg', fermentado: true }
  ];
})();
