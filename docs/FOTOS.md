# Fotos igualadas, time-lapse y cámara con silueta (V5.22)

Se montó **encima** del sistema de fotos de V4.86 (ver `docs/NUBE.md`): nada de lo anterior cambia (IndexedDB `migymapp_photos`, `db.photos`, subida opcional a Supabase, original a Descargas). Todo lo nuevo son campos **opcionales**; las fotos antiguas siguen valiendo sin migración.

## Campos nuevos en `db.photos[]`
- `pose`: `frente | espalda | perfil_izquierdo | perfil_derecho | espejo_torso | otra`. Si falta, se deduce de `tag` (`Frente`, `Espalda`); `tag` se sigue rellenando (`Lado` para los perfiles) por compatibilidad.
- `pts`: puntos clave `{0,11,12,23,24,27,28: [x,y,visibilidad]}` (nariz, hombros, caderas, tobillos; x,y en 0-1 sobre la imagen guardada `w`×`h`).
- `m`: `{s,tx,ty}` solo si se ajustó a mano. Si no existe, el alineado se calcula siempre desde `pts` (`phMatrix`).
- `main`: foto principal de ese día y pose en el time-lapse. `hist`: importada del ZIP histórico.

## Detección (siempre en el móvil)
- MediaPipe Pose Landmarker `heavy`, **incluido en el repo** (`mediapipe/`, ~43 MB: `vision_bundle.mjs`, `wasm/vision_wasm_internal.{js,wasm}`, `pose_landmarker_heavy.task`; licencia Apache 2.0). Sin CDN. CPU (WASM).
- `sw.js` sirve `/mediapipe/` desde la caché `migym-pose-v1` (primero caché; no se borra al subir de versión). Tras la primera descarga funciona sin conexión.
- Clasificación de pose y matriz de alineado: `phClassify`, `phMatrixFrom` (lienzo 900×1500; hombros y=280, pies y=1330, caderas x=450; espejo: escala 560/dist(hombros,caderas), punto a (450,620)).
- Si la detección falla, la foto se guarda igual (sin `pts`) y se alinea luego (Fotos → Más → Alinear) o a mano (tocar la foto → Alinear / ajustar).

## Pantallas (todas con `openModal`/`closeModal`)
`modal-photo-cam` (cámara con foto fantasma al 35 %, líneas guía, retardo 3/10 s), `modal-photo-align` (arrastrar/zoom, 3 puntos a mano), `modal-photo-tl` (visor, con el inicio, cortina), `modal-photo-more` (copia en archivo `.jsonl`, restaurar, importar ZIP, alinear pendientes). `closeModal` apaga la cámara y la reproducción.

## Importador del ZIP histórico
`photoZipImport`: lee `registros.json`, `originales/…` y `pesos.csv`; usa `puntos_clave` (sin pasar el modelo), id estable `h_fecha_pose_archivo` (no duplica al repetir), `cl:'no'` (no se sube a la nube) y añade pesos a `db.bodyWeight` sin pisar fechas existentes. **Mapeo de nombres de `puntos_clave` tolerante (`phMapKeypoints`), no probado con el ZIP real de Carlos**: si faltan puntos el registro se omite y se avisa.

## Reglas
- Cálculos nuevos sobre fotos: no tocar `db.history`. La copia de fotos en archivo guarda antes `gym_db_pre_restore`.
- La subida a la nube sigue siendo la de antes (casilla «Subir a la nube», por foto). El detector no envía nada fuera.
