# Nutrición (V4.92 en adelante)

Botón «Nutrición» en la rejilla de herramientas (junto a Pasos). Independiente del entrenamiento salvo para saber si hoy es día de entreno. Pensado para moverse a su propia sección cuando se reorganice la app.

## Datos: `db.nutrition` (va en la copia de seguridad y en la nube)
Se crea al abrir el apartado (`nuEnsure`), sin migración: si falta, la app lo crea.
- `goals{train,rest}` = `{kcal, p, c, f}` (proteínas, hidratos, grasas en gramos).
- `slots{train,rest}` = lista de ids de bloques activos (`des`, `med`, `com`, `mer`, `pos`, `cen`) por tipo de día.
- `foods[]` = `{id, name, kcal, p, c, f}` **por 100 g**.
- `meals[]` = comidas base `{id, name, items:[{f:idAlimento, g:gramos}]}`.
- `plan{train,rest}{idBloque}` = `[{t:'m'|'f', id, q}]` (`q` = raciones si es comida base, gramos si es alimento).
Los macros de comidas y del día se calculan siempre al momento a partir de `foods`; editar un alimento actualiza todo. Eliminar un alimento o comida pide confirmación y lo quita de donde se use.

## Pantallas (todo con `openModal`)
`modal-nutri` (pestañas Día / Comidas / Alimentos; icono de diana = objetivos), `modal-nutri-goals`, `modal-nutri-food`, `modal-nutri-meal`, `modal-nutri-pick` (selector de comida base/alimento, reutilizable). Funciones `nu*` en `index.html` (bloque «NUTRICIÓN»).
- Día de entreno automático: hay un entreno hoy en `db.workouts` o series en la sesión activa; se puede forzar a mano.

## Reporte IA
`nuReportLines()` añade «Objetivos de nutrición (plan diario)» a `buildReport()` (kcal, macros, % y g/kg de proteína).

## Fases
1. (V4.92) Objetivos, alimentos, comidas base y día.
2. Búsqueda online y código de barras (Open Food Facts).
3. Cuadrar macros con un extra (pizza, etc.).
