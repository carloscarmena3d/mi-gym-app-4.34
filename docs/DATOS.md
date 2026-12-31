# Datos: forma de `db` y reglas de migración

`db` es un único objeto JSON que se guarda entero en `localStorage.gym_db` y se copia entero a Supabase. Campos (deducidos del código; al añadir otros, documentarlos aquí):

| Campo | Contenido |
|---|---|
| `routines[]` | Rutinas: `id`, `name`, `isActive`, `days[]` (`id`, `name`, `color?`, `exercises[]`). Ejercicio: `name`, `sets`, `min`, `max` (rango de reps), `rest` (s), `barWeight`, `block` (grupo muscular), `supersetWith?`, parámetros por serie. Siempre hay una rutina activa. |
| `exerciseCatalog{}` | Nombre de ejercicio → lista de músculos. |
| `exerciseEquipment{}` | Nombre → tipo (peso corporal / máquina / mancuernas / barra). |
| `history{}` | **Por nombre de ejercicio** → lista de series hechas: `set`, `weight`, `barWeight`, `reps`, `restTime`, `technique`, `rpe`, `rir`, `note`, `date` (ISO), `sessionId` (= `session.startTime`). |
| `history[ej][i].sb`, `.cycle`, `.mergedFrom` | **Serie Bilbo (SB)**: `sb:true` y `cycle` (nº de ciclo). `mergedFrom` = ejercicio del que se fusionó. **Las series SB nunca cuentan para RM, récords, tendencias, progresión ni estadísticas normales** (todo filtra `!h.sb`); solo se ven en el menú Estadísticas > Método Bilbo y en su serie. |
| `routines[].days[].exercises[].setConfigs[i].bilbo` | Config SB de esa serie: `rm`, `pct`, `repsFrom/repsTo`, `endFrom/endTo`, `inc`. Las demás series no lo tienen. |
| `workouts[]` | Resumen de cada entrenamiento: `id`, `name`, `dayId`, `routineId`, `date`, `minutes`, `sets`, `volume`. |
| `bodyWeight[]` | `{date, weight}`. |
| `bodyMeasurements[]` | `{date, ...medidas}` (campos en `ALL_MEASURE_FIELDS`). |
| `measureNotes{}`, `exerciseNotes{}`, `exerciseDayNotes{}` | Notas. |
| `dailyChecks{}` | Fecha ISO → `{sleep, health, nutrition, energy}`. |
| `phases[]` | Fases `volumen`/`deficit` con fechas (se fusionan con `mergePhases`). |
| `lastBarWeights{}`, `lastWeightSteps{}` | Últimos valores usados por ejercicio. |
| `heightCm`, `sex`, `rpeValidFrom` | Perfil y fecha desde la que vale RPE. |
| `settings{}` | `amoledMode`, `showBackButtons`, `datesISO`, `namesRevertedV`, `lastBackup`, `lastBackupAsk`, `lastBackupDone`. |

`session` (sesión en curso, `gym_session`): `sbOff{ejercicio:{nºserie:true}}` (series SB desmarcadas en esta sesión, pasan a normales), `bilboAsked`, `startTime`, `routineId`, `routineName`, `dayId`, `dayIds`, `exercises`, `logs{}`, `progressDone`, `weightOverrides`.

## Reglas para no perder datos
- **Añadir** campos nuevos es seguro si el código tolera que falten (`if (!db.x) db.x = ...`, como hace `initApp`).
- **Renombrar o cambiar la forma** de un campo requiere migración: leer el formato antiguo, convertir, y guardar antes una copia (`gym_db_pre_*`) como hace `migrateDatesToISO`.
- Las migraciones deben ser **idempotentes** (se ejecutan en cada arranque o restauración): `migrateRoutinesStructure`, `migrateDatesToISO`, `migrateExerciseNamesAndEquipment`, `ensureCatalogSync`, `mergeMeasurementsByDate`.
- Una restauración (archivo o nube) pasa por `applyRestoredDB`: guarda `gym_db_pre_restore`, sustituye `db`, `saveDB()`, migra y repinta.
- Los datos nuevos futuros (pasos, nutrición, informes de IA) deben ir en **campos nuevos de `db`** (p. ej. `db.steps{}` por fecha, `db.nutrition{}` por fecha): así entran solos en la copia a la nube.

## Método Bilbo (serie SB) — cómo se calcula
- Estado del ciclo (`bilboState`): se mira la última serie SB de sesiones anteriores. Si sus repeticiones son ≤ `endTo` → ciclo terminado: ciclo nuevo con el peso con el que empezó el ciclo anterior (se pregunta al abrir el ejercicio). Si no → mismo ciclo, peso = último + `inc`. Sin ninguna previa → primer ciclo con `rm × pct`.
- Comparación (`bilboCompareInfo`): contra la última vez que se usó el **mismo peso total** en un **ciclo distinto** anterior.
- RM sugerido (`bilboRmSuggest`): serie de 1 rep de los últimos 6 meses; si no, el estimado de las series ≤10 reps de los últimos 90 días; ambos se muestran como opciones.
- Fusión (`doMergeBilbo`): copia el historial de un ejercicio "Bilbo" al normal (la serie nº X pasa a SB), guarda `gym_db_pre_merge`, no borra el origen y no se puede repetir (`mergedFrom`).
- Claves internas de copia: `gym_db_pre_sort`, `gym_db_pre_merge`.

## Fotos de progreso (V4.86)
- `db.photos = [{ id, date:'AAAA-MM-DD', tag:'Frente'|'Lado'|'Espalda'|'', cl:'ok'|'pend'|'no', size, w, h }]` (se crea al usarla; no hace falta migración).
- `db.photosDel = [id]` borrados en la nube pendientes de reintentar.
- Las imágenes **no** están en `db`: IndexedDB `migymapp_photos` (ver `docs/NUBE.md`). Al borrar una foto hay que borrar también su registro en IndexedDB y en la nube.

## Pasos (V4.87)
- Los pasos **no** están en `db`. Viven en Supabase (`steps_daily`) y la app solo guarda una caché en `localStorage.gym_steps_cache` (`{at, days:[{day, steps, at}]}`), que se puede borrar sin perder nada.
- `db.stepsGoal` (número, por defecto 10000 si falta): objetivo diario de pasos (V4.88). Sí va en la copia de seguridad. Colores: verde ≥100 %, naranja ≥70 %, rojo por debajo.

## Reporte para la IA (V4.89)
- `db.lastReport = {from, to, at, nutrition}`: se guarda al copiar/descargar/compartir un reporte; sirve para el periodo «Desde el último reporte» (empieza el día siguiente a `to`). Va en la copia de seguridad.
- El reporte es solo texto generado al momento (`buildReport`) a partir de `bodyWeight`, `bodyMeasurements`, `workouts`, `history` (sin series SB en las comparativas; las SB solo se cuentan), `phases`, `dailyChecks` y la caché de pasos. No se guarda el texto.

## Nutrición (V4.92)
- `db.nutrition = {goals, slots, foods[], meals[], plan}`; forma completa en `docs/NUTRICION.md`. Se crea al abrir el apartado; va en la copia y en el reporte IA.

## V5.00 (diseño nuevo, datos de la Beta)
- Campos nuevos de `db.nutrition`: ver `docs/NUTRICION.md` (`log`, `water`, `dayTypes`, `goalsIn`, `slotNames`, `slotGoals`, campos nuevos de alimentos).
- `db.nutrition.water = {goal (ml, 2500 por defecto), log:{fecha: ml}, sizes:[ml…] (hasta 3, por defecto [250,500]), remind?:{every (min), from, to (horas)}}`. Los avisos se envían desde Supabase (`waterpush`, ver `NUBE.md`).
- Claves de `localStorage` fuera de `db`: `gym_fx` (fondo animado), `gym_beta_imported` y `gym_v5_post` (paso único de la Beta), `gym_db_pre_v5` (copia de la base anterior a V5.00).
- Un entreno solo cuenta como abierto con al menos 1 serie (`sessionHasSets`); al cargar se descarta una sesión sin series.

## Registro de series (V5.26)
- Al marcar una serie como hecha se guarda al momento (`startTimer`); RIR/RPE/técnica/nota se completan después (`confirmAndSaveInputs`).
- Si cambias peso, repeticiones o barra durante el descanso (`state.touched`), al empezar la siguiente serie se respetan; solo se rellenan con los de la sesión anterior los que no tocaste.
- Si dejas una serie sin confirmar y cambias de ejercicio, se confirma sola con su ejercicio (`state.currentSavedEx`); antes sumaba un número de serie al ejercicio nuevo (saltaba series).
- `completeSet` ignora un segundo toque en menos de 0,9 s (evita series duplicadas).
