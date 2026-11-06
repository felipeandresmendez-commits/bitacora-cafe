---
version: 1
slug: "css-styles-css"
primary_target: "css/styles.css"
related_targets: ["index.html","js/view-preparar.js","js/cronometro.js"]
---

# Superficie: la app completa (Preparar, Recetas, Bitácora, Equipo, hojas y cronómetro)

Modo: Operate. Construcción code-led (pantallas de app; sin comps).

Tarea: preparar una taza guiada con el teléfono junto a la balanza (una mano, a veces mojada), y registrar cómo salió. Uso principal: instalada como app (standalone).
Debe quedar intacto: toda la lógica JS, C.schema, la biblioteca de recetas, los textos fácticos (se pliegan, no se borran), ≥ 44 px táctiles, 0 scroll horizontal a 375 px, `C.esc` en todo lo pintado.
Se sentiría mal: tarjetas con bordes gruesos y etiquetas en mono por todas partes (el look anterior), párrafos a la vista, color decorativo, cualquier tipografía descargada.

## Direction contract

THESIS: Una app de cocina de precisión con la gramática de iOS: listas agrupadas, segmentados y hojas nativas; los números de la taza (molienda, gramos, °C, tiempo) mandan y el texto se repliega. Rechaza el panel-tablero de tarjetas con borde y etiquetas mono que es el default de la categoría.

OWN-WORLD: Claro: blanco puro #FFFFFF sobre fondo agrupado arena #F5F4F1, separadores 1 px #E6E3DD, tinta #1D1D1F, secundario #6E6A64. Oscuro: negro OLED #000000, superficies plomo #1C1C1E / #2C2C2E, separadores #38383A, tinta #F5F5F7. Un solo acento cobre-ámbar (#A65A22 claro —oscurecido desde #B4652A para contraste AA del texto blanco de la CTA— / #E39A5B oscuro) solo para selección, CTA y el anillo. Radios 22 px (grupos), 14 px (filas/controles), cápsula en botones. Sombras de 1–2 capas muy difusas. Barras superior e inferior translúcidas con backdrop-filter blur. Tipografía del sistema (SF Pro / SF Pro Rounded para cifras) con números tabulares.

STORY: Abro la app, veo de inmediato cuántos clics, gramos, grados y minutos; toco un método, una receta y mi café en listas limpias; inicio; el anillo se llena mientras vierto; al terminar marco "¿Cómo salió?" y la próxima taza ya trae el ajuste.

FIRST VIEWPORT: Preparar: título grande iOS "Preparar" con subtítulo método · molino; carrusel de métodos como píldoras; debajo, la receta elegida y un grupo de filas Molino / Café con chevrones; una sola lista agrupada Receta / Molino / Café con chevrones (la receta se cambia en una hoja); la ficha abre con una cuadrícula 2×2 de cifras grandes (molienda en unidad del molino, café g, agua g, °C) y la duración; CTA cápsula cobre flotante "Iniciar · 3:30" sobre la barra de pestañas translúcida.

FORM: Interfaz iOS estándar (listas agrupadas, hojas, segmentados, barra de pestañas) con un gesto propio: el anillo de agua. Dirección fijada por el usuario en el brief, que prevalece sobre la asignación del roll (concept-seed ejecutado para el registro). seed:d560c1b846f44bfc

Gesto distintivo: en el cronómetro, un anillo fino cobre alrededor del tiempo que se llena con el agua acumulada respecto a la meta (estilo anillos de Actividad); versión pequeña en la ficha junto a la duración.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
