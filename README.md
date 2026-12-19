# Bitácora de Café

App web para preparar café: eliges **método**, **receta**, **molino** y **café**, y te calcula molienda, temperatura, vertidos y tiempos, con un temporizador guiado. Funciona sin internet y sin cuentas; todo se guarda en tu dispositivo.

## Qué incluye

- **10 métodos**: V60, Kalita Wave, Chemex, AeroPress, prensa francesa, Clever, Hario Switch, moka, espresso y cold brew.
- **Biblioteca oficial de 33 recetas** (protegidas: se duplican, no se borran), cada una con su fuente, perfil en taza e "ideal para": Hoffmann, Kasuya 4:6 e híbrido Devil/God, Hedrick 1-2-1, Switch 50/50 de The Coffee Chronicler, AeroPress de Gagné y de Tim Wendelboe (filtro y "faux espresso"), cafés helados (V60 japonés, Switch helado), cold brew clásico y con hot bloom, y bebidas con tónica (cold brew tonic, espresso y AeroPress tonic con cítricos), más tus propias recetas (editor de pasos incluido).
- **22 molinos** (Timemore C2/C3/C3S, S3 y S5 Pro; Comandante C40 MK4 y con Red Clix; 1Zpresso JX-Pro, K-Ultra y ZP6 Special; Kingrinder K6; Hario Mini Mill/Skerton; Fellow Ode Gen 2 y Opus; Baratza Encore ESP y Encore clásico; Niche Zero; Turin DF64 Gen 2; Eureka Mignon Specialità y Zero; Option-O Lagom Mini; Wilfa; Breville y genérico). Cada receta se traduce a la unidad real de *tu* molino (clics, dial con décimas, vuelta.número.clic de 1Zpresso) y muestra el rango para ese método. En **Equipo** ves la guía de tu molino para cada método, de extra fino (ibrik) a prensa y cold brew.
- **Calibración**: "Equipo → Mi ajuste" corrige todas las moliendas según lo que a ti te funciona.
- **Cerebro barista** (Mis cafés): semáforo de frescura por fecha de tueste (muy fresco 0–5 días → bloom más largo; óptimo 6–30; +31 → molienda más fina y +1 °C), temperatura dinámica según el café, no un valor fijo (naturales y fermentados 88–91 °C, perfil chocolate/caramelo 92–93 °C, lavados claros etíopes 94–96 °C; sin café elegido, el agua hirviendo se templa a 95 °C) e inventario en gramos que se descuenta solo al registrar cada taza.
- **Métodos favoritos**: la fila de Preparar muestra solo los métodos que eliges, con tu favorito primero (marcado con estrella, por defecto Hario V60); el resto está detrás de "···". La app siempre abre en tu favorito y la selección se guarda.
- **Patrón de vertido**: cada paso de los goteadores (V60, Kalita, Chemex, Switch) indica cómo verter (espiral lenta, espiral, pulso fino, chorro al centro, giro del V60) y el cronómetro lo dibuja desde arriba, sincronizado con el reloj; con "Reducir movimiento" se muestra quieto con una flecha de dirección.
- **Brújula del café**: al registrar marcas "¿Cómo salió hoy?" (equilibrado, ácido/aguado, amargo/seco, muy débil, muy intenso) y la app guarda un consejo concreto en los clics de tu molino para la próxima taza con ese café y método.
- **Límites de dosis por receta**: cada receta tiene su rango de café (p. ej. V60 hasta 35 g) y, en V60, Kalita y Chemex, la molienda se ajusta sola si usas más o menos café que la receta.
- **Leer la bolsa con la cámara**: en «Nuevo café», una foto rellena nombre, origen, notas, tueste, proceso, fecha y peso. El OCR corre en tu teléfono (Tesseract.js autoalojado en `vendor/`), la foto no sale de él; la primera vez necesita conexión para preparar el lector.
- **Bebidas**: chai latte (clásico, concentrado, helado, dirty chai, de vainilla) y bebidas con jarabe de vainilla, con ingredientes escalados por vasos.
- **Regla de molienda**: «Mi ajuste» se mueve deslizando una regla horizontal con imán, además de los botones.
- **Guardado automático**: al terminar el temporizador la preparación queda en la bitácora; valorarla es opcional.
- **Modo preparación**: temporizador a pantalla completa, meta de balanza en vivo, avisos sonoros, pantalla encendida.
- **Bitácora**: valoración, sabor y notas; "Repetir" recarga la misma preparación; sugiere ajustes del molino.
- **Respaldo**: exporta/importa tus datos en un archivo JSON.

## Cómo abrirla

**En el computador:** abre `index.html` con doble clic. Funciona tal cual (sin servidor).

**En el teléfono** (para instalarla como app y usarla offline) necesita estar en una dirección `https://`. Lo más simple, gratis y sin programar:

1. Entra a <https://app.netlify.com/drop> y arrastra esta carpeta completa. Te da una dirección pública.
2. Ábrela en el teléfono: iPhone → botón compartir → *Agregar a pantalla de inicio*; Android → menú ⋮ → *Instalar app*.

(GitHub Pages o Cloudflare Pages sirven igual.) Cada dispositivo guarda sus propios datos: usa **Equipo → Descargar / Importar respaldo** para pasarlos.

Para probarla en local con servidor: `python3 -m http.server 5180` dentro de esta carpeta y abre <http://localhost:5180>.

## Estructura

```
index.html            estructura y carga de scripts
css/styles.css        estilos (tema claro/oscuro automático)
js/data.js            molinos, métodos, recetas, cafés de ejemplo  ← aquí agregas recetas o molinos
js/engine.js          cálculo de molienda, temperatura y pasos
js/schema.js          validación estricta de todo lo que se guarda
js/store.js           guardado en localStorage (y migración de datos)
tests/                pruebas: schema · catalog · brain · patron (node tests/*.test.js) · ui-375 y ui-prep (Chrome)
js/ui.js              hojas modales, avisos, gráfico
js/patron.js          patrones de vertido: geometría y dibujo animado del cronómetro
js/view-*.js          pantallas: Preparar, Recetas, Bitácora, Equipo
js/cronometro.js      modo preparación y registro
sw.js, manifest       modo offline e instalación
```

## Sobre la precisión

Temperaturas, relaciones y tiempos de las recetas vienen de fuentes públicas (adaptadas). Las **tablas de clics por molino son estimaciones**: las de confianza "razonable" (C3S, Comandante, Encore, Niche) son bastante cercanas; las "aproximadas" pueden desviarse varios clics. Por eso existe *Mi ajuste*: con tu primer café, corrígelo una vez y queda calibrado.

Si publicas una nueva versión, sube `VERSION` en `sw.js` para que los dispositivos se actualicen.
