# Nutrición (V4.92 en adelante)

Desde V5.00 es una sección del menú inferior («Nutrición») y la tarjeta Nutrición de Inicio muestra lo comido hoy (aro de kcal + barras P/H/G). Independiente del entrenamiento salvo para saber si hoy es día de entreno.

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
2. (V4.93) Búsqueda online y código de barras (Open Food Facts).
3. Cuadrar macros con un extra (pizza, etc.).

## Búsqueda y código de barras (V4.93)
- Botón «Buscar / escanear» en la pestaña Alimentos y en el selector. Modal `modal-nutri-off`, funciones `nuOff*`/`nuScan*`.
- **Open Food Facts** (gratis, sin cuenta ni clave; base ODbL, atribuir): búsqueda `world.openfoodfacts.org/cgi/search.pl` y producto `api/v2/product/{código}`. Normas: búsqueda **solo al pulsar el botón** (nada de buscar mientras se escribe; límite ~10/min, la app espera 4 s entre búsquedas) y producto ~15/min. Pide User-Agent propio, pero el navegador no deja cambiarlo; se envía `app_name=MiGymApp` (genérico, sin datos personales).
- Cámara: `BarcodeDetector` (Chrome en Android) con EAN-13/8 y UPC; si no existe o se niega el permiso, se puede escribir el número.
- Al elegir un resultado se abre el editor de alimento con los datos para revisarlos; se guarda con `bc` (código). Si el código ya está guardado, abre ese alimento.
- Solo productos envasados; los genéricos (pollo, arroz…) se crean a mano o se buscan por nombre. No se usan USDA (pide clave) ni bases de pago.
- No probado con la red real desde el entorno del asistente (host bloqueado): probado con respuestas simuladas.

## Cuadrar un extra (V4.94)
- Botón «Cuadrar un extra» al final de la pestaña Día (`modal-nutri-fit`, funciones `nuFit*`). Se eligen uno o varios extras (comida base o alimento, con cantidad) y se ve plan + extras frente al objetivo.
- Si te pasas, sugiere hasta 4 cambios de **una sola entrada** del plan (quitarla o reducirla a ×0,25/0,5/0,75 o a la cantidad que iguala las kcal), ordenados por lo cerca que dejan el día del objetivo (error = |kcal| + 4|P| + 4|H| + 9|G|). Solo cálculo, sin IA. **No modifica el plan** ni guarda nada: los extras viven en memoria.
- Primera versión: no combina varios cambios a la vez. Mejoras posibles: aplicar la sugerencia, guardar extras por día, combinar dos cambios.

## Cambios de V5.00 (venían de la Beta)
- **Objetivos por tipo de día**: `dayTypes`, `goalsIn` (lo que se teclea), `slotNames`, `slotGoals` por tipo de día; `goals` = valores efectivos enlazados (kcal = P×4 + H×4 + G×9; los vacíos se calculan). Rojo si no cuadra. `nuReportLines` incluye el reparto por bloques.
- **Alimentos**: campos opcionales `brand`, `grp` (17 grupos `NU_GROUPS` con icono y color `--fg-*`, se adivinan por nombre si faltan), `sat`, `sug`, `fib`, `salt` (no cuentan en kcal), `src` (`ia`/`bc`/`off`). Listas agrupadas en desplegables con filtro. Tocar un alimento abre su ficha.
- **Leer tabla nutricional con IA**: Foto/Galería en «Buscar alimento» → recortar → Edge Function `nutrilabel` (Gemini; ver `NUBE.md`).
- **Open Food Facts**: `cgi/search.pl` ahora exige cuenta; la búsqueda usa `search.openfoodfacts.org/search` (`hits`, `brands` como lista `"xx:marca"`). El código de barras (`api/v2/product`) sigue igual. Se quitó escribir el código a mano.
- **Registro diario** `log[fecha] = {t, s:{bloque:{ok, items:[{t,id,q,n,kcal,p,c,f}]}}}` (valores congelados): navegación de fechas, tic por bloque, «Comí otra cosa», resumen = comido + resto del plan, semana L-D. Reporte IA: `nuLogReportLines`.
- **Cuadrar macros** (sustituye a «Cuadrar un extra»), botón naranja al final del Día (`nuFit*`): A lo que como / B lo que quito del plan, marcador ±50 kcal y ±10 g, «Ajustar» solo con alimentos marcados, «Apuntar en hoy».
- **Agua**: `water` (ver `DATOS.md`); pantalla propia `modal-agua` desde Inicio; `nuWater*`, `nuRemind*`; reporte IA `nuWaterReportLines`.

## Porciones fijas y código en el editor (V5.23)
- Alimento: campos opcionales `ud` (nombre de la unidad, ej. «rebanada») y `ug` (gramos de 1 unidad). Las cantidades siguen guardándose en **gramos** (`q`/`g`), así que no hay migración ni cambia nada de lo ya guardado.
- `nuAskQty(kind, def, cb, fid)`: si el alimento tiene porción, pregunta por unidades (acepta «60g» para gramos). `nuUnitTxt` añade «(2 rebanadas)» junto a los gramos en plan, registro y comidas base.
- El editor de alimento también permite escribir/cambiar el código de barras (`bc`, solo números, sin duplicados); el escáner ya busca por `bc`.
