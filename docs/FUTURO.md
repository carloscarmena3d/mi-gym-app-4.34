# Ideas futuras (aún NO implementadas)

Carlos quiere, más adelante, y sin cerrar puertas hoy:
1. **Pasos diarios**: una PWA no puede leer el contador del móvil por sí sola. Opciones a estudiar: introducirlos a mano, importarlos desde Health Connect / Google Fit / Apple Salud (p. ej. mediante un atajo o archivo exportado), o una app puente. Guardarlos en `db.steps{fechaISO: pasos}`.
2. **Nutrición**: hoy usa FitMacro. Opciones: introducir kcal/macros diarios a mano o importar su exportación. Guardar en `db.nutrition{fechaISO: {kcal, p, c, g}}` y comparar con objetivo.
3. **IA semanal**: cada semana analizar progreso (cargas, RM, volumen), fase actual (volumen/déficit, ya en `db.phases`), peso y medidas (`bodyWeight`, `bodyMeasurements`), pasos y adherencia a la dieta, y recomendar cambios de entrenamiento, cardio y nutrición. Requiere una función de servidor (p. ej. Supabase Edge Function) que llame a un modelo de IA **sin exponer claves en el repo público**, y guardar los informes en `db.aiReports[]`.

Principio: todo dato nuevo va como **campo nuevo de `db`** → entra solo en la copia a Supabase. Si hace falta consultar datos desde el servidor, añadir tablas con RLS y acceso por la misma clave de sincronización.
