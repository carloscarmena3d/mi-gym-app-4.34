# Diseño nuevo (V5.00)

La V5.00 es la antigua «Beta» (repo `carloscarmena3d/migym-beta`) pasada a la app real. Carlos la diseñó pantalla a pantalla; **no cambiar nada de estética sin que lo pida** (sus preferencias detalladas están en la memoria del proyecto).

## Estructura
- `view-home` (Inicio, `renderHome`): cabecera (fecha → calendario `homeCalendar`, saludo, botón Ajustes), bloque de entreno (día que toca, semana L-D con bolitas del color del día entrenado `getDayColorForWorkout`, Empezar/Continuar), 4 tarjetas cuadradas (Nutrición con aro + barras P/H/G, Pasos con indicador de luces `gaugeSVG`/`gaugeBlock`/`gaugeSweep`, Agua con vaso que se nivela, Peso con línea de picos y flecha de fase que abre `openPhaseModal`) y tarjeta Entrenador IA. Se anima al mostrarse (`homeAnimate`).
- Menú inferior `#bnav` (Inicio, Gimnasio, Nutrición, Actividad, Progreso) con `navGo(k)` y `updateNav()`; se oculta en el descanso. `BLOCK_MODALS` dice qué ventana es cada bloque.
- `view-routines` = Gimnasio (lo que antes era el inicio). Los botones viejos de la rejilla que ahora están en el menú llevan `beta-hide` (ocultos).
- Pantalla Agua `#modal-agua` (`openAgua`, `nuAguaRender`): solo desde la tarjeta de Inicio o un aviso.
- Splash `#pwa-splash`: logo animado (mango + discos), «DALE DURO», mínimo 2,4 s.

## Fondo animado
`#fx`: manchas desenfocadas (CSS) + líneas en `<canvas id="fx-lines">` (`fxDraw`, bucle con `requestAnimationFrame`, reutiliza el cálculo del fotograma anterior en `fxR`). Ajustes en `localStorage.gym_fx` (fuera de `db`): `b` brillo (0-100), `anim` sí/no, `v` velocidad 25-300 %. Funciones `fxApply`, `fxSetBright`, `fxSetAnim`, `fxSetSpeed`.

## Estilo
- Variables nuevas en el segundo `:root` (bloque «DISEÑO NUEVO»): `--accent #ff8a5b` (coral, color principal), `--red #ff5d73` (déficit, fallo, pendiente), `--orange #ffa04d` (volumen), `--yellow #ffc85a`, `--green #3ee0b8` (solo progreso), `--ag` (degradado de botones), `--glass`, `--lightborder` (borde de luz).
- Tarjetas `class="card"` de cristal con borde iluminado (`--gc` cambia el color del brillo). Botones principales con degradado y texto oscuro; `+`/`−` con `pm-btn`.
- Iconos del diseño nuevo en `BI` / `bIcon(nombre, tamaño)`: SVG de trazo, sin emojis.

## Versión de prueba (Beta)
Sigue existiendo para probar cambios antes de pasarlos aquí: repo `carloscarmena3d/migym-beta`, publicado en `carloscarmena3d.github.io/migym-beta/`. Aísla sus datos con el prefijo `beta_` (mismo origen que la app real) y no sube nada a la nube. Al pasar un cambio de la Beta a la app real: copiar el código, quitar el bloque de aislamiento, dejar `cloudInit()` activo y subir versión aquí.

## Ahorro de batería extremo (V5.12)
Interruptor en Ajustes. Se guarda en `gym_eco` (`'1'`), **fuera de `db`** y sin tocar la nube. Pone `body.eco`: oculta `#fx` (manchas y líneas), anula animaciones, transiciones y `backdrop-filter` por CSS, no dibuja el fondo, deja el líquido del agua a ~2 fps sin giroscopio y baja el ritmo de los `setInterval` de fondo (`ecoInterval`: 4x más lentos y parados con la app oculta). No toca la copia a Supabase, el temporizador de descanso ni el wake lock del entreno. Cualquier animación o bucle nuevo debe respetar `ecoOn()`.
