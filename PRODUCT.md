# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Aficionados al café de especialidad en general (público abierto, no solo el autor) que preparan en casa con métodos manuales: V60, Kalita, Chemex, AeroPress, Hario Switch, prensa, Clever, moka, espresso y cold brew. Usan la app en el momento de preparar, de pie frente a la balanza y el hervidor, con una mano ocupada y a veces mojada, y luego para anotar cómo salió la taza.

## Product Purpose
Convertir una bolsa de café real y el molino real de cada persona en una receta exacta y guiada: molienda en la unidad de su molino (clics, dial, vuelta.número.clic), temperatura, gramos, vertidos y un cronómetro paso a paso. Después, registrar la taza y aprender de ella. Éxito: la persona prepara una buena taza sin calcular nada y cada taza siguiente sale mejor que la anterior.

## Positioning
Traduce cada receta a los clics o al dial de *tu* molino (22 molinos con rangos reales por método) y ajusta solo según *tu* bolsa: frescura por fecha de tueste, proceso (lavado, honey, natural, anaeróbico), tueste e inventario en gramos. La Brújula del café convierte "salió ácida" en un consejo concreto en clics para la próxima taza. Todo offline, sin cuentas, con los datos en el dispositivo.

## Operating Context
- Se usa principalmente **instalada como app** (PWA en modo standalone desde la pantalla de inicio, sin barra del navegador), en el teléfono, junto a la balanza.
- Ritual: elegir método, receta, molino y café → leer la ficha → cronómetro a pantalla completa (pantalla siempre encendida, avisos sonoros) → registrar la taza con diagnóstico sensorial.
- Funciona sin internet; cada dispositivo guarda sus propios datos y se respalda con un archivo JSON.

## Capabilities and Constraints
- PWA estática en JavaScript vanilla, sin build ni framework; persistencia en `localStorage`; offline con service worker (subir `VERSION` en `sw.js` en cada publicación).
- Biblioteca oficial de 33 recetas con fuente, perfil en taza e "ideal para"; protegidas (se duplican, no se borran). Recetas propias con editor de pasos.
- 10 métodos; 22 molinos con rangos reales por categoría de molienda; calibración personal ("Mi ajuste").
- Cerebro barista: semáforo de frescura, ajuste por proceso, inventario en gramos que se descuenta al registrar.
- Brújula del café: 5 diagnósticos ("¿Cómo salió hoy?") con consejo accionable.
- Reglas de producción en CLAUDE.md: validación estricta con `C.schema`, todo texto dinámico por `C.esc()`, mobile-first sin scroll horizontal a 375 px, áreas táctiles ≥ 44 × 44 px, verificación con linter y pruebas.
- Interfaz y contenido en español.

## Brand Commitments
Ninguno vinculante: el nombre actual ("Bitácora de Café") y el logotipo (cuadrado con una "B") están abiertos a replantearse si el rediseño lo pide.

## Evidence on Hand
- Fotos reales de seis cafés de ejemplo en `assets/cafes/` (bolsas de tostadores reales).
- Íconos de la app en `assets/` (SVG y PNG 180/192/512).
- Fuentes verificables de cada receta y de las tablas de molienda dentro de `js/data.js`.
- No hay testimonios, métricas de uso, prensa ni usuarios reales documentados: no inventarlos.

## Product Principles
1. **La taza manda**: cada pantalla sirve a preparar o a mejorar la próxima taza; lo demás estorba.
2. **Tu equipo, tu bolsa**: los números se expresan en la unidad real del molino y se ajustan al café concreto, nunca genéricos.
3. **Una mano, un vistazo**: legible a distancia de brazo, operable con un pulgar mojado, sin leer párrafos.
4. **Honestidad de datos**: fuentes verificables; lo estimado se marca como tal; nada inventado.
5. **Tuyo y offline**: sin cuentas, sin servidor, datos en el dispositivo.

## Accessibility & Inclusion
Áreas táctiles ≥ 44 × 44 px, contraste AA en claro y oscuro, `prefers-reduced-motion`, foco visible y estados que no dependen solo del color (p. ej. el semáforo de frescura lleva texto).
