# Estilo visual

> **Desde V5.00 manda el diseño nuevo: ver `docs/DISENO_V5.md`.** Los colores de abajo son los del primer `:root`; el bloque «DISEÑO NUEVO» los sobrescribe. Las reglas de iconos (SVG de trazo, sin emojis) siguen igual.

Tema oscuro azul marino con acento naranja. Móvil vertical (PWA `standalone`, `portrait`).

## Colores (variables en `:root`, usar siempre `var(--...)`)
`--bg-color #0b132b`, `--card-bg #1c2541`, `--card-border #2a3a5e`, `--accent #ff6b35` (naranja), `--text #fff`, `--text-dim #8d99ae`, `--green #2ec4b6`, `--red #e63946`, `--yellow #ffd166`, `--blue #3a86ff`, `--purple #a855f7`, `--surface-1 #111d38`, `--surface-2 #0f172a`. Semáforo de técnica fijo: `--tech-green/yellow/red`.
**Modo AMOLED** (`body.amoled`): fondos `--bg-color`, `--card-bg`, `--surface-1/2` pasan a negro. Por eso los fondos deben usar esas variables, no colores fijos.

## Componentes
- Botones: clase `.btn` (naranja, ancho completo, radio 10px, negrita); variantes `.btn-secondary`, `.btn-small`, `.btn-danger`, `.btn-ok`, `.btn-calc`. Los botones secundarios dentro de ventanas usan `background:var(--card-border)`.
- Tarjetas: `.card` (fondo `--card-bg`, borde `--card-border`, radio 14px). Ventanas: `.modal-overlay > .modal-box` con botón `.modal-close` (X).
- Botón de cerrar de vistas: `.view-close` (círculo 32px).
- Herramientas de inicio: `.tool-btn` en `.tools-grid`, icono 20px en `--accent` + texto.
- Toast: `#app-toast`. Alertas/confirmaciones: `customAlert`/`customConfirm`/`customPrompt`.

## Iconos (importante)
Solo **SVG en línea de trazo**, viewBox `0 0 24 24`, `fill="none"`, `stroke-width` 2 a 2.6, `stroke-linecap="round"`, `stroke-linejoin="round"`, tamaño 14-22px. Color con `currentColor`, `var(--accent)`, `var(--text-dim)` o `#ffffff` según el fondo. Estilo Feather. **Nada de emojis.** Referencia: botones Exportar/Importar/Guardar en la nube de `modal-data` (SVG + `<span>` en un `display:flex; align-items:center; justify-content:center`). Hay iconos reutilizables como constantes JS: `svgGearDark`, `svgTrophyYellow`, `svgNoteDim`, `svgTimerDim`, `svgCalendarDim`, `svgMuscleAccent`, `svgStarYellow`, `svgEqualYellow`, `svgSwapGreen`.

## Interacción
- Fuente `system-ui`; `user-select:none` global (menos inputs); `touch-action: manipulation`.
- Pulsación larga = `LONG_PRESS_DELAY` (450 ms) para editar. Gestos: deslizar para cambiar de ejercicio.
- Acentos de tamaño: títulos 1.25-1.6rem, texto auxiliar 0.75-0.9rem en `--text-dim`.
- Nuevas ventanas: copiar la estructura de una existente (p. ej. `modal-data`) y abrirla con `openModal`.

## Cifras con coma o punto (V5.27)
Todos los `<input type="number">` se convierten solos (script al principio del `<body>`, `data-dec`) en texto con teclado decimal, y cualquier coma se cambia por punto al escribir. `customPrompt(..., 'number')` hace lo mismo. Al crear campos numéricos nuevos no hace falta nada especial; para leerlos basta `parseFloat(el.value)`.
