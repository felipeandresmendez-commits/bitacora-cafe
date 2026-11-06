# Bitácora de Café

App web para preparar café: eliges **método**, **receta**, **molino** y **café**, y te calcula molienda, temperatura, vertidos y tiempos, con un temporizador guiado. Funciona sin internet y sin cuentas; todo se guarda en tu dispositivo.

## Qué incluye

- **9 métodos**: V60, Kalita Wave, Chemex, AeroPress, prensa francesa, Clever, moka, espresso y cold brew.
- **21 recetas populares** (Hoffmann, Kasuya 4:6, etc.) con su fuente, más tus propias recetas (editor de pasos incluido).
- **12 molinos** (Timemore C3S y S5 Pro, Comandante, 1Zpresso, Kingrinder, Hario, Baratza Encore, Fellow Ode, Wilfa, Niche, Breville y genérico). Cada receta se traduce a clics o posición de *tu* molino.
- **Calibración**: "Equipo → Mi ajuste" corrige todas las moliendas según lo que a ti te funciona.
- **Mis cafés**: tueste y fecha de tueste ajustan temperatura y molienda automáticamente.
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
js/store.js           guardado en localStorage
js/ui.js              hojas modales, avisos, gráfico
js/view-*.js          pantallas: Preparar, Recetas, Bitácora, Equipo
js/cronometro.js      modo preparación y registro
sw.js, manifest       modo offline e instalación
```

## Sobre la precisión

Temperaturas, relaciones y tiempos de las recetas vienen de fuentes públicas (adaptadas). Las **tablas de clics por molino son estimaciones**: las de confianza "razonable" (C3S, Comandante, Encore, Niche) son bastante cercanas; las "aproximadas" pueden desviarse varios clics. Por eso existe *Mi ajuste*: con tu primer café, corrígelo una vez y queda calibrado.

Si publicas una nueva versión, sube `VERSION` en `sw.js` para que los dispositivos se actualicen.
