# SST Drivers 1.2: ubicación y datos de prueba

## Diagnóstico y cambio

El mensaje comunicado por el usuario era «Espera una señal GPS precisa y reciente (50 m o menos) y usa un teléfono sin ubicación simulada». Ese texto agrupaba problemas distintos; no confirmaba que el teléfono estuviera fuera del área. El código anterior pedía una sola posición al proveedor de satélites con espera de 25 segundos.

La versión 1.2 solicita posiciones al proveedor combinado de Google Play services con alta precisión, sin una posición histórica inicial, durante un máximo de 45 segundos. Finaliza al obtener una posición reciente de precisión ≤50 m; las suscripciones se retiran al terminar o cancelar. Si solo consigue una posición imprecisa reciente, la comprobación muestra su precisión y no autoriza asistencia. Las ubicaciones simuladas y antiguas se rechazan con mensajes separados.

La comprobación y la marcación usan la misma política: solo IDs `airport`, `plantation` y `sst-office`, sitio habilitado, latitud/longitud válidas, lectura de hasta 30 segundos, sin simulación, precisión positiva ≤50 m y distancia + precisión dentro del radio. Firestore vuelve a validar las marcaciones con las reglas existentes. No se aflojaron las reglas ni se ampliaron los radios.

La pantalla muestra distancia al punto seleccionado, precisión, radio y hora de la comprobación. Es un resultado puntual: al marcar se captura otra posición. Hay accesos a permisos/ubicación cuando corresponde. Las pantallas de historial e informe tienen actualización manual, el informe incorpora Hoy/Ayer y el inicio refresca estado al volver al primer plano. La espera mínima entre marcas tiene un mensaje específico. Las operaciones tienen un límite de espera de 90 segundos para evitar una pantalla ocupada indefinidamente; una respuesta perdida requiere reintentar y comprobar el recibo, no asumir éxito.

## Comprobación de puntos y teléfono

Se resolvieron nuevamente los tres enlaces originales de Google Maps. Sus pines coinciden con `config/attendance-sites.json` y con los documentos leídos desde Firebase. Los tres siguen habilitados con radio **150 m**:

| Sitio | Latitud | Longitud |
| --- | --- | --- |
| Oficina SST | 18.0419942 | -63.1192419 |
| Princess Juliana Airport | 18.0441915 | -63.113445 |
| La Plantation | 18.0885538 | -63.0248842 |

Se instaló la versión 1.2.0 (código 3) en el Samsung Galaxy A07 SM-A075M, Android 16/API 36, conservando sesión y permisos. Una prueba de diagnóstico en primer plano obtuvo posición real con precisión **12.814 m**, antigüedad **139 ms** y `mock=false`. El punto permitido más cercano fue el aeropuerto, a **6061.7 m**, por lo que la comprobación devolvió `allowed=false`. El usuario confirmó que estaba fuera de la oficina. Este resultado verifica la captura real y el rechazo fuera de zona; **no demuestra todavía una entrada correcta dentro de la oficina**. No se guardaron marcas durante el diagnóstico ni se registraron coordenadas personales en este documento.

La prueba física optativa está en `PhysicalLocationDiagnosticTest.kt`. Requiere el argumento explícito `sstLocationDiagnostic=true`, una sesión existente y permiso de ubicación concedido. No usa proveedores simulados, no cambia cuentas y no marca asistencia. El paquete auxiliar de pruebas se retira del teléfono al finalizar el diagnóstico.

## Jornadas de demostración autorizadas

Se crearon únicamente para `sst-prueba`:

| Fecha de entrada, hora Saint Maarten | Horario | Duración | Sitio |
| --- | --- | --- | --- |
| 2026-12-21 | 08:00–16:00 | 8 h | Oficina SST |
| 2026-12-20 | 07:30–15:00 | 7 h 30 min | Aeropuerto |
| 2026-12-19 | 08:00–17:00 | 9 h | La Plantation |
| 2026-12-18 | 23:00–02:00 del día siguiente | 3 h | Oficina SST |

Total: **27 h 30 min**. Se guardaron con `demo: true`, lote `pilot-history-v1` y origen `authorised-demo-seed`. No contienen GPS inventado ni recibos de presencia, y no cambian `openShift`, `lastPunchAt` ni las credenciales. Son jornadas sintéticas, no trabajo realizado.

El historial del chofer muestra la etiqueta DEMO y las horas porque las cuatro jornadas terminaron antes de hoy. El administrador ve sus registros y un total **Horas de demostración** separado. Los totales laborales del equipo y por chofer excluyen estas filas. Para comprobarlas en el informe, seleccionar las fechas anteriores; no aparecen en el día actual. Usar la versión 1.2 para que se aplique esta separación en la interfaz.

Herramientas: `scripts/demo-plan.cjs` y `scripts/seed-demo-shifts.cjs`. El segundo usa la sesión autorizada de Firebase CLI, comprueba la identidad del piloto, crea documentos con precondición de inexistencia en una escritura atómica y verifica sus valores. Si ya existen idénticos no los duplica; si difieren o se superponen a una jornada real, se detiene. El plan es relativo a la fecha de ejecución: no volver a ejecutarlo otro día esperando conservar exactamente el mismo calendario. No forma parte del arranque de la app.

Las reglas no permiten a un chofer crear registros DEMO ni convertir una jornada real en DEMO. No se habilitó edición de registros históricos desde la app.

## Validación

- Compilación del APK y de instrumentación completada; Android Lint sin errores.
- 7 pruebas unitarias Kotlin aprobadas: política real de aceptación de ubicación, incertidumbre del radio, calidad y cálculos usados por los informes, incluida exclusión DEMO.
- 43 pruebas Node/Firebase aprobadas: reglas de entrada/salida y roles, puntos reales, inmutabilidad de DEMO, cálculos, traducciones y plan de datos de ejemplo.
- Lectura real con chofer y administrador: tres sitios coincidentes, cuatro jornadas del piloto y acceso administrativo rechazado al chofer.
- Diagnóstico GPS real aprobado en el Samsung sin registrar entrada ni salida.
- 4 pruebas Android de interfaz aprobadas en el emulador: historial separado, cambio EN/ES persistente, historial DEMO con horas e informe administrativo con total demo separado. Las pruebas esperan a que termine la carga antes de pulsar controles deshabilitados durante consultas.

Son **54 pruebas automatizadas aprobadas**, más el diagnóstico físico de ubicación. Captura del historial revisada visualmente: [historial con valores demo](screenshots/history-demo-en.png).

Pendiente de campo: volver físicamente a la oficina, pulsar Check my location y registrar entrada/salida reales con revisión del administrador. Ver [PRUEBA_TELEFONO_FISICO.md](PRUEBA_TELEFONO_FISICO.md).
