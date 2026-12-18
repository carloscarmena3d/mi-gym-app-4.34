# Arquitectura de `index.html`

Un solo archivo (~13.300 líneas) con: script de paso de datos de la Beta (al principio), `<style>` (el diseño nuevo va en un bloque «DISEÑO NUEVO» al final del CSS), el HTML de vistas y ventanas y un gran `<script>` (el diseño nuevo, Inicio y menú van en el bloque «DISEÑO NUEVO» cerca del final). Los números de línea son orientativos (cambian): buscar con `grep -n`.

## Pantallas (vistas) y ventanas (modales)
Solo una **vista** visible a la vez, se cambia con `showView(id)`:
- `view-home` (V5.00): Inicio nuevo, con menú inferior `#bnav`. Ver `docs/DISENO_V5.md`.
- `view-routines`: Gimnasio (antes era el inicio). Lista de rutinas/días, botón de fase (volumen/déficit), ajustes, y rejilla de herramientas: Rutinas, Ejercicios, Estadísticas, Peso y medidas, Calculadora RM, Respaldos, Historial.
- `view-exercises`: ejercicios del día elegido (+ chequeo diario, aviso de sesión).
- `view-workout`: entrenando un ejercicio (peso, reps, RPE/RIR, técnica, temporizador, historial del ejercicio). Pantalla fija sin scroll.
- `view-summary`: resumen de la sesión.
Las **ventanas** son `div.modal-overlay` con id `modal-*` y se abren/cierran con `openModal(id)`/`closeModal(id)` (apilan z-index con `modalZIndexCounter` y `activeModalStack`). Hay también `timer-screen` (descanso a pantalla completa, minimizable) y diálogos propios: `customAlert(texto)`, `customConfirm(texto, alAceptar)`, `customPrompt(titulo, valor, callback)`. **No usar `alert/confirm/prompt` del navegador.**
Principales: `modal-data` (Respaldos), `modal-cloud-versions`, `modal-stats`, `modal-weight`, `modal-edit-measurements`, `modal-rm`, `modal-app-settings`, `modal-routines-manager`, `modal-edit-routine`, `modal-exercise-library`, `modal-phase`, `modal-body-analysis`, etc.

## Secciones del JS (por comentarios `// =====`)
- Datos de ejemplo y plantillas: `demoData`, `defaultCatalog`, `templateDay1..3`, `templateRutina02`, `ALL_MUSCLE_GROUPS`.
- Base de datos: `initDatabase`, `migrateRoutinesStructure`, `saveDB`, `saveSession`, `forceResetAllData`.
- Navegación: `showView`, `openModal`, `closeModal`, bloque `popstate`/`histDepth` (final del script).
- Respaldos: `exportBackup`, `importBackup`, `applyRestoredDB`, `checkBackupReminder`, `updateBackupInfo`, `openBackupModal`.
- **Nube (Supabase)**: bloque `Copia automática en la nube` (`cloud*`). Ver `NUBE.md`.
- Ajustes, Fase (V4.60), Estado de hoy / chequeo diario (V4.62), Calendario (V4.65), Peso y medidas (V4.69-V4.70; desde V4.86 se llama «Evolución» con pestañas Registrar / Gráficas / Fotos; funciones `photo*`, modales `modal-photo-add/view/compare`), RM estimado (V4.73), Medidas corporales.
- Rutinas: `renderRoutines`, gestor de rutinas, editor de rutina y días (arrastrar para reordenar), editor de series individuales, superseries (`supersetWith`).
- Entrenamiento: sesión (`session`), registro de series, temporizador de descanso, isométricos, avisos en vivo, subida de peso (doble progresión), tendencias.
- Historial y calendario: `renderHistory`, historial general, análisis de sesiones pasadas.
- Estadísticas y gráficos: sección final (~9200-9630), gráficos dibujados a mano con SVG/canvas.
- Utilidades: `todayISO`, formatos de fecha, tendencia (↑ ↓ -), menús ⋯, pulsación larga (`LONG_PRESS_DELAY`).
- Arranque (al final): `initApp`, `restoreRestTimer`, `cloudInit`, `checkBackupReminder`, temporizador mini.

## Estado en memoria
`db` (todos los datos, se guarda en `localStorage.gym_db`), `session` (sesión activa, `gym_session`), `state` (estado de la pantalla de ejercicio: serie actual, peso, reps, temporizador…), `cloud` (estado de la nube).

## Otras claves de `localStorage`
`gym_db`, `gym_session`, `gym_rest_timer`, `gym_view_mode` (tabla/tarjetas), `gym_sync_key` (clave secreta de la nube), `gym_cloud_meta` (estado de la nube), copias de seguridad internas: `gym_db_pre_restore`, `gym_db_pre_iso`, `gym_db_corrupt_backup`, `v409_gymrun_loaded`, `gym_db_pre_v5`. V5.00: `gym_fx` (fondo), `gym_beta_imported`, `gym_v5_post`. Las claves `beta_*` son de la Beta (mismo origen): no tocarlas.

## Service worker (`sw.js`)
Red primero con `cache: 'no-cache'`; si no hay conexión, usa la caché. Solo intercepta GET del mismo origen (las llamadas a Supabase no pasan por él). Precarga `./`, `index.html`, `manifest.json`, iconos. Cambia el nombre `CACHE` en cada versión para limpiar la anterior (sin borrar las `migymapp-beta-*`). La página principal se pide con `?_v=` y `no-store` para saltarse la caché de GitHub Pages. También recibe los avisos push del agua (`push`, `notificationclick` → abre la pantalla Agua).

- Pasos (V4.87): botón «Pasos» en la rejilla de herramientas junto a Evolución; modal `modal-steps`, funciones `steps*`/`openSteps`/`renderSteps`. Pensado para moverse a una sección propia cuando la app se reestructure (Gimnasio / Evolución / Pasos / Nutrición).
- Reporte para la IA (V4.89): botón «Reporte IA» en la rejilla; modal `modal-report`; funciones `rp*`/`buildReport`. Periodos: 7/14/30 días, desde el último reporte o fechas a mano; opción de incluir progresión y comparativas con el periodo anterior de igual longitud (marcada por defecto si ≥14 días). Salida: copiar, .txt o compartir.

- Nutrición (V4.92): botón «Nutrición» en la rejilla; modal `modal-nutri` y funciones `nu*`. Ver `docs/NUTRICION.md`. (La rejilla ya no tiene Historial a ancho completo: son 10 botones en 5 filas.)
