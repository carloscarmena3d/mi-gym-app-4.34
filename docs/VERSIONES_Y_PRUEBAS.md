# Versiones, publicación y pruebas

## Subir de versión (hacer las 4 cosas juntas)
Versión actual: **V4.85**. Al cambiar a V4.xx:
1. `<title>Mi Gym App V4.xx</title>` en `index.html`.
2. Texto `MiGymApp V4.xx` en Ajustes (`modal-app-settings`).
3. `const CACHE = 'migymapp-v4.xx'` en `sw.js`.
4. Comentario de cabecera `(v4.xx)` en `sw.js`.
Comprobar con `grep -n "4\.85" index.html sw.js` (cambiando el número) que no queda ninguna versión vieja.

## Publicación
Se publica solo: al mergear a `main`, GitHub Pages despliega en 1-2 minutos. En el móvil: cerrar la app del todo y abrirla con internet (el service worker descarga lo nuevo; a veces hace falta abrirla dos veces). Si Ajustes muestra la versión nueva, está actualizada. **No pasar el repo a privado** sin plan de pago de GitHub: Pages dejaría de publicar la app.

## Ramas y PR
Trabajar en una rama, abrir PR contra `main`. Tras un merge squash, reiniciar la rama desde `main` antes de seguir. Cada PR: describir qué cambia y qué se probó.

## Cómo probar (sin el móvil)
No hay build ni tests automáticos. Hay Playwright disponible en el entorno del asistente:
1. Comprobar que el JS compila: extraer cada `<script>` y pasarlo por `new Function(...)` en Node.
2. Abrir `file:///.../index.html` con Playwright (viewport 390x800), esperar ~2,5 s (el splash dura 2 s), y capturar errores de `pageerror`/`console`.
3. Para la nube, **interceptar** `**/rest/v1/rpc/**` con `page.route` y simular `save_backup`/`list_backups`/`get_backup` (el host real de Supabase suele estar bloqueado). Probar: subida manual, subida tras `saveDB()` (15 s), restauración (`cloudRestore(null)`).
4. Para cambios visuales, hacer captura de pantalla de la ventana afectada (`openBackupModal()`, etc.) y revisar iconos y colores.
5. Revisar que no se pierde nada: tras restaurar debe existir `gym_db_pre_restore`.

## Lista de comprobación antes de abrir el PR
- [ ] No cambia comportamiento no pedido.
- [ ] Versión subida en los 4 sitios.
- [ ] Iconos SVG de trazo, colores con variables, textos en español.
- [ ] Sin errores de consola en la prueba.
- [ ] Cambios en `db` con migración y documentados en `docs/DATOS.md`.
