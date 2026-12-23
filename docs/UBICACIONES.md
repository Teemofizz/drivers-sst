# Puntos permitidos configurados

Los tres enlaces proporcionados por el usuario se resolvieron a sus pines de Google Maps. Se utilizaron las coordenadas del punto (`!3d`/`!4d`), no el centro de la vista del mapa (`@`), que puede ser distinto.

| Punto | Latitud | Longitud | Radio | Estado |
|---|---:|---:|---:|---|
| [La Plantation](https://maps.app.goo.gl/nvVx3PyghBegS6Mp6) | 18.0885538 | -63.0248842 | 150 m | Habilitado |
| [Princess Juliana Airport](https://maps.app.goo.gl/YMUu8DVShgQbPx2t7) | 18.0441915 | -63.1134450 | 150 m | Habilitado |
| [SST Office](https://maps.app.goo.gl/FL2ZbTz9p6CH92uY6) | 18.0419942 | -63.1192419 | 150 m | Habilitado |

Configuración reproducible: `config/attendance-sites.json`. Script de carga y verificación: `scripts/configure-sites.cjs`, usando la sesión de Firebase CLI ya autorizada. Los valores guardados se volvieron a leer desde Firebase y se comprobaron con ambas cuentas de piloto.

Entrada y salida requieren estar dentro de cualquiera de estas áreas, con GPS reciente, sin ubicación simulada y precisión de 50 m o mejor. El círculo de incertidumbre del GPS debe caber dentro del radio. La hora de ambas marcaciones la asigna Firestore en el servidor.

La opción **Check my location / Comprobar mi ubicación** muestra el punto más cercano, la distancia y la precisión del GPS; no abre ni cierra la jornada. La jornada se abre con **Check in / Registrar entrada** y se cierra con **Check out / Registrar salida**, tras confirmar cada acción.

El hecho de estar físicamente en la oficina no cambia por sí solo la ubicación del emulador. Para probar presencia real, instalar el APK en un teléfono con GPS y conceder ubicación precisa. No se introdujeron marcaciones ficticias ni se deshabilitó la validación de ubicación simulada.
