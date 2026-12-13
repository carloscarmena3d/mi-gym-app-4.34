# Copia automática en Supabase

Proyecto Supabase **MiGymApp** (ref `uzsqluwrysqtcebifodp`, región eu-west-3). **No usar** el proyecto "appfamiliar" (es de otra app).

## Cómo funciona
- No hay inicio de sesión. La app genera en el móvil una **clave secreta** de 64 caracteres (`gym_sync_key`) y solo se guarda su **hash SHA-256** en el servidor. Como el repo es público, la clave nunca debe estar en el código. En el código solo hay la URL y la clave *publicable* de Supabase (diseñada para ir en el navegador).
- La tabla `public.backups` tiene RLS activado **sin políticas**: nadie puede leerla ni escribirla directamente. Solo se accede con 3 funciones (`SECURITY DEFINER`), que exigen la clave: `save_backup(p_key, p_data, p_device)`, `list_backups(p_key)`, `get_backup(p_key, p_id)`. SQL completo en `docs/supabase.sql`. (Los avisos del asesor de Supabase sobre estas funciones son intencionados.)
- Cada copia es el **JSON completo de `db`** (todo el historial). Se conservan las **últimas 40 versiones**.
- Cliente (`index.html`, bloque `cloud*`): llama a `/rest/v1/rpc/<función>` con `fetch` (sin SDK, sin CDN).
  - Subida automática 15 s después de cada `saveDB()`, al ocultar la app, al volver la conexión y cada 10 min; solo si el contenido cambió (hash en `gym_cloud_meta.lastHash`). Nunca sube si no hay rutinas.
  - Al arrancar (`cloudStartupCheck`): si la nube está vacía, sube lo local. Si hay copia de **otro dispositivo** más nueva, o este móvil nunca se sincronizó y ya hay copia, **pregunta** antes de restaurar. Si no hay conexión y nunca se sincronizó, no sube hasta comprobar.
  - Restaurar siempre guarda antes `gym_db_pre_restore`.
- Estado visible en Respaldos: última copia, "Guardar en la nube ahora", lista de versiones, copiar/cambiar clave (para otro móvil).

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
