# MiGymApp: guía para quien modifique la app

Léelo entero antes de tocar nada. El dueño (Carlos) no programa: hay que explicarle todo en **español, sin tecnicismos, paso a paso**. Usa la app a diario, así que **no se puede perder ningún dato ni romper nada**.

## Qué es
PWA de seguimiento de gimnasio y cuerpo (rutinas, series, historial, estadísticas, peso y medidas, fases de volumen/déficit, calendario). Se aloja en **GitHub Pages** desde `main` y está instalada en la pantalla de inicio del móvil. Los datos viven en el móvil (`localStorage`) y se copian automáticamente a Supabase. Futuro (aún sin hacer): pasos, nutrición (hoy usa FitMacro) e IA semanal que recomiende cambios. Ver `docs/FUTURO.md`.

## Archivos
- `index.html`: **toda** la app (HTML + CSS + JS, ~13.300 líneas, sin librerías ni compilación).
- `sw.js`: service worker (red primero, caché de respaldo sin conexión).
- `manifest.json`, `icon-192.png`, `icon-512.png`: instalación como app.
- `docs/`: documentación detallada (arquitectura, datos, estilo, nube, versiones y pruebas, futuro).

## Reglas de oro
1. **No cambiar el comportamiento ni la estética de lo que funciona** salvo que Carlos lo pida. Cambios pequeños y localizados.
2. **Nunca perder datos locales.** No cambiar el nombre ni la forma de campos de `db` sin una migración que conserve lo antiguo (ver `docs/DATOS.md`). Cualquier restauración debe guardar antes `gym_db_pre_restore`.
3. **Al subir de versión**, cambiar siempre estas 4 cosas a la vez (ver `docs/VERSIONES_Y_PRUEBAS.md`): título (`<title>`), texto de Ajustes (`MiGymApp V5.xx`), `CACHE` y comentario en `sw.js`.
4. **Iconos: solo SVG de trazo** (estilo Feather), nunca emojis. Colores solo con variables CSS (`var(--accent)`, etc.). Ver `docs/ESTILO.md`.
5. **Textos de la interfaz en español.** Sin dependencias externas ni CDN (la app debe funcionar sin conexión).
6. El repositorio es **público**: jamás poner contraseñas ni claves secretas. La clave de sincronización de Supabase se genera en el móvil y no está en el código (ver `docs/NUBE.md`).
7. Probar antes de subir (ver `docs/VERSIONES_Y_PRUEBAS.md`) y abrir un PR; la rama de trabajo no es `main`.

## Cosas frágiles (ojo)
- `saveDB()` es la única vía para guardar y además dispara la copia a la nube. No escribir `gym_db` a mano salvo en `initDatabase`/`forceResetAllData`.
- `db.history` está indexado por **nombre de ejercicio**; renombrar un ejercicio exige fusionar su historial (hay código para ello, no duplicarlo).
- Las fechas se guardan como texto ISO `YYYY-MM-DD` (`todayISO()`); hay una migración única (`migrateDatesToISO`) que no debe repetirse ni romperse.
- `db.settings.lastBackup*` van **dentro** de `db`; el estado de la nube va **fuera** (`gym_cloud_meta`) para no provocar subidas en bucle.
- Navegación y botón Atrás de Android: `histDepth`, `syncHistoryDepth`, `popstate` y la pila `activeModalStack` (usar siempre `openModal`/`closeModal`/`showView`, nunca mostrar u ocultar a mano).
- Gestos y scroll: la vista de ejercicio bloquea `touchmove` fuera de `#exercise-history`; no romperlo.
- Temporizador de descanso: se persiste en `gym_rest_timer` y avisa con notificaciones; la sesión activa en `gym_session`.
- El arranque está **al final** del script (`initApp`, `cloudInit`, …): el orden importa.
- El splash (`#pwa-splash`) se oculta al instante si hay `gym_session`.

- **Series SB (método Bilbo)**: están en el historial con `sb:true` y deben quedar **fuera de todo cálculo de RM, récord, tendencia y progresión**. Al añadir cualquier cálculo nuevo sobre `db.history`, filtrar `!h.sb` (ver `docs/DATOS.md`).
- El historial de cada ejercicio debe estar en orden cronológico (`sortHistoryChronologically`): varias pantallas toman la "última sesión" como la última del array.

## Mapa rápido de dónde está cada cosa
Ver `docs/ARQUITECTURA.md`. Para buscar: `grep -n "function nombre" index.html`.

## Flujo de trabajo con Carlos
- Carlos autorizó que se mergeen sin preguntarle los PR que hagan lo que pidió; los cambios de **datos o de Supabase** se explican antes. Si la plataforma bloquea un merge, pedírselo con una tarjeta de decisión y explicar qué hace.
- Tras publicar, GitHub Pages tarda 1-2 min; en el móvil hay que cerrar la app del todo y abrirla con internet. Ver `docs/VERSIONES_Y_PRUEBAS.md`.

- Fotos de progreso (V4.86): las imágenes NO van en `db` ni en la copia JSON; IndexedDB local + bucket privado vía Edge Function `photos`. Detalles en `docs/NUBE.md`. Al cambiar la función, redesplegar `docs/edge/photos.ts` con `verify_jwt=false`.
- Pasos (V4.87): llegan de la app puente por la Edge Function `steps` (`docs/edge/steps.ts`, `verify_jwt=false`); no van en `db`. Detalles en `docs/NUBE.md`.
- Reporte IA (V4.89): texto para pegar en una IA; ver docs/DATOS.md. Si se añaden datos nuevos (nutrición, etc.), incluirlos en buildReport().

- Nutrición (V4.92): `db.nutrition` y funciones `nu*`; ver `docs/NUTRICION.md`. Si cambia su forma, actualizar `nuReportLines()` (reporte IA).

- **Diseño nuevo (V5.00)**: la app es la antigua Beta pasada a la real (Inicio nuevo, menú inferior, fondo animado, agua, etc.). Ver `docs/DISENO_V5.md`. Los cambios de diseño se prueban antes en la Beta (repo `carloscarmena3d/migym-beta`, datos aislados con prefijo `beta_`, sin nube) y luego se pasan aquí. No borrar ni pisar las claves `beta_*` ni las cachés `migymapp-beta-*`.

- **Fotos igualadas (V5.22)**: pose + alineado + time-lapse + cámara con silueta, con MediaPipe incluido en `mediapipe/` (sin CDN, en el móvil). Ver `docs/FOTOS.md`. No quitar `/mediapipe/` de `sw.js` ni la caché `migym-pose-v1`.

- **Cuenta (V5.25)**: correo y contraseña comunes con MiPizzaLab; solo recuperan la clave de sincronización (bloque `acc*`). Ver `docs/NUBE.md`.
