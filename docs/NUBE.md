# Copia automática en Supabase

Proyecto Supabase **MiGymApp** (ref `uzsqluwrysqtcebifodp`, región eu-west-3). **No usar** el proyecto "appfamiliar" (es de otra app).

## Cómo funciona
- Desde V5.25 se puede entrar con correo y contraseña (ver «Cuenta» más abajo); la cuenta solo sirve para recuperar la clave. La app genera en el móvil una **clave secreta** de 64 caracteres (`gym_sync_key`) y solo se guarda su **hash SHA-256** en el servidor. Como el repo es público, la clave nunca debe estar en el código. En el código solo hay la URL y la clave *publicable* de Supabase (diseñada para ir en el navegador).
- La tabla `public.backups` tiene RLS activado **sin políticas**: nadie puede leerla ni escribirla directamente. Solo se accede con 3 funciones (`SECURITY DEFINER`), que exigen la clave: `save_backup(p_key, p_data, p_device)`, `list_backups(p_key)`, `get_backup(p_key, p_id)`. SQL completo en `docs/supabase.sql`. (Los avisos del asesor de Supabase sobre estas funciones son intencionados.)
- Cada copia es el **JSON completo de `db`** (todo el historial). Se conservan las **últimas 40 versiones**.
- Cliente (`index.html`, bloque `cloud*`): llama a `/rest/v1/rpc/<función>` con `fetch` (sin SDK, sin CDN).
  - Subida automática 15 s después de cada `saveDB()`, al ocultar la app, al volver la conexión y cada 10 min; solo si el contenido cambió (hash en `gym_cloud_meta.lastHash`). Nunca sube si no hay rutinas.
  - Al arrancar (`cloudStartupCheck`): si la nube está vacía, sube lo local. Si hay copia de **otro dispositivo** más nueva, o este móvil nunca se sincronizó y ya hay copia, **pregunta** antes de restaurar. Si no hay conexión y nunca se sincronizó, no sube hasta comprobar.
  - Restaurar siempre guarda antes `gym_db_pre_restore`.
- Estado visible en Respaldos: última copia, "Guardar en la nube ahora", lista de versiones, copiar/cambiar clave (para otro móvil).

## Cuenta con correo y contraseña (V5.25)
- La cuenta es de Supabase Auth y es **la misma que en MiPizzaLab**. La tabla `cuentas_apps` y la Edge Function `cuenta` son comunes a las dos apps y su código está en el repo MiPizzaLab (`docs/edge/cuenta.ts`, `docs/supabase.sql`). No cambiarlas sin mirar las dos apps.
- La cuenta guarda la clave de sincronización del usuario para cada app (`app=gym`). Al entrar, la app recibe esa clave y todo sigue igual: copias, fotos, pasos y avisos no se han movido.
- Cliente: bloque `acc*` de `index.html`, ventana `modal-account` (Ajustes > Mi cuenta). Llama a `cuenta?app=gym&op=...`: `crear`, `entrar&ver=1` (mira si la cuenta tiene clave, sin guardar nada), `entrar` (une la clave de este móvil), `entrar&cambiar=1` (la sustituye; la anterior queda en `anteriores`) y `clave` (cambia la contraseña desde un móvil que ya está dentro).
- En el móvil solo se guarda `gym_account` (`{id, email}`): ni contraseña ni sesión. Se entra una vez por móvil. `gym_account_asked` evita ofrecerlo más de una vez.
- Para no perder nada: antes de unir un móvil se sube su copia; una app recién instalada nunca se une a una cuenta vacía; si la cuenta y el móvil tienen datos distintos se pregunta; al cambiar de clave la anterior queda en `gym_sync_key_prev` y los datos en `gym_db_pre_restore`. No se puede entrar con un entrenamiento a medias.
- No hay recuperación por correo. Si se olvida la contraseña: cambiarla desde un móvil que ya esté dentro o, si no queda ninguno, desde el panel de Supabase.
- Cambiar la contraseña no cambia la clave de sincronización: un móvil que ya entró sigue dentro.

## Reglas
- Cambiar el esquema de Supabase = migración (`apply_migration`) y actualizar `docs/supabase.sql`. No borrar `backups` ni sus datos.
- Si se cambia el formato de `db`, la copia sigue siendo válida (es JSON libre), pero una restauración debe pasar por `applyRestoredDB` para migrar.
- No poner la clave de sincronización en el repo, en commits ni en mensajes.
- El host de Supabase puede no estar permitido en el entorno de desarrollo del asistente: probar con un servidor simulado (ver `VERSIONES_Y_PRUEBAS.md`).

## Evitar que Supabase pause el proyecto (keepalive)
El plan gratuito pausa el proyecto tras ~7 días sin actividad en la base de datos (las llamadas a la API y entrar en el panel cuentan). Para no depender de que Carlos abra la app (vacaciones, etc.):
- `.github/workflows/supabase-keepalive.yml` (GitHub Actions) se ejecuta **cada 2 días** (cron `17 6 */2 * *`) y llama a la función `public.keepalive()` de Supabase, que hace una lectura inocua de `backups` y devuelve la hora. No modifica nada. Se puede lanzar a mano en GitHub > Actions > "Supabase keepalive" > Run workflow.
- Usa la clave publicable (pública, ya está en `index.html`); no hay secretos. La función está en `docs/supabase.sql`.
- **Aviso**: GitHub desactiva los workflows programados si el repositorio pasa **60 días sin actividad**. Carlos usa el repo a menudo, pero si un día deja de hacerlo, hay que reactivarlo en la pestaña Actions (o hacer cualquier commit).
- Si el proyecto llegara a pausarse, se restaura desde el panel de Supabase (los datos se conservan unos meses) y además cada móvil tiene su copia local.

## Fotos de progreso (V4.86)
- Las fotos **no van dentro de la copia JSON**. En `db.photos` solo se guardan los datos pequeños de cada foto (viajan con la copia normal); las imágenes se guardan aparte.
- **En el móvil**: IndexedDB `migymapp_photos`, almacén `photos`, registros `{id, med, thumb}` (`med` = JPEG ~1600 px de lado, 300-600 KB; `thumb` = miniatura ~360 px).
- **En la nube (opcional por foto)**: bucket **privado** `progress-photos` de Supabase (sin políticas: nadie entra directamente). Se accede solo por la Edge Function `photos` (`docs/edge/photos.ts`, `verify_jwt=false`), con la misma clave secreta de sincronización en la cabecera `x-sync-key`. La carpeta de cada usuario es el hash SHA-256 de la clave, así que sin la clave no se pueden listar ni bajar sus fotos.
- Operaciones: `?op=put&id=` (POST JPEG ≤ 3 MB), `get`, `list`, `del`. Cuotas: 800 MB por clave y 900 MB en total (plan gratis = 1 GB); la función SQL `photos_total_bytes(prefix)` solo la puede ejecutar el rol de servicio.
- Debilidad aceptada (igual que en las copias): quien tuviera la clave pública `anon` podría subir fotos con una clave inventada, limitado por las cuotas. No hay datos ajenos accesibles.
- Estado por foto en `db.photos[].cl`: `ok` (subida), `pend` (por subir; se reintenta al abrir la app, al volver la conexión y tras añadir), `no` (solo móvil). Borrados que fallan sin conexión se guardan en `db.photosDel` y se reintentan.
- **Restaurar una copia**: `db.photos` vuelve con la copia; las imágenes que no estén en el móvil y estén en la nube (`cl:'ok'`) se bajan solas al abrir la pestaña Fotos. Si no están en ninguno de los dos sitios se muestra «No disponible».
- **Original**: una PWA no puede escribir en una carpeta elegida ni en la galería. Al añadir se ofrece descargar el original sin tocar (`MiGymApp_AAAA-MM-DD_HHMM_n.jpg`, carpeta Descargas de Android), también de las fotos que no se guardan en la app.
- Para crear todo desde cero: ver `docs/supabase.sql` (bucket + función) y desplegar `docs/edge/photos.ts` con `verify_jwt=false`.

## Pasos (V4.87)
- Flujo: el móvil cuenta los pasos (Android 14+: Health Connect viene en el sistema) → app puente gratuita **Life Dashboard Companion** (F-Droid, MIT) los envía cada ≥15 min por webhook → Edge Function `steps` (`docs/edge/steps.ts`, `verify_jwt=false`) → tabla privada `steps_daily` → la app los lee y los muestra en el botón **Pasos**.
- Autenticación: cabecera `x-sync-key` con la misma clave secreta de sincronización (se configura en «Webhook Headers» de la app puente; solo vive en el móvil). El servidor guarda únicamente el hash SHA-256 como `key_hash`. No hay secretos en el repositorio.
- La app puente envía `daily_totals: [{date, steps, ...}]` (ayer y hoy, calculado por Health Connect sin duplicar fuentes). La función valida fechas/valores y guarda con `greatest(...)`, así un envío atrasado no baja el total del día. Cuota: 5000 días por clave. Otros tipos de datos se aceptan sin guardar nada.
- Lectura: `GET /functions/v1/steps?days=N` con la misma cabecera. La app guarda una caché local en `localStorage.gym_steps_cache` (**no** va en `db` ni en la copia JSON).
- Si llevan ≥2 días sin llegar datos, la pantalla Pasos avisa (suele ser el ahorro de batería de HyperOS: autoinicio y «sin restricciones» para la app puente).
- Objetos Supabase: tabla `steps_daily`, funciones `steps_upsert` y `steps_list` (solo rol de servicio). Ver `docs/supabase.sql`.
- V4.88: la pantalla Pasos tiene objetivo diario (`db.stepsGoal`), barra de progreso de hoy y gráfica con vistas 7/30/90 días, medias semanales (lunes a domingo, últimas 26) y mensuales (últimos 12), con línea de objetivo. La app lee hasta 400 días.
- V4.90: rediseño de la pantalla Pasos: pestañas **Resumen** (anillo de hoy con color según objetivo, media 7 días, cumplidos y racha, barras de los últimos 7 días) y **Estadísticas** (30/90 días, semanas, meses, media, % de días que cumplen, mejor, lista). El objetivo diario y las instrucciones para conectar la app puente están en el icono de ajustes (modal `modal-steps-cfg`).


## Avisos para beber agua (Beta, 18 dic 2026)
- Edge Function `waterpush` (`docs/edge/waterpush.ts`, `verify_jwt=false`, autenticación con `x-sync-key`, se guarda solo su hash).
- Tablas privadas (RLS sin políticas, solo la función con la clave de servicio): `push_conf` (claves VAPID generadas por la propia función la primera vez y `cron_token`) y `water_push` (suscripción push, cada cuántos minutos, horario, zona horaria, lo bebido hoy y la meta).
- Reloj: tarea `waterpush-tick` de pg_cron cada 5 min, que llama a `?op=tick` con pg_net y la cabecera `x-cron` leída de `push_conf`.
- No avisa fuera del horario, si ya se cumplió la meta del día, ni si se apuntó agua hace menos del intervalo. Si el móvil anula la suscripción (404/410), se borra la fila.
- El service worker muestra el aviso (evento `push`) y al tocarlo abre Nutrición › Día.
- Ninguna clave secreta está en el repositorio.
