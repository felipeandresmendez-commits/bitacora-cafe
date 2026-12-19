/* Datos base: molinos, métodos, niveles de molienda, recetas populares y cafés de ejemplo.
   Todo lo que está aquí es un PUNTO DE PARTIDA: cada molino y cada café se desvían un poco,
   por eso la app permite calibrar el molino y guardar tus propias recetas. */
(function () {
  const C = (window.Cafe = window.Cafe || {});

  /* ---------- Niveles de molienda (tamaño de partícula aproximado en micras) ---------- */
  C.GRIND_LEVELS = [
    { um: 150, f: 'extra fina', nombre: 'Extra fino', desc: 'Como talco (café turco / ibrik)' },
    { um: 250, f: 'espresso', nombre: 'Espresso', desc: 'Polvo fino, como harina gruesa' },
    { um: 350, f: 'fina', nombre: 'Fino', desc: 'Como sal fina (moka)' },
    { um: 450, f: 'media-fina', nombre: 'Medio-fino', desc: 'Como arena fina' },
    { um: 550, f: 'media', nombre: 'Medio', desc: 'Como sal de mesa o azúcar' },
    { um: 700, f: 'media-gruesa', nombre: 'Medio-grueso', desc: 'Como arena de playa' },
    { um: 850, f: 'gruesa', nombre: 'Grueso', desc: 'Como sal gruesa de mar' },
    { um: 1000, f: 'extra gruesa', nombre: 'Extra grueso', desc: 'Como pimienta recién partida' }
  ];

  /* ---------- Categorías de molienda por método ----------
     lo/hi: banda de partícula (micras); um: centro de la banda. Cada método apunta a una categoría
     (campo "cat" en C.METHODS) y cada molino declara su rango real para cada categoría. */
  C.GRIND_CATS = [
    { id: 'turco', nombre: 'Extra fino · Ibrik', lo: 100, hi: 200, um: 150 },
    { id: 'espresso', nombre: 'Espresso', lo: 200, hi: 300, um: 250 },
    { id: 'aeropress', nombre: 'AeroPress / Moka', lo: 300, hi: 500, um: 400 },
    { id: 'pourover', nombre: 'V60 / Pour-over', lo: 450, hi: 650, um: 550 },
    { id: 'filtro', nombre: 'Chemex / Filtro', lo: 650, hi: 800, um: 725 },
    { id: 'prensa', nombre: 'Prensa / Cold brew', lo: 800, hi: 1100, um: 950 }
  ];

  /* ---------- Molinos ----------
     Unidades internas (min, max, paso, rangos, offsets de calibración) = lo que se cuenta al ajustar:
     clics desde cero, posición del dial o décimas del dial. Número mayor = más grueso en todos.
     rangos: { categoría: [desde, hasta] | null } en esas unidades; null = el molino no sirve para eso.
       Con rangos, la tabla de interpolación (puntos) se deriva sola: el centro de cada rango va al
       centro de micras de su categoría. Sin rangos (molinos antiguos), se usan "puntos" a mano.
     fmt: cómo se lee en el molino. int = número; clicsVuelta = clics + vueltas (cpr clics/vuelta);
       rnc = vuelta.número.clic de 1Zpresso (cpr clics/vuelta, cpn clics/número; corto = sin vuelta 0);
       decimas = dial con un decimal; thirds = tercios; quarters = cuartos.
     base: unidad que se cuenta al calibrar si difiere de la unidad mostrada.
     confianza: media = basada en tabla del fabricante o guías coincidentes; baja = estimada. */
  C.GRINDERS = [
    {
      id: 'c3s', abrev: 'Timemore C3S', nombre: 'Timemore C2 / C3 / C3S', marca: 'Timemore', tipo: 'manual', unidad: 'clics', fmt: 'int',
      min: 0, max: 36, paso: 1, minUm: 200, confianza: 'media',
      rangos: { turco: null, espresso: [7, 9], aeropress: [10, 13], pourover: [13, 16], filtro: [16, 19], prensa: [18, 24] },
      nota: 'Clics desde cero (muelas apenas en contacto). Sirve para C2, C3 y C3S; la C3 ESP usa otra escala. La C2 llega justo a espresso: rinde mejor en moka y filtro.'
    },
    {
      id: 's3', abrev: 'Timemore S3', nombre: 'Timemore Chestnut S3', marca: 'Timemore', tipo: 'manual', unidad: 'dial', fmt: 'decimas',
      min: 0, max: 9.9, paso: 0.1, minUm: 200, confianza: 'media',
      rangos: { turco: null, espresso: [0.5, 1.5], aeropress: [2, 5], pourover: [5, 7], filtro: [6.5, 8], prensa: [8, 9.5] },
      nota: 'Ajuste externo: se lee número y clics (6,8 = número 6 y 8 clics). 10 clics por número, unas 15 micras por clic. La S3 ESP llega algo más fino para espresso.'
    },
    {
      id: 's5', abrev: 'Timemore S5 Pro', nombre: 'Timemore Chestnut S5 Pro', marca: 'Timemore', tipo: 'manual', unidad: 'dial', fmt: 'decimas',
      min: 0, max: 9.9, paso: 0.1, minUm: 200, confianza: 'baja',
      rangos: { turco: null, espresso: [0.5, 1.5], aeropress: [2, 5], pourover: [5, 7], filtro: [6.5, 8], prensa: [8, 9.5] },
      nota: 'Ajuste externo de 90 pasos por vuelta (unas 15 micras por paso), igual que la S3: se lee número y clics (6,8 = número 6 y 8 clics). No hay tabla oficial publicada; calibra con "Mi ajuste".'
    },
    {
      id: 'comandante', abrev: 'Comandante C40', nombre: 'Comandante C40 MK4', marca: 'Comandante', tipo: 'manual', unidad: 'clics', fmt: 'int',
      min: 0, max: 45, paso: 1, minUm: 100, confianza: 'media',
      rangos: { turco: [4, 7], espresso: [8, 12], aeropress: [13, 18], pourover: [20, 26], filtro: [25, 30], prensa: [28, 35] },
      nota: 'Cierra la tuerca hasta el tope y abre los clics indicados. ¿Tienes el eje Red Clix? Elige "Comandante C40 + Red Clix": los números se duplican.'
    },
    {
      id: 'comandante-rc', abrev: 'C40 Red Clix', nombre: 'Comandante C40 + Red Clix', marca: 'Comandante', tipo: 'manual', unidad: 'clics', fmt: 'int',
      min: 0, max: 90, paso: 1, minUm: 100, confianza: 'media',
      rangos: { turco: [8, 14], espresso: [16, 24], aeropress: [26, 36], pourover: [40, 52], filtro: [50, 60], prensa: [56, 70] },
      nota: 'Eje Red Clix: cada clic mueve la mitad que el estándar, así que todo va al doble de clics. Ideal para afinar espresso.'
    },
    {
      id: 'jxpro', abrev: '1Zpresso JX-Pro', nombre: '1Zpresso JX-Pro', marca: '1Zpresso', tipo: 'manual', unidad: 'dial', base: 'clics', fmt: 'rnc', cpr: 40, cpn: 4,
      min: 0, max: 200, paso: 1, minUm: 100, confianza: 'baja',
      rangos: { turco: [20, 28], espresso: [36, 60], aeropress: [60, 88], pourover: [84, 112], filtro: [108, 128], prensa: [124, 156] },
      nota: 'Ajuste superior: vuelta.número.clic (40 clics por vuelta, 4 por número, 12,5 micras por clic). 1.5.2 = 1 vuelta, número 5 y 2 clics = 62 clics desde cero. Tabla estimada: calibra con "Mi ajuste".'
    },
    {
      id: 'kultra', abrev: '1Zpresso K-Ultra', nombre: '1Zpresso K-Ultra', marca: '1Zpresso', tipo: 'manual', unidad: 'dial', base: 'clics', fmt: 'rnc', cpr: 100, cpn: 10,
      min: 0, max: 200, paso: 1, minUm: 100, confianza: 'media',
      rangos: { turco: [15, 25], espresso: [25, 45], aeropress: [45, 70], pourover: [60, 85], filtro: [80, 95], prensa: [90, 110] },
      nota: 'Ajuste externo: vuelta.número.clic (100 clics por vuelta, 10 por número, unas 20 micras por clic). 0.7.2 = número 7 y 2 clics = 72 clics desde cero.'
    },
    {
      id: 'zp6', abrev: '1Zpresso ZP6', nombre: '1Zpresso ZP6 Special', marca: '1Zpresso', tipo: 'manual', unidad: 'dial', base: 'clics', fmt: 'rnc', cpr: 90, cpn: 10, corto: true,
      min: 0, max: 180, paso: 1, minUm: 300, confianza: 'media',
      rangos: { turco: null, espresso: null, aeropress: [30, 45], pourover: [40, 55], filtro: [55, 65], prensa: [65, 80] },
      nota: 'Pensado para filtrados: no muele para espresso. Se lee número.clic (4.5 = número 4 y 5 clics); 90 clics por vuelta, unas 22 micras por clic.'
    },
    {
      id: 'k6', abrev: 'Kingrinder K6', nombre: 'Kingrinder K6', marca: 'Kingrinder', tipo: 'manual', unidad: 'clics', fmt: 'clicsVuelta', cpr: 60,
      min: 0, max: 240, paso: 1, minUm: 100, confianza: 'media',
      rangos: { turco: [20, 30], espresso: [30, 45], aeropress: [50, 70], pourover: [75, 95], filtro: [90, 105], prensa: [100, 120] },
      nota: 'Clics totales desde cero: 60 clics por vuelta, unas 16 micras por clic (90 clics = 1 vuelta + 30).'
    },
    {
      id: 'hario', abrev: 'Hario Mini Mill', nombre: 'Hario Mini Mill / Skerton Pro', marca: 'Hario', tipo: 'manual', unidad: 'clics', fmt: 'int',
      min: 0, max: 20, paso: 1, minUm: 300, confianza: 'baja',
      puntos: [[250, 1], [350, 2], [450, 4], [550, 6], [700, 8], [850, 11], [1000, 14]],
      nota: 'Aprieta la tuerca hasta que tope y afloja el número de clics indicado. No es ideal para espresso.'
    },
    {
      id: 'ode', abrev: 'Fellow Ode 2', nombre: 'Fellow Ode Gen 2', marca: 'Fellow', tipo: 'electrico', unidad: 'dial', fmt: 'thirds',
      min: 1, max: 11, paso: 1 / 3, minUm: 400, confianza: 'media',
      rangos: { turco: null, espresso: null, aeropress: [3, 5], pourover: [4, 6], filtro: [6, 8], prensa: [8, 11] },
      nota: 'Dial 1 a 11 con dos posiciones entre números (31 pasos). Solo para filtro e inmersión: no muele para espresso ni moka.'
    },
    {
      id: 'opus', abrev: 'Fellow Opus', nombre: 'Fellow Opus', marca: 'Fellow', tipo: 'electrico', unidad: 'dial', fmt: 'quarters',
      min: 1, max: 11, paso: 0.25, minUm: 200, confianza: 'media',
      rangos: { turco: null, espresso: [1, 2.5], aeropress: [2.5, 4], pourover: [4, 6], filtro: [6, 7.5], prensa: [8.5, 11] },
      nota: 'Dial 1 a 11 con tres marcas entre números (41 pasos). Deja el anillo interno de ajuste fino en 0. En tuestes oscuros usa la parte alta del rango.'
    },
    {
      id: 'encore-esp', abrev: 'Baratza Encore ESP', nombre: 'Baratza Encore ESP', marca: 'Baratza', tipo: 'electrico', unidad: 'posición', fmt: 'int',
      min: 1, max: 40, paso: 1, minUm: 200, confianza: 'media',
      rangos: { turco: null, espresso: [1, 20], aeropress: [18, 24], pourover: [24, 30], filtro: [29, 34], prensa: [33, 40] },
      nota: 'Las posiciones 1 a 20 son microajustes para espresso; de 21 a 40 los pasos son más grandes, para filtro y prensa.'
    },
    {
      id: 'encore', abrev: 'Baratza Encore', nombre: 'Baratza Encore (clásico) / Virtuoso+', marca: 'Baratza', tipo: 'electrico', unidad: 'posición', fmt: 'int',
      min: 1, max: 40, paso: 1, minUm: 400, confianza: 'media',
      puntos: [[250, 3], [350, 8], [450, 12], [550, 16], [700, 21], [850, 27], [1000, 34]],
      nota: 'Escala 1 a 40. No llega a molienda de espresso real (para eso existe la Encore ESP).'
    },
    {
      id: 'wilfa', abrev: 'Wilfa Svart', nombre: 'Wilfa Svart Aroma', marca: 'Wilfa', tipo: 'electrico', unidad: 'dial', fmt: 'dec',
      min: 1, max: 5, paso: 0.25, minUm: 400, confianza: 'baja',
      puntos: [[400, 1.5], [450, 2], [550, 2.75], [700, 3.5], [850, 4.25], [1000, 5]],
      nota: 'Dial 1 a 5. Pensado para filtro, no para espresso.'
    },
    {
      id: 'niche', abrev: 'Niche Zero', nombre: 'Niche Zero', marca: 'Niche', tipo: 'electrico', unidad: 'dial', fmt: 'int',
      min: 0, max: 60, paso: 1, minUm: 100, confianza: 'media',
      rangos: { turco: [1, 5], espresso: [5, 20], aeropress: [20, 32], pourover: [35, 45], filtro: [40, 48], prensa: [45, 55] },
      nota: 'Dial 0 a 50 marcado (más allá de 50 es zona sin números, útil para cold brew). Rangos de la guía oficial de Niche: espresso 5–20, V60 35–45, prensa 45 o más.'
    },
    {
      id: 'df64', abrev: 'DF64 Gen 2', nombre: 'Turin DF64 Gen 2', marca: 'Turin', tipo: 'electrico', unidad: 'dial', fmt: 'int',
      min: 0, max: 90, paso: 1, minUm: 200, confianza: 'baja',
      rangos: { turco: null, espresso: [4, 20], aeropress: [19, 40], pourover: [30, 53], filtro: [50, 70], prensa: [60, 90] },
      nota: 'Dial sin pasos de 0 a 90. El cero cambia de una unidad a otra: búscalo con las muelas rozando y calibra con "Mi ajuste".'
    },
    {
      id: 'mignon-specialita', abrev: 'Mignon Specialità', nombre: 'Eureka Mignon Specialità', marca: 'Eureka', tipo: 'electrico', unidad: 'marcas', fmt: 'dec',
      min: 0, max: 30, paso: 0.5, minUm: 100, confianza: 'baja',
      rangos: { turco: [0, 1.5], espresso: [1.5, 3.5], aeropress: null, pourover: null, filtro: null, prensa: null },
      nota: 'Ajuste micrométrico sin pasos: cuenta las marcas que giras desde el cero (muelas rozando). Pensado para espresso; para filtro hay que abrir una o dos vueltas completas y no hay tabla fiable de marcas.'
    },
    {
      id: 'mignon-zero', abrev: 'Mignon Zero', nombre: 'Eureka Mignon Zero', marca: 'Eureka', tipo: 'electrico', unidad: 'marcas', fmt: 'dec',
      min: 0, max: 30, paso: 0.5, minUm: 100, confianza: 'baja',
      rangos: { turco: [0, 1.5], espresso: [1.5, 3.5], aeropress: null, pourover: null, filtro: null, prensa: null },
      nota: 'Ajuste sin pasos, optimizado para espresso de dosis única. Cuenta marcas desde el cero; para pasar a filtro el fabricante indica una o dos vueltas completas más grueso.'
    },
    {
      id: 'lagom-mini', abrev: 'Lagom Mini', nombre: 'Option-O Lagom Mini', marca: 'Option-O', tipo: 'electrico', unidad: 'marcas', fmt: 'int',
      min: 0, max: 140, paso: 1, minUm: 100, confianza: 'media',
      rangos: { turco: [6, 18], espresso: [18, 38], aeropress: [36, 60], pourover: [45, 70], filtro: [65, 90], prensa: [90, 130] },
      nota: 'Ajuste sin pasos: cuenta los puntos del dial desde el cero (muelas rozando). Tabla para las muelas Moonshine de serie; usa los adhesivos para marcar tus ajustes.'
    },
    {
      id: 'breville', abrev: 'Breville Pro', nombre: 'Breville Smart Grinder Pro', marca: 'Breville', tipo: 'electrico', unidad: 'posición', fmt: 'int',
      min: 1, max: 60, paso: 1, minUm: 200, confianza: 'baja',
      puntos: [[250, 8], [350, 18], [450, 26], [550, 32], [700, 38], [850, 45], [1000, 53]],
      nota: 'Posiciones 1 a 60 (el anillo exterior). Mantén el ajuste interno de fábrica.'
    },
    {
      id: 'generico', abrev: 'Molino genérico', nombre: 'Otro molino (escala 1 a 10)', marca: 'Genérico', tipo: 'otro', unidad: 'escala', fmt: 'dec',
      min: 1, max: 10, paso: 0.5, minUm: 150, confianza: 'baja',
      puntos: [[250, 1], [350, 2], [450, 3.5], [550, 4.5], [700, 6], [850, 7.5], [1000, 9]],
      nota: 'Escala genérica: 1 es muy fino y 10 muy grueso. Calibra con tu molino y usa "Mi ajuste" en Equipo.'
    }
  ];

  /* Deriva la tabla de interpolación de los rangos reales: centro del rango ↔ centro de la categoría */
  C.GRINDERS.forEach((g) => {
    if (!g.rangos) return;
    g.puntos = C.GRIND_CATS.filter((c) => g.rangos[c.id]).map((c) => [c.um, (g.rangos[c.id][0] + g.rangos[c.id][1]) / 2]);
  });

  /* ---------- Métodos de extracción ----------
     dosis: mínimo, máximo, paso y valor por defecto en gramos de café. */
  C.METHODS = [
    {
      id: 'v60', cat: 'pourover', nombre: 'Hario V60', tag: 'V60', familia: 'Filtro', desc: 'Taza limpia y brillante. Tú controlas el vertido.',
      dosis: { def: 15, min: 6, max: 35, paso: 1, presets: [12, 15, 20, 30] },
      aguaLabel: 'Agua', equipo: 'V60, filtro de papel, balanza, jarra de cuello de ganso'
    },
    {
      id: 'kalita', cat: 'pourover', nombre: 'Kalita Wave', tag: 'Kalita', familia: 'Filtro', desc: 'Fondo plano: más parejo y perdona errores de vertido.',
      dosis: { def: 20, min: 8, max: 35, paso: 1, presets: [15, 20, 30] },
      aguaLabel: 'Agua', equipo: 'Kalita Wave 155 o 185, filtro de papel, balanza'
    },
    {
      id: 'chemex', cat: 'filtro', nombre: 'Chemex', tag: 'Chemex', familia: 'Filtro', desc: 'Filtro grueso: taza muy limpia y de cuerpo ligero.',
      dosis: { def: 30, min: 15, max: 70, paso: 1, presets: [20, 30, 42, 56] },
      aguaLabel: 'Agua', equipo: 'Chemex, filtro Chemex, balanza'
    },
    {
      id: 'aeropress', cat: 'aeropress', nombre: 'AeroPress', tag: 'AeroPress', familia: 'Inmersión + presión', desc: 'Rápida, versátil y difícil de arruinar.',
      dosis: { def: 15, min: 8, max: 30, paso: 1, presets: [11, 15, 18] },
      aguaLabel: 'Agua', equipo: 'AeroPress, filtro de papel, balanza'
    },
    {
      id: 'french', cat: 'prensa', nombre: 'Prensa francesa', tag: 'Prensa', familia: 'Inmersión', desc: 'Cuerpo pleno y sabor redondo. Muy fácil.',
      dosis: { def: 30, min: 10, max: 70, paso: 1, presets: [15, 30, 45, 60] },
      aguaLabel: 'Agua', equipo: 'Prensa francesa, balanza'
    },
    {
      id: 'clever', cat: 'pourover', nombre: 'Clever Dripper', tag: 'Clever', familia: 'Inmersión + filtro', desc: 'Infusión completa y drenaje limpio, sin técnica de vertido.',
      dosis: { def: 20, min: 8, max: 40, paso: 1, presets: [15, 20, 25] },
      aguaLabel: 'Agua', equipo: 'Clever Dripper, filtro de papel, balanza'
    },
    {
      id: 'switch', cat: 'pourover', nombre: 'Hario Switch', tag: 'Switch', familia: 'Inmersión + filtro', desc: 'V60 con válvula: combina vertidos e inmersión en la misma preparación.',
      dosis: { def: 20, min: 8, max: 40, paso: 1, presets: [15, 20, 25] },
      aguaLabel: 'Agua', equipo: 'Hario Switch 02, filtro V60, balanza, hervidor'
    },
    {
      id: 'moka', cat: 'aeropress', nombre: 'Moka italiana', tag: 'Moka', familia: 'Presión de vapor', desc: 'Café intenso estilo espresso casero, sin máquina.',
      dosis: { def: 15, min: 5, max: 40, paso: 1, presets: [7, 15, 22, 30] },
      aguaLabel: 'Agua en la base', equipo: 'Moka (ajusta el café al tamaño de tu cafetera)'
    },
    {
      id: 'espresso', cat: 'espresso', nombre: 'Espresso', tag: 'Espresso', familia: 'Presión', desc: 'Concentrado e intenso. Requiere máquina.',
      dosis: { def: 18, min: 7, max: 25, paso: 0.5, presets: [16, 18, 20] },
      aguaLabel: 'Salida en taza', equipo: 'Máquina de espresso, balanza de precisión, portafiltro'
    },
    {
      id: 'coldbrew', cat: 'prensa', nombre: 'Cold brew', tag: 'Cold brew', familia: 'Inmersión en frío', desc: 'Suave, dulce y baja en acidez. Se prepara con horas de anticipación.',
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

  /* grind: cuánto se desplaza la molienda (tueste claro = más fina). La temperatura NO está aquí:
     depende del café completo (proceso, tueste, perfil y origen); ver C.tempPerfil en engine.js. */
  C.ROASTS = {
    claro: { nombre: 'Claro', grind: -0.03 },
    medio: { nombre: 'Medio', grind: 0 },
    oscuro: { nombre: 'Oscuro', grind: 0.05 }
  };

  /* Proceso del café (los naturales y fermentados se extraen con más facilidad y piden agua más fría) */
  C.PROCESOS = [
    { id: 'lavado', nombre: 'Lavado' },
    { id: 'honey', nombre: 'Honey' },
    { id: 'natural', nombre: 'Natural' },
    { id: 'anaerobico', nombre: 'Anaeróbico' }
  ];

  /* ---------- Patrones de vertido (vistos desde arriba del V60) ----------
     Cada paso de vertido, giro o remoción lleva uno; patron.js los dibuja y los anima con el cronómetro. */
  C.PATRONES = {
    bloom: { nombre: 'Espiral lenta', desc: 'Moja todo el café, sin tocar las paredes' },
    espiral: { nombre: 'Espiral', desc: 'Del centro al borde y de vuelta, sin tocar las paredes' },
    centro: { nombre: 'Chorro al centro', desc: 'Suave y centrado, sin girar el V60' },
    pulso: { nombre: 'Pulso fino', desc: 'Del centro al borde y de vuelta al centro' },
    giro: { nombre: 'Giro del V60', desc: 'Giro suave para nivelar la cama, sin tocar el filtro' },
    remover: { nombre: 'Remover', desc: 'Remueve suave en el centro' }
  };
  /* Qué patrones valen para cada tipo de paso, y en qué métodos se muestran (goteadores vistos desde arriba) */
  C.PATRON_KIND = { pour: ['bloom', 'espiral', 'centro', 'pulso'], swirl: ['giro'], stir: ['remover'] };
  C.PATRON_METODOS = ['v60', 'kalita', 'chemex', 'switch'];

  /* Brújula del café: diagnóstico sensorial de la taza y hacia dónde corregir */
  C.DIAGS = [
    { id: 'equilibrado', nombre: 'Equilibrado / Dulce', sub: 'Así está bien' },
    { id: 'sub', nombre: 'Ácido / Aguado', sub: 'Sub-extraído' },
    { id: 'sobre', nombre: 'Amargo / Seco', sub: 'Sobre-extraído' },
    { id: 'debil', nombre: 'Muy débil', sub: 'Le falta cuerpo' },
    { id: 'intenso', nombre: 'Muy intenso', sub: 'Pesado o saturado' }
  ];

  C.ACCENTS = ['#6B4FBB', '#A85F00', '#C93A52', '#17786A', '#5E7A14', '#8E2A5B', '#2F6FA8', '#7A5A3A'];
  C.ACCENTS_DARK = ['#AE98EE', '#E9A64B', '#F27C8F', '#5CC7B3', '#B5D457', '#E07AAE', '#7FB6E6', '#C9A47E'];

  /* ---------- Constructores de pasos ----------
     to = fracción acumulada del agua total (0 a 1). t y dur en segundos. */
  const pour = (t, to, dur, text, pat) => {
    const st = { kind: 'pour', t, to, dur, text: text || '' };
    if (pat) st.pat = pat;
    return st;
  };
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
    hedrick: { txt: 'Lance Hedrick · técnica 1-2-1 (recopilada por LAMOSE)', url: 'https://www.lamose.com/blogs/recipes/lance-hedricks-pour-over-masterclass-v60-technique' },
    kasuyaSwitch: { txt: 'Tetsu Kasuya · "Devil\'s Recipe" para Hario Switch (vía Outpost Coffee)', url: 'https://outpostcoffee.com/blogs/brew-at-home/tetsu-kasuyas-hario-switch-recipe-for-perfect-coffee' },
    gagne: { txt: 'Jonathan Gagné · Reaching fuller flavor profiles with the AeroPress (Coffee ad Astra)', url: 'https://coffeeadastra.com/2021/09/07/reaching-fuller-flavor-profiles-with-the-aeropress/' },
    chronSwitch: { txt: 'The Coffee Chronicler · Hario Switch (50 % abierto, 50 % cerrado)', url: 'https://coffeechronicler.com/hario-switch/' },
    wendelboe: { txt: 'Tim Wendelboe · AeroPress brewing guide', url: 'https://timwendelboe.no/brewing-guides/aeropress/' },
    hotBloom: { txt: 'Seattle Coffee Gear · Hot-blooming cold brew', url: 'https://www.seattlecoffeegear.com/blogs/scg-blog/hot-blooming-cold-brew' },
    coldTonic: { txt: 'Proporción habitual de cold brew tonic (1 de concentrado por 2,5 de tónica)', url: 'https://www.gimmesomeoven.com/cold-brew-tonic/' },
    espTonic: { txt: 'Proporción habitual de espresso tonic (1 de espresso por 3 de tónica)', url: 'https://blog.pactcoffee.com/blog/espresso-tonic' },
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
        pour(0, 0.12, 15, 'Bloom: moja todo el café', 'bloom'),
        swirl(15, 'Gira el V60 o remueve para empapar todos los grumos'),
        pour(45, 0.6, 30, 'Primer vertido: sube con chorro suave, sin tocar las paredes', 'espiral'),
        pour(75, 1, 30, 'Segundo vertido hasta el total', 'espiral'),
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
        pour(0, 0.2, 10, 'Bloom: moja todo el café', 'bloom'),
        swirl(10, 'Giro suave del V60 hasta que no queden grumos'),
        pour(45, 0.4, 15, 'Vertido en chorro fino, del centro hacia afuera', 'pulso'),
        pour(70, 0.6, 10, 'Segundo pulso', 'pulso'),
        pour(90, 0.8, 10, 'Tercer pulso', 'pulso'),
        pour(110, 1, 10, 'Último pulso hasta el total', 'pulso'),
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
        pour(0, 0.2, 15, 'Primer vertido', 'centro'),
        pour(45, 0.4, 15, 'Segundo vertido', 'centro'),
        pour(90, 0.6, 15, 'Tercer vertido', 'centro'),
        pour(135, 0.8, 15, 'Cuarto vertido', 'centro'),
        pour(180, 1, 15, 'Quinto vertido hasta el total', 'centro'),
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
        pour(0, 0.1667, 15, 'Primer vertido (chico)', 'centro'),
        pour(45, 0.4, 15, 'Segundo vertido (más grande)', 'centro'),
        pour(90, 0.6, 15, 'Tercer vertido', 'centro'),
        pour(135, 0.8, 15, 'Cuarto vertido', 'centro'),
        pour(180, 1, 15, 'Quinto vertido hasta el total', 'centro'),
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
        pour(0, 0.2333, 15, 'Primer vertido (grande)', 'centro'),
        pour(45, 0.4, 15, 'Segundo vertido (más chico)', 'centro'),
        pour(90, 0.6, 15, 'Tercer vertido', 'centro'),
        pour(135, 0.8, 15, 'Cuarto vertido', 'centro'),
        pour(180, 1, 15, 'Quinto vertido hasta el total', 'centro'),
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
        pour(0, 0.1875, 15, 'Bloom: unas 3 veces el peso del café', 'bloom'),
        stir(15, 'Remueve o gira para mojar parejo'),
        pour(40, 1, 70, 'Vertido lento y constante, del centro hacia afuera', 'espiral'),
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
        pour(0, 0.2, 10, 'Bloom: espiral lenta, sin mover el V60', 'bloom'),
        pour(40, 0.6, 20, 'Primer vertido, chorro fino y centrado', 'centro'),
        pour(80, 1, 20, 'Segundo vertido hasta el total', 'centro'),
        swirl(105, 'Giro suave final: suma extracción y cuerpo'),
        end(165, 'El drenaje termina entre 2:40 y 3:00')
      ],
      tips: ['Es una receta rápida: si sale agua pasada o ácida, ajusta primero la molienda.'],
      fuente: { txt: 'Adaptación propia de tu bitácora original', url: '' }
    },

    {
      id: 'v60-hedrick-121', metodo: 'v60', nombre: 'V60 1-2-1', autor: 'Lance Hedrick', tipo: 'Receta publicada', popular: true,
      desc: 'Bloom corto e intenso y tres vertidos chico-grande-chico. Molienda algo más gruesa que lo habitual.',
      dosis: 20, ratio: 15, temp: 94, grind: 600, fin: 170,
      steps: [
        pour(0, 0.1333, 10, 'Bloom: el doble del peso del café', 'bloom'),
        stir(10, 'Remueve 3 a 5 veces y gira el V60 para empapar todo'),
        pour(45, 0.4, 30, 'Primer vertido en espiral constante', 'espiral'),
        pour(75, 0.8667, 45, 'Segundo vertido, el más grande: espera a ver la cama y sube en espiral', 'espiral'),
        pour(120, 1, 15, 'Vertido final al centro para aplanar la cama', 'centro'),
        end(170, 'El drenaje termina entre 2:45 y 3:00')
      ],
      tips: ['El vertido del medio es el más grande: de ahí el nombre 1-2-1.', 'Tueste claro: 95 a 96 °C. Medio: 93 a 94 °C. Oscuro: 91 a 93 °C.', 'Si queda astringente, muele más grueso o baja 1 a 2 °C.'],
      fuente: SRC.hedrick
    },
    {
      id: 'v60-japones-helado', metodo: 'v60', nombre: 'V60 japonés helado', autor: 'Técnica japonesa', tipo: 'Técnica clásica', popular: true,
      desc: 'Café de filtro preparado directo sobre hielo: el 40 % del agua de la receta va como hielo en la jarra.',
      dosis: 20, ratio: 15, hielo: 0.4, temp: 95, grind: 500, fin: 150,
      steps: [
        pour(0, 0.25, 10, 'Bloom: moja todo el café', 'bloom'),
        swirl(10, 'Gira el V60 para empapar todos los grumos'),
        pour(45, 0.6, 20, 'Vertido en espiral', 'espiral'),
        pour(75, 1, 20, 'Hasta el total de agua caliente', 'espiral'),
        swirl(100, 'Giro suave final para aplanar la cama'),
        end(150, 'Drena sobre el hielo: revuelve hasta que se derrita casi todo')
      ],
      tips: ['El hielo es parte del agua de la receta, por eso el café caliente sale más concentrado.', 'Muele un poco más fino que en tu V60 caliente: hay menos agua para extraer.'],
      fuente: { txt: 'Técnica japonesa de café helado (flash brew), proporciones habituales', url: '' }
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
      dosis: 11, ratio: 200 / 11, temp: 100, grind: 450, fin: 150,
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
      dosis: 15, ratio: 15, temp: 88, grind: 450, fin: 120,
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

    {
      id: 'aeropress-gagne', metodo: 'aeropress', nombre: 'AeroPress de 10 minutos', autor: 'Jonathan Gagné', tipo: 'Receta publicada', popular: true,
      desc: 'Inmersión larga a 100 °C con filtro seco: taza con cuerpo y sabor muy completo.',
      dosis: 18, ratio: 260 / 18, temp: 100, grind: 400, fin: 615,
      steps: [
        pour(0, 1, 20, 'Llena la cámara (filtro de papel SECO, sin enjuagar)'),
        stir(20, 'Remueve de adelante hacia atrás desde el fondo, no en círculos'),
        wait(35, 'Pon el émbolo unos milímetros, saca la AeroPress de la balanza y gírala para nivelar la cama'),
        swirl(300, 'Gira la AeroPress con decisión'),
        press(540, 75, 'Presiona suave: suele tardar algo más de un minuto'),
        end(615, 'Lista: sabor completo, con cuerpo de café de filtro')
      ],
      tips: ['Gagné usa una tapa Fellow Prismo para que gotee menos; con la tapa normal también funciona.', 'Pon un poco más de agua de la indicada: algo gotea durante la inmersión.'],
      fuente: SRC.gagne
    },
    {
      id: 'aeropress-wendelboe', metodo: 'aeropress', nombre: 'AeroPress para tueste claro', autor: 'Tim Wendelboe', tipo: 'Receta publicada', popular: true,
      desc: 'La receta de la cafetería de Tim Wendelboe en Oslo: agua hirviendo, 1 minuto de reposo y dos tandas de remezón.',
      dosis: 14, ratio: 200 / 14, temp: 100, grind: 450, fin: 120,
      steps: [
        pour(0, 1, 10, 'Agua hirviendo sobre el café (filtro de papel enjuagado)'),
        stir(10, 'Remueve 3 veces'),
        wait(20, 'Pon el émbolo encima para que no gotee y deja reposar'),
        stir(80, 'Saca el émbolo y remueve 3 veces de adelante hacia atrás'),
        press(90, 30, 'Presiona con el peso del cuerpo, sin forzar'),
        end(120, 'Taza limpia, estilo café de filtro')
      ],
      tips: ['Pensada para cafés de tueste claro: no bajes la temperatura.', 'Si queda ácida, muele un poco más fino.'],
      fuente: SRC.wendelboe
    },
    {
      id: 'aeropress-faux-espresso', metodo: 'aeropress', nombre: 'AeroPress "faux espresso"', autor: 'Tim Wendelboe', tipo: 'Receta publicada', popular: true,
      desc: 'Concentrado corto e intenso tipo moka: mucho café, poca agua hirviendo y prensado inmediato.',
      dosis: 20, ratio: 6, temp: 100, grind: 350, fin: 50,
      steps: [
        pour(0, 1, 10, 'Agua hirviendo sobre el café (filtro enjuagado)'),
        stir(10, 'Tres remezones enérgicos'),
        press(20, 30, 'Presiona con el peso del cuerpo'),
        end(50, 'Concentrado listo: solo, con leche o sobre tónica')
      ],
      tips: ['Wendelboe indica 100 a 150 g de agua; con 120 g queda un concentrado equilibrado.', 'No es espresso real (no hay 9 bares), pero funciona muy bien con leche.'],
      fuente: SRC.wendelboe
    },
    {
      id: 'aeropress-tonic', metodo: 'aeropress', nombre: 'AeroPress tonic con cítricos', autor: 'Técnica de café con tónica', tipo: 'Bebida fría', popular: false,
      desc: 'El concentrado "faux espresso" servido sobre tónica fría, hielo y un twist de naranja o limón.',
      dosis: 20, ratio: 6, temp: 100, grind: 350, fin: 50, tonica: { base: null, factor: 2.5 },
      steps: [
        pour(0, 1, 10, 'Agua hirviendo sobre el café'),
        stir(10, 'Tres remezones enérgicos'),
        press(20, 30, 'Presiona sobre una jarrita, no sobre la tónica'),
        end(50, 'Vierte el concentrado lento sobre la tónica con hielo y agrega el cítrico')
      ],
      tips: ['Tónica bien fría y vaso lleno de hielo: así no pierde el gas.', 'Cafés frutales o florales (naturales, etíopes) combinan mejor con la tónica.'],
      fuente: SRC.espTonic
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

    /* ===== Hario Switch ===== */
    {
      id: 'switch-kasuya-devil', metodo: 'switch', nombre: 'Híbrido Devil / God', autor: 'Tetsu Kasuya', tipo: 'Receta publicada', popular: true,
      desc: 'Dos vertidos calientes con la válvula abierta e inmersión a 70 °C con la válvula cerrada.',
      dosis: 20, ratio: 14, temp: 93, grind: 500, fin: 180,
      steps: [
        pour(0, 0.2143, 10, 'Switch ABIERTO: primer vertido, moja todo parejo'),
        pour(30, 0.4286, 10, 'Switch abierto: segundo vertido igual al primero'),
        wait(60, 'Mientras drena, agrega agua fría al hervidor hasta bajar a 70 °C'),
        pour(75, 1, 15, 'CIERRA el Switch y vierte el resto con el agua a 70 °C'),
        wait(120, 'ABRE el Switch y deja drenar'),
        end(180, 'Todo el proceso debería tomar cerca de 3:00')
      ],
      tips: ['Los dos primeros vertidos van a 90 a 95 °C; la inmersión, a 70 °C.', 'Muele un poco más fino que para un V60 normal y ajusta para terminar cerca de 3:00.'],
      fuente: SRC.kasuyaSwitch
    },
    {
      id: 'switch-chronicler-5050', metodo: 'switch', nombre: 'Switch 50/50', autor: 'The Coffee Chronicler', tipo: 'Receta publicada', popular: true,
      desc: 'Mitad del agua como pour-over con la válvula abierta y mitad en inmersión con la válvula cerrada.',
      dosis: 20, ratio: 16, temp: 95, grind: 550, fin: 180,
      steps: [
        pour(0, 0.5, 15, 'Switch ABIERTO: vierte la mitad del agua'),
        pour(45, 1, 15, 'CIERRA el Switch y vierte la otra mitad'),
        wait(120, 'ABRE el Switch y deja drenar'),
        end(180, 'Termina entre 2:45 y 3:15')
      ],
      tips: ['Versión dulce: cierra el Switch a los 0:25 en vez de 0:45; baja la acidez y sube el dulzor.', 'Con molino básico usa 1:15; con uno más parejo, 1:16 o 1:17.', 'La fuente no indica temperatura: partimos en 95 °C.'],
      fuente: SRC.chronSwitch
    },
    {
      id: 'switch-helado', metodo: 'switch', nombre: 'Switch helado', autor: 'Adaptación helada', tipo: 'Técnica', popular: false,
      desc: 'El Switch 50/50 preparado sobre hielo: 60 % de agua caliente y 40 % de hielo en la jarra.',
      dosis: 20, ratio: 15, hielo: 0.4, temp: 96, grind: 500, fin: 150,
      steps: [
        pour(0, 0.5, 15, 'Switch ABIERTO: vierte la mitad del agua caliente'),
        pour(45, 1, 15, 'CIERRA el Switch y vierte el resto del agua caliente'),
        wait(105, 'ABRE el Switch: drena directo sobre el hielo'),
        end(150, 'Revuelve hasta que se derrita casi todo el hielo')
      ],
      tips: ['El hielo es parte del agua de la receta: por eso el café caliente sale concentrado.', 'Muele un poco más fino que en caliente: hay menos agua para extraer.'],
      fuente: { txt: 'Técnica japonesa de café helado aplicada al Switch 50/50 de The Coffee Chronicler', url: '' }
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
        end(210, 'Corte en frío: pasa la base bajo el chorro de agua fría para detener la extracción y sirve')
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
      id: 'espresso-tonic', metodo: 'espresso', nombre: 'Espresso tonic con cítricos', autor: 'Técnica de café con tónica', tipo: 'Bebida fría', popular: true,
      desc: 'Un doble 1:2 vertido lento sobre tres partes de tónica fría, hielo y cáscara de limón o naranja.',
      dosis: 18, ratio: 2, temp: 93, grind: 250, fin: 28, tonica: { base: null, factor: 3 },
      steps: [
        wait(0, 'Prepara el vaso con hielo y la tónica fría. Pon la taza del espresso sobre la balanza', 5),
        pour(5, 1, 23, 'Extrae el espresso'),
        end(28, 'Vierte el espresso lento sobre la tónica y termina con la cáscara del cítrico')
      ],
      tips: ['Las proporciones habituales van de 1:2 a 1:4 de espresso por tónica; 1:3 es el punto de partida.', 'Pasa la cáscara del cítrico por el borde del vaso antes de servir.'],
      fuente: SRC.espTonic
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
      id: 'cold-listo', metodo: 'coldbrew', nombre: 'Cold brew clásico', autor: 'Receta base', tipo: 'Receta clásica', popular: true,
      desc: 'Relación 1:13, 16 horas en el refrigerador. Se sirve directo con hielo.',
      dosis: 75, ratio: 13, temp: null, grind: 1000, fin: 16 * 3600, long: true,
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
      id: 'cold-hot-bloom', metodo: 'coldbrew', nombre: 'Cold brew con hot bloom', autor: 'Técnica de hot bloom', tipo: 'Técnica', popular: false,
      desc: 'Un bloom corto con agua recién hervida antes del agua fría: conserva más acidez y aromáticos.',
      dosis: 50, ratio: 15, temp: null, grind: 1000, fin: 16 * 3600, long: true,
      steps: [
        pour(0, 0.0667, 10, 'Bloom con agua recién hervida: el mismo peso que el café'),
        wait(10, 'Deja que desgasifique un minuto', 0),
        pour(70, 1, 30, 'Completa con el agua fría'),
        stir(100, 'Remueve para mojar todo y tapa'),
        wait(120, 'Al refrigerador', 0),
        end(16 * 3600, 'Filtra después de 16 horas (12 a 18 según el tueste)')
      ],
      tips: ['Ideal para tuestes claros y cafés muy frescos: realza la acidez.', 'El agua caliente del bloom cuenta dentro del agua total.'],
      fuente: SRC.hotBloom
    },
    {
      id: 'cold-tonic', metodo: 'coldbrew', nombre: 'Cold brew tonic clásico', autor: 'Técnica de café con tónica', tipo: 'Bebida fría', popular: true,
      desc: 'Concentrado 1:7 de 18 horas servido sobre tónica fría, hielo y una rodaja de naranja.',
      dosis: 100, ratio: 7, temp: null, grind: 1000, fin: 18 * 3600, long: true, tonica: { base: 60, factor: 2.5 },
      steps: [
        pour(0, 1, 60, 'Vierte el agua fría sobre el café'),
        stir(60, 'Remueve hasta mojar todo el café y tapa'),
        wait(90, 'Al refrigerador', 0),
        end(18 * 3600, 'Filtra el concentrado. Para servir: hielo, tónica y el concentrado encima')
      ],
      tips: ['Por vaso: 60 ml de concentrado sobre 150 ml de tónica (1:2,5). Ajusta a tu gusto.', 'El concentrado dura 7 a 10 días tapado en el refrigerador.'],
      fuente: SRC.coldTonic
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

  /* ---------- Biblioteca oficial: perfil en taza e ideal para ---------- */
  const NOTAS = {
    'v60-hoffmann-ultimate': ['Limpia, dulce y con buena claridad de acidez.', 'Tu V60 diaria de 2 tazas; cafés lavados de tueste claro a medio.'],
    'v60-hoffmann-1taza': ['Balanceada y dulce, sin astringencia aunque sea poca dosis.', 'Una taza individual (15 g) sin perder extracción.'],
    'v60-46-clasico': ['Dulzor parejo y acidez controlada; cuerpo medio.', 'Aprender a ajustar acidez y cuerpo cambiando solo los vertidos.'],
    'v60-46-dulce': ['Más dulce y redonda, acidez suave.', 'Cafés muy ácidos o etíopes brillantes.'],
    'v60-46-brillante': ['Acidez más viva y notas más nítidas.', 'Cafés planos o de tueste medio que necesitan chispa.'],
    'v60-rao': ['Extracción pareja, taza limpia y dulce.', 'Quien busca repetibilidad con vertido continuo.'],
    'v60-dos-vertidos': ['Sencilla y equilibrada.', 'Mañanas apuradas: pocos pasos.'],
    'v60-hedrick-121': ['Cuerpo medio-alto, dulzor marcado y poca astringencia.', 'Molinos de casa con muchos finos; cafés de tueste claro.'],
    'v60-japones-helado': ['Aromática y brillante, conserva las notas del filtro en frío.', 'Días de calor con cafés frutales o florales.'],
    'kalita-base': ['Pareja y dulce, muy repetible.', 'Quien recién empieza con filtrados.'],
    'chemex-clasica': ['Muy limpia, cuerpo ligero y notas nítidas.', 'Compartir: 2 a 4 tazas; cafés lavados delicados.'],
    'aeropress-hoffmann': ['Dulce, con cuerpo y sin amargor.', 'Tu AeroPress de todos los días; perdona errores.'],
    'aeropress-invertida': ['Con cuerpo y redonda.', 'Tuestes medios a oscuros, temperatura más baja.'],
    'aeropress-gagne': ['Sabor completo y profundo, con cuerpo de filtro.', 'Cafés de tueste claro difíciles de extraer.'],
    'aeropress-wendelboe': ['Limpia y brillante, estilo café de filtro.', 'Cafés nórdicos de tueste claro.'],
    'aeropress-faux-espresso': ['Intensa y concentrada, con cuerpo.', 'Bebidas con leche o tónica sin máquina de espresso.'],
    'aeropress-tonic': ['Refrescante, amargo-dulce y efervescente.', 'Tardes de calor; cafés naturales o etíopes.'],
    'french-hoffmann': ['Con cuerpo pero sin sedimento ni barro.', 'Prensa francesa limpia, sin técnica de vertido.'],
    'french-clasica': ['Cuerpo pleno y textura aceitosa.', 'Tuestes medios a oscuros, sabor clásico.'],
    'clever-base': ['Inmersión dulce con final limpio por el papel.', 'Resultados repetibles sin hervidor de cuello de ganso.'],
    'switch-kasuya-devil': ['Dulzor alto, acidez suave y cuerpo sedoso.', 'Cafés de tueste claro que salen ácidos en V60.'],
    'switch-chronicler-5050': ['Claridad de pour-over con dulzor de inmersión.', 'Quien quiere un híbrido simple y repetible.'],
    'switch-helado': ['Fresca, dulce y aromática.', 'Café helado de especialidad en 3 minutos.'],
    'moka-base': ['Intensa y con cuerpo, sin sabor a quemado.', 'Café fuerte casero o base para bebidas con leche.'],
    'espresso-clasico': ['Balance entre dulzor, acidez y cuerpo.', 'Punto de partida para calibrar cualquier café.'],
    'espresso-ristretto': ['Corto, dulce y denso.', 'Cafés de tueste medio-oscuro o bebidas con leche.'],
    'espresso-lungo': ['Más ligero y aromático, algo más amargo.', 'Tuestes claros que piden más extracción.'],
    'espresso-tonic': ['Efervescente, cítrico y amargo-dulce.', 'Aperitivo de verano; cafés frutales.'],
    'cold-listo': ['Suave, dulce y de baja acidez.', 'Tener café frío listo toda la semana.'],
    'cold-hot-bloom': ['Más aromático y con algo más de acidez que el cold brew tradicional.', 'Tuestes claros y cafés muy frescos.'],
    'cold-tonic': ['Refrescante, amargo-dulce y con burbujas.', 'Servir varios vasos a partir de un solo concentrado.'],
    'cold-concentrado': ['Concentrado, chocolatoso y suave.', 'Diluir con leche, agua o hielo a gusto.'],
    'cold-starbucks': ['Suave y fácil de tomar.', 'Quien tiene la jarra con filtro de Starbucks.']
  };
  /* Rango de café (g) que tiene sentido para cada receta oficial: más allá, el lecho se vuelve demasiado hondo
     (filtros), no cabe en la cámara (AeroPress, canasta, moka) o la receta pierde su razón de ser (una taza).
     Sin entrada aquí, vale el rango del método (C.METHODS[].dosis). */
  const DOSIS_REC = {
    'v60-hoffmann-ultimate': [10, 35], 'v60-hoffmann-1taza': [10, 22], 'v60-46-clasico': [10, 30], 'v60-46-dulce': [10, 30],
    'v60-46-brillante': [10, 30], 'v60-rao': [12, 30], 'v60-dos-vertidos': [10, 30], 'v60-hedrick-121': [12, 30], 'v60-japones-helado': [15, 30],
    'kalita-base': [10, 35], 'chemex-clasica': [20, 60],
    'aeropress-hoffmann': [10, 20], 'aeropress-invertida': [10, 20], 'aeropress-gagne': [10, 20], 'aeropress-wendelboe': [10, 18],
    'aeropress-faux-espresso': [14, 24], 'aeropress-tonic': [14, 24],
    'french-hoffmann': [20, 60], 'french-clasica': [15, 60], 'clever-base': [12, 30],
    'switch-kasuya-devil': [12, 28], 'switch-chronicler-5050': [12, 28], 'switch-helado': [15, 28],
    'espresso-clasico': [14, 22], 'espresso-tonic': [14, 22], 'espresso-ristretto': [14, 22], 'espresso-lungo': [14, 22],
    'cold-hot-bloom': [30, 120], 'cold-starbucks': [50, 90]
  };
  C.RECIPES.forEach((r) => {
    r.builtIn = true; /* biblioteca oficial: no se puede borrar, solo duplicar */
    if (NOTAS[r.id]) { r.perfil = NOTAS[r.id][0]; r.ideal = NOTAS[r.id][1]; }
    if (DOSIS_REC[r.id]) r.dosisRango = DOSIS_REC[r.id];
  });

  /* ---------- Cafés de ejemplo (los de tu bitácora original) ---------- */
  C.SEED_BEANS = [
    { id: 'seed-cheraka', nombre: 'Etiopía Limu Cheraka', tostador: 'Coffee Culture', detalle: 'Finca Limu · Oromía, Etiopía', notas: 'Lavanda · Nuez moscada · Limón', tueste: 'claro', fechaTueste: '', color: 0, foto: 'assets/cafes/cheraka.jpg' },
    { id: 'seed-limu', nombre: 'Etiopía Limu', tostador: 'Cafetriciclo', detalle: 'Región Oromo, Etiopía', notas: '', tueste: 'claro', fechaTueste: '', color: 1, foto: 'assets/cafes/limu.jpg' },
    { id: 'seed-tarrazu', nombre: 'Costa Rica Colibrí Tarrazú', tostador: 'Coffee Culture', detalle: 'Tarrazú, Tres Ríos · cosecha 2025', notas: 'Chocolate amargo · Caramelo · Pomelo', tueste: 'medio', fechaTueste: '', color: 2, foto: 'assets/cafes/tarrazu.jpg' },
    { id: 'seed-qawale', nombre: 'Guatemala Qawale', tostador: 'Obra Coffee Studio', detalle: 'Valparaíso', notas: 'Chocolate con leche · Caramelo · Berries deshidratados', tueste: 'medio', fechaTueste: '2026-10-01', color: 3, foto: 'assets/cafes/qawale.jpg' },
    { id: 'seed-huila', nombre: 'Colombia Huila', tostador: 'Obra Coffee Studio', detalle: 'Valparaíso', notas: 'Mandarina · Cocoa · Azúcar morena', tueste: 'medio', fechaTueste: '2026-10-01', color: 4, foto: 'assets/cafes/huila.jpg' },
    { id: 'seed-wineyeast', nombre: 'Colombia Wine Yeast', tostador: 'Café Local Villarrica', detalle: 'Productor Jairo Arcila', notas: 'Mora · Levadura de vino', tueste: 'medio', fechaTueste: '', color: 5, foto: 'assets/cafes/wineyeast.jpg', fermentado: true, proceso: 'anaerobico' }
  ];
})();
