# CLAUDE.md — Bitácora de Café

Reglas de producción para trabajar en este repositorio. Son **obligatorias**: si una tarea choca con una regla, detente y avisa antes de romperla.

## Stack actual (verificado)

- **PWA estática, JavaScript vanilla (ES2022), sin build, sin framework, sin `package.json`.**
- Scripts clásicos (no módulos) cargados en orden desde `index.html`; todo cuelga del namespace global `window.Cafe` (alias `C`), con un IIFE por archivo.
- Persistencia **solo en el dispositivo**: `localStorage`, clave `bitacora-cafe.v1` (`js/store.js`). No hay backend, cuentas ni base de datos.
- Offline con `sw.js` (lista `CORE` + `VERSION`) y `manifest.webmanifest`.
- Estilos en un solo archivo `css/styles.css` con tokens CSS (`--accent`, `--surface`, `--tab-h`, `--safe-b`…), tema claro/oscuro automático.
- Única dependencia de terceros, **autoalojada** en `vendor/tesseract/` (Tesseract.js 5, Apache-2.0; núcleo WASM y datos de idioma spa+eng): OCR de etiquetas en el dispositivo, sin red ni claves. No está en `CORE` (pesa ~13 MB): el service worker la guarda al primer uso. Excluida de ESLint y de la búsqueda de secretos.
- Sin orígenes de terceros: tipografía del sistema (SF Pro en Apple), sin Google Fonts. Diseño documentado en `DESIGN.md`.
- Servidor local: `python3 -m http.server 5180` (configurado en `.claude/launch.json`).

| Archivo | Responsabilidad |
|---|---|
| `js/data.js` | Catálogo: molinos, métodos, recetas, cafés de ejemplo |
| `js/engine.js` | Cálculo de molienda/temperatura/pasos, `C.esc` |
| `js/store.js` | Estado, carga, `sanitize()`, export/import de respaldo |
| `js/schema.js` | Esquemas estrictos (`C.schema`) para importar, cargar y guardar |
| `js/ui.js` | Hojas modales, toasts, confirmaciones, íconos, gráfico, `resizeImage` |
| `js/patron.js` | Patrones de vertido (vista desde arriba): geometría pura y visor SVG animado |
| `js/bebidas.js` | Bebidas sin molino (chai latte, jarabe de vainilla): ingredientes escalados por vasos; se ven en Recetas → chip «Bebidas» |
| `js/etiqueta.js` | Lee la bolsa de café desde una foto: OCR en el dispositivo + intérprete de texto (`C.etiquetaParse`) |
| `js/view-*.js` | Vistas Preparar, Recetas, Bitácora, Equipo |
| `js/cronometro.js` | Modo preparación (temporizador) y registro |

Convenciones: código y textos de UI en **español**; no introducir dependencias, bundlers ni frameworks sin aprobación explícita. Si agregas un archivo que la app necesita offline, añádelo a `CORE` en `sw.js` y **sube `VERSION`** en cada publicación.

### Catálogo de molinos y recetas (`js/data.js`)
- **Nunca borrar ni renombrar el `id` de un molino, método o receta**: los usan los datos guardados (molino elegido, calibración, bitácora) y el esquema los valida contra la lista.
- Molinos nuevos: definir `rangos` por categoría (`C.GRIND_CATS`) en la **unidad real** que cuenta el barista; la curva (`puntos`) se deriva sola. Indicar `confianza: 'baja'` si no hay tabla del fabricante o guías coincidentes, y decirlo en la `nota`.
- Cambiar la tabla de un molino existente altera lo que significa "Mi ajuste": sube `DATA_V` en `js/store.js` y agrega su valor anterior a 550 µm en la migración, para conservar el ajuste real del usuario.
- Las recetas de `C.RECIPES` son la biblioteca oficial (`builtIn: true`): nunca se editan ni borran desde la app, solo se duplican. Cada una lleva `perfil` e `ideal` (mapa `NOTAS` en `data.js`).
- Temperatura: nunca un valor fijo por receta. Con café elegido sale de `C.tempPerfil` (proceso, tueste, perfil de sabor y origen: naturales/fermentados 88–91 °C, chocolate/caramelo 92–93 °C, lavado claro etíope 94–96 °C) y la receta solo empuja ±2 °C dentro de la banda; sin café, la receta con el agua hirviendo templada a 95 °C. Tueste y proceso no llevan °C propios en `data.js`.
- Métodos: `settings.favMetodo` (por defecto `v60`) y `settings.metodos` (fila principal). El favorito siempre existe y va primero (`sanitize`), la app abre en él (`store.openFavorite`) y todo pasa por `C.schema`.
- Patrones de vertido: cada paso `pour`/`swirl`/`stir` de un goteador lleva `pat` (`C.PATRONES`, coherente con `C.PATRON_KIND`; el motor completa los que falten). El visor se dibuja con el reloj real (fracción = tiempo del paso / duración), se congela en pausa y con `prefers-reduced-motion` muestra el patrón completo quieto con flecha. No agregar animaciones CSS libres al visor. Los campos `corto` (flag de formato del ZP6) y `abrev` (nombre corto del molino) son distintos: no mezclarlos.
- Dosis: cada receta oficial puede llevar `dosisRango` (g de café, mapa `DOSIS_REC` en `data.js`); sin él vale el del método (`C.dosisRango`). El tope se aplica en Preparar (stepper, presets y `C.current`). En V60, Kalita y Chemex la molienda sube/baja con la dosis respecto a la de la receta (`compute`, ±12 %/−6 % máx.).
- Al terminar el cronómetro la preparación se guarda sola en la bitácora (`autoGuardar`, sin valoración) y deja de haber preparación en curso; valorar es opcional (`C.openLog(..., existing, titulo)`).
- Cronómetro: el tiempo se calcula SIEMPRE con marcas de reloj (`Date.now()` − inicio − pausas); nunca sumar segundos en un intervalo. Al volver de segundo plano se repinta y se vuelve a pedir el Wake Lock.
- Recetas nuevas: fuente verificable (`https://`) o marcarla como técnica genérica sin atribuirla a una persona; pasos con el formato del motor (`pour/swirl/stir/wait/press/end`, `to` acumulado de 0 a 1, terminar en `end` = `fin`). `tests/catalog.test.js` lo verifica.

---

## 1. SEGURIDAD (Innegociable)

### 1.1 Secretos
- **Prohibido** poner API keys, tokens, contraseñas o secretos en cualquier archivo servido al navegador (`index.html`, `js/`, `css/`, `sw.js`, `manifest.webmanifest`, `assets/`). En un sitio estático **todo lo que está en la carpeta es público**: no existe "variable de entorno del cliente" segura.
- Si una función futura necesita una clave (IA, pagos, suscripciones, analítica con secreto), la clave vive **solo** en un servidor/función serverless (Netlify/Cloudflare Functions, etc.) y el cliente llama a ese endpoint. Nunca la clave directa.
- `.env*`, `*.pem` y `*.key` deben estar en `.gitignore` (ya lo están). Antes de cada commit/deploy, verifica:
  ```sh
  grep -nE '\.env' .gitignore
  grep -rnEi '(api[_-]?key|secret|token|password|bearer|sk_live|sk_test|AIza[0-9A-Za-z_-]{20,})' --include='*.js' --include='*.html' --include='*.json' --include='*.webmanifest' . | grep -v 'node_modules\|^./vendor/'
  ```
  Cualquier coincidencia real bloquea el cambio.
- No subir respaldos JSON de usuarios reales, fotos personales ni archivos `.env` a Netlify Drop (se publica la carpeta completa).

### 1.2 Backend, sesión y acceso (si se agrega)
Hoy **no hay backend**. Si se introduce Supabase, Firebase, funciones serverless o cualquier API:
- **Cada operación** de lectura/escritura valida la sesión del usuario en el servidor (JWT verificado, no solo "hay un token").
- **Supabase**: RLS **activado en todas las tablas** sin excepción, con políticas explícitas por operación (`select`/`insert`/`update`/`delete`) basadas en `auth.uid() = user_id`. Prohibido usar la `service_role` key en el cliente. La `anon` key solo es aceptable con RLS activo.
- **Firebase**: Security Rules que exijan `request.auth != null` y propiedad del documento; nunca reglas `allow read, write: if true`.
- **Funciones/API propias**: autenticar y autorizar en el servidor; nunca confiar en un `userId` enviado por el cliente.
- Suscripciones/pagos: el estado "premium" se decide **en el servidor** (webhook verificado con firma), jamás por un flag en `localStorage`.
- Toda nueva conexión externa debe añadirse explícitamente al filtro de `sw.js` y documentarse aquí.
- No cargar fuentes ni scripts externos: la app usa la tipografía del sistema y debe funcionar 100 % offline.

### 1.3 Validación y sanitización de inputs
Todo dato que entra por el usuario — **recetas, gramos, ratio, temperatura, tiempos, pasos, nombres de café, notas, valoraciones, fotos y archivos de respaldo importados** — se valida con un esquema estricto **antes** de guardarse en el estado o en `localStorage`:
- **Números** (`dosis`, `g`, `ratio`, `temp`, `t`, `dur`, `rating`, `offsets`): `Number.isFinite`, rango cerrado y redondeo definidos. Referencia mínima: dosis 1–200 g, ratio 1–30, temperatura 50–100 °C, tiempos 0–86 400 s (cold brew), rating entero 0–5. Rechazar `NaN`, `Infinity`, negativos y strings.
- **Textos** (nombres, notas, descripciones, texto de pasos): `trim()`, longitud máxima (nombre ≤ 80, notas ≤ 2000, texto de paso ≤ 200), sin caracteres de control.
- **Enums / IDs** (`metodo`, `grinder`, `tueste`, `tune`, `kind` de paso): solo valores de la lista blanca en `data.js`; cualquier otro valor se descarta.
- **Fotos**: solo `image/*`, siempre por `C.resizeImage`; el resultado debe ser un data URL `data:image/(jpeg|png|webp);base64,`.
- **Importar respaldo** (`C.store.import`): validar **la forma completa** del objeto (tipos de cada campo, arrays, límites, tamaño de archivo ≤ 5 MB) antes de reemplazar el estado; nunca hacer `Object.assign` de datos importados sin pasar por el validador. Si falla, el estado actual queda intacto.
- Los esquemas viven en **`js/schema.js`** (`C.schema`) y son la única fuente de verdad: `C.schema.recipe`, `.bean`, `.brew` (editores, modo estricto) y `C.schema.state(raw, { lenient })` (importar = estricto, rechaza todo el archivo; cargar desde `localStorage` = tolerante, descarta solo lo inválido). Solo copian campos conocidos (whitelist). Si agregas un campo al estado, agrégalo **primero** al esquema; si no, se perderá al recargar.

### 1.4 XSS (la UI se pinta con `innerHTML`)
- **Todo** valor que venga del estado o del usuario y se inserte en HTML pasa por `C.esc()` — incluidos atributos (`data-*`, `value`, `title`, `alt`, `src`). Sin excepciones, aunque "parezca seguro".
- Para texto plano, preferir `textContent`.
- Prohibido `eval`, `new Function`, `setTimeout` con string, `document.write` y handlers inline (`onclick="..."`) construidos con datos.
- No cargar scripts de CDNs nuevos. Si en el futuro se publica con cabeceras, añadir una CSP restrictiva (`default-src 'self'`; fuentes solo de Google Fonts; `img-src 'self' data:`).

---

## 2. ADAPTABILIDAD Y UI (Mobile-First)

Contexto de uso: una persona con **una mano libre**, la otra sosteniendo un hervidor, de pie frente a la balanza. Diseña para eso.

### 2.1 Mobile-first, 375 px → Desktop
- Los estilos base son para móvil; los cambios para pantallas grandes van **solo** en `@media (min-width: …)` (ya existen cortes en 700 px y 960 px; reutilízalos antes de crear otros).
- Cada vista (Preparar, Recetas, Bitácora, Equipo, modo preparación y todas las hojas modales) debe verse correcta a **375 px, 390/393 px, 430 px, 768 px y ≥1280 px**, en orientación vertical, tema claro y oscuro.
- **Cero scroll horizontal accidental** en `body`. El scroll horizontal solo se permite en contenedores intencionales ya existentes (`.tiles`, `.chips.hscroll`, `.chart-wrap`).
- Prohibidos anchos fijos en px que superen el viewport; usar `minmax(0, 1fr)`, `min-width: 0` en hijos flex/grid, `max-width: 100%` en imágenes, y `clamp()` para tipografía grande (patrón ya usado en `.brew-time` y `.view-head h1`).
- Respetar las *safe areas* (`env(safe-area-inset-*)`, `--safe-b`) en barra superior, pestañas, CTA y modo preparación. Usar `dvh` en vez de `vh` para alturas de pantalla completa.
- Nada fijo/sticky (`.tabs`, `#cta`, toasts) puede tapar contenido o controles: el `padding-bottom` de `main` debe cubrir pestañas + CTA.

### 2.2 Áreas táctiles ≥ 44 × 44 px
- **Todo** elemento interactivo — botones, pestañas, chips, segmentados, estrellas, steppers, switches, enlaces de acción, controles del temporizador, botones de borrar paso — tiene un área táctil mínima de **44 × 44 px** (`min-height`/`min-width` o padding; se permite ampliar el área con un pseudo-elemento si el visual es menor).
- Separación mínima de 8 px entre objetivos táctiles adyacentes.
- Los controles del modo preparación (iniciar/pausar/siguiente) deben seguir siendo grandes (`.brew-ctrl .btn` ≥ 62 px) y estar al alcance del pulgar en la mitad inferior de la pantalla.
- Patrón para controles que deben verse más pequeños (`.chip`, `.swatch`, `.link-btn`): área ampliada con `::after { content:''; position:absolute; inset:… }` y `position: relative` en el control. El pseudo-elemento se mide desde el *padding box* (sin el borde): calcula el `inset` para llegar a 44 px reales, y deja espacio entre filas para que no se solapen.
- Hoy todos los controles cumplen ≥ 44 × 44 px a 375 px (verificado con Chrome headless). Un cambio nuevo **no** puede introducir excepciones.
- Inputs con `font-size` ≥ 16 px en móvil (evita el zoom automático de iOS). Usar `inputmode="decimal"`/`"numeric"` en gramos, ratio, temperatura y tiempos.

### 2.3 Sin cortes ni solapamientos
- Textos largos (nombres de café, recetas, molinos, notas) no deben salirse ni encimarse: usar `min-width: 0` + `overflow-wrap: anywhere` o `text-overflow: ellipsis` (con el texto completo accesible). Nunca `overflow: hidden` que oculte información sin alternativa.
- Probar con textos extremos: nombre de 80 caracteres sin espacios, números de 4 dígitos (`1000 g`), tiempos `> 59:59` (cold brew; ya existe `.brew-time.long`).
- Elementos en fila (`.row-btn`, `.step-row`, `.num`, `.brew-ctrl`) deben poder envolver o apilarse en 375 px (ver `@media (max-width: 420px)` existente).
- Mantener foco visible (`:focus-visible`), contraste AA en ambos temas y `prefers-reduced-motion`.

---

## 3. VERIFICACIÓN (obligatoria antes de dar algo por terminado)

El proyecto no usa TypeScript ni tiene `package.json`; el "chequeo de tipos y linter" equivale a **sintaxis + ESLint** con `eslint.config.mjs` (se ejecuta con `npx`, sin instalar nada en el proyecto). Ejecuta **todo** esto desde la raíz y confirma **0 errores y 0 warnings**:

```sh
# 1. Sintaxis de cada script
for f in js/*.js sw.js; do node --check "$f" || exit 1; done

# 2. Linter (no-undef, no-unused-vars, no-eval, eqeqeq…)
npx --yes eslint@9 .

# 3. JSON válido del manifest
node -e "JSON.parse(require('fs').readFileSync('manifest.webmanifest','utf8'))"

# 4. Todo lo listado en CORE de sw.js existe
node -e "const s=require('fs').readFileSync('sw.js','utf8');const l=[...s.matchAll(/'([^']+\.(?:html|js|css|svg|png|jpg|webmanifest))'/g)].map(m=>m[1]);const miss=l.filter(f=>!require('fs').existsSync(f));if(miss.length){console.error('Faltan:',miss);process.exit(1)}"

# 5. Búsqueda de secretos (sección 1.1) — debe salir vacía

# 6. Pruebas de esquema y catálogo (receta × molino × perfil × tueste)
node tests/schema.test.js && node tests/catalog.test.js && node tests/brain.test.js && node tests/patron.test.js && node tests/etiqueta.test.js

# 7. Si tocaste UI: prueba a 375 px en Chrome headless (servidor en :5180)
#    npm i --prefix /tmp/cafe-test puppeteer-core@23   (una vez, fuera del proyecto)
NODE_PATH=/tmp/cafe-test/node_modules node tests/ui-375.test.js && NODE_PATH=/tmp/cafe-test/node_modules node tests/ui-prep.test.js && NODE_PATH=/tmp/cafe-test/node_modules node tests/ui-nuevo.test.js
```

Además, para cualquier cambio de UI:
- Levantar `python3 -m http.server 5180` y revisar la vista afectada a **375 px** y en desktop, en tema claro y oscuro, sin errores en la consola del navegador y sin scroll horizontal (`document.documentElement.scrollWidth <= innerWidth`).
- Si se agregó un global nuevo del navegador, declararlo en `globals` de `eslint.config.mjs` (no desactivar `no-undef`).
- Si cambió algún archivo servido, subir `VERSION` en `sw.js`.

Si algún paso falla, **el cambio no está terminado**: arréglalo o informa el error exacto. Nunca reportar "listo" sin haber ejecutado estos comandos.
