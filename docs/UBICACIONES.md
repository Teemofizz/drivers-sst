# Puntos permitidos configurados

El centro de Lucky Shopping Center se obtuvo del código Plus 2WHM+GV, Philipsburg, que aparece en la captura. Se conserva el identificador técnico del punto anterior por compatibilidad. Android y el panel muestran «La Plantation» como rótulo del punto. La ubicación física configurada corresponde a Lucky Shopping Center.

| Punto | Latitud | Longitud | Radio | Estado |
|---|---:|---:|---:|---|
| [La Plantation (Lucky Shopping Center)](https://www.google.com/maps/search/?api=1&query=77CR2WHM%2BGV) | 18.0288125 | -63.0653125 | 350 m | Habilitado |
| [Princess Juliana Airport](https://maps.app.goo.gl/YMUu8DVShgQbPx2t7) | 18.0441915 | -63.1134450 | 150 m | Habilitado |
| [SST Office](https://maps.app.goo.gl/FL2ZbTz9p6CH92uY6) | 18.0419942 | -63.1192419 | 150 m | Habilitado |

La configuración se mantiene en `config/attendance-sites.json` y se aplica con `scripts/configure-sites.cjs` usando la sesión autorizada de Firebase CLI. Las cuentas de la aplicación solo pueden consultar estos puntos. Las escrituras requieren las credenciales de infraestructura autorizadas.

Entrada y salida requieren estar dentro de cualquiera de estas áreas, con GPS reciente, sin ubicación simulada y precisión de 50 m o mejor. El círculo de incertidumbre del GPS debe caber dentro del radio. La hora de ambas marcaciones la asigna Firestore en el servidor.

La opción **Check my location / Comprobar mi ubicación** muestra el punto más cercano, la distancia y la precisión del GPS; no abre ni cierra la jornada. La jornada se abre con **Check in / Registrar entrada** y se cierra con **Check out / Registrar salida**, tras confirmar cada acción.

El hecho de estar físicamente en la oficina no cambia por sí solo la ubicación del emulador. Para probar presencia real, instalar el APK en un teléfono con GPS y conceder ubicación precisa. No se introdujeron marcaciones ficticias ni se deshabilitó la validación de ubicación simulada.
