# Datos: forma de `db` y reglas de migración

`db` es un único objeto JSON que se guarda entero en `localStorage.gym_db` y se copia entero a Supabase. Campos (deducidos del código; al añadir otros, documentarlos aquí):

| Campo | Contenido |
|---|---|
| `routines[]` | Rutinas: `id`, `name`, `isActive`, `days[]` (`id`, `name`, `color?`, `exercises[]`). Ejercicio: `name`, `sets`, `min`, `max` (rango de reps), `rest` (s), `barWeight`, `block` (grupo muscular), `supersetWith?`, parámetros por serie. Siempre hay una rutina activa. |
| `exerciseCatalog{}` | Nombre de ejercicio → lista de músculos. |
| `exerciseEquipment{}` | Nombre → tipo (peso corporal / máquina / mancuernas / barra). |
| `history{}` | **Por nombre de ejercicio** → lista de series hechas: `set`, `weight`, `barWeight`, `reps`, `restTime`, `technique`, `rpe`, `rir`, `note`, `date` (ISO), `sessionId` (= `session.startTime`). |
| `workouts[]` | Resumen de cada entrenamiento: `id`, `name`, `dayId`, `routineId`, `date`, `minutes`, `sets`, `volume`. |
| `bodyWeight[]` | `{date, weight}`. |
| `bodyMeasurements[]` | `{date, ...medidas}` (campos en `ALL_MEASURE_FIELDS`). |
| `measureNotes{}`, `exerciseNotes{}`, `exerciseDayNotes{}` | Notas. |
| `dailyChecks{}` | Fecha ISO → `{sleep, health, nutrition, energy}`. |
| `phases[]` | Fases `volumen`/`deficit` con fechas (se fusionan con `mergePhases`). |
| `lastBarWeights{}`, `lastWeightSteps{}` | Últimos valores usados por ejercicio. |
| `heightCm`, `sex`, `rpeValidFrom` | Perfil y fecha desde la que vale RPE. |
| `settings{}` | `amoledMode`, `showBackButtons`, `datesISO`, `namesRevertedV`, `lastBackup`, `lastBackupAsk`, `lastBackupDone`. |

`session` (sesión en curso, `gym_session`): `startTime`, `routineId`, `routineName`, `dayId`, `dayIds`, `exercises`, `logs{}`, `progressDone`, `weightOverrides`.

## Reglas para no perder datos
- **Añadir** campos nuevos es seguro si el código tolera que falten (`if (!db.x) db.x = ...`, como hace `initApp`).
- **Renombrar o cambiar la forma** de un campo requiere migración: leer el formato antiguo, convertir, y guardar antes una copia (`gym_db_pre_*`) como hace `migrateDatesToISO`.
- Las migraciones deben ser **idempotentes** (se ejecutan en cada arranque o restauración): `migrateRoutinesStructure`, `migrateDatesToISO`, `migrateExerciseNamesAndEquipment`, `ensureCatalogSync`, `mergeMeasurementsByDate`.
- Una restauración (archivo o nube) pasa por `applyRestoredDB`: guarda `gym_db_pre_restore`, sustituye `db`, `saveDB()`, migra y repinta.
- Los datos nuevos futuros (pasos, nutrición, informes de IA) deben ir en **campos nuevos de `db`** (p. ej. `db.steps{}` por fecha, `db.nutrition{}` por fecha): así entran solos en la copia a la nube.
