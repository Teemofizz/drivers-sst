# Validación de la versión Spark

- Android: `assembleDebug` y `lintDebug` completados sin errores; APK en `app/build/outputs/apk/debug/app-debug.apk`.
- Firebase: reglas de Firestore compiladas y desplegadas; índice de historial desplegado.
- Reglas: 28 pruebas contra Firestore emulado, incluyendo entrada, salida, cooldown, fechas del servidor, geocerca, ubicación simulada/obsoleta, inmutabilidad, roles, aislamiento y creación atómica de perfiles.
- Traducciones: 2 pruebas de cobertura completa EN/ES y formatos de argumentos.
- Dominio: 8 pruebas de distancia, precisión, zona horaria, ocultación de horas actuales, turnos nocturnos y fechas inválidas.
- Prueba real: inicio de sesión de `admin-sst` y `sst-prueba`, lectura de perfiles, historial, ubicaciones e informes; denegación de acceso administrativo al chofer. Los tres puntos reales se volvieron a leer y coincidieron con las coordenadas y radios configurados. No se crearon marcaciones ni puntos ficticios.
- Cloud Billing: facturación deshabilitada y sin cuenta de pago vinculada.
- Dependencias de pruebas y herramientas administrativas: instalación reproducible y auditoría npm sin vulnerabilidades reportadas en esta ejecución.

El entorno Android usa Android Studio JBR, SDK 36.1 y Gradle 9.4.1. Las pruebas de Firestore usan Java 25 y Firebase CLI. Las cachés incrementales de Kotlin dieron un conflicto durante una compilación con Android Studio abierto; la compilación final se verificó con `-Pkotlin.incremental=false -Pkotlin.compiler.execution.strategy=in-process`.

El APK tiene firma de depuración. Las coordenadas reales ya están configuradas. Falta la prueba de campo en un teléfono físico según [PILOTO.md](PILOTO.md). Los totales y geocercas están cubiertos por pruebas automatizadas; la presencia física depende de la calidad y veracidad del GPS del teléfono.

## Actualización 1.1

- 38 pruebas de backend, coordenadas reales y traducciones aprobadas (28 reglas, 8 dominio, 2 recursos).
- 2 pruebas de interfaz Android aprobadas en el emulador: historial como pantalla independiente con regreso al inicio; cambio EN/ES, persistencia tras recrear actividad y conservación de la sesión.
- Coordenadas y radio de los tres puntos verificados desde Firebase con las cuentas de administrador y chofer.
- APK 1.1 compilado y Android Lint sin errores. Inglés por defecto, español opcional.
- Las pruebas no generan jornadas ni desactivan el rechazo de ubicaciones simuladas.

Capturas verificadas visualmente: [inicio en inglés](screenshots/home-en.png), [inicio en español](screenshots/home-es.png), [historial en inglés](screenshots/history-en.png), [historial en español](screenshots/history-es.png). La app se dejó instalada y abierta en inglés en el emulador con la cuenta de chofer de prueba; no se generaron jornadas durante la verificación.

## Instalación en teléfono físico

- Samsung Galaxy A07 (SM-A075M), Android 16/API 36, reconocido y autorizado por ADB.
- Instalación del APK 1.1.0 con `install -r`: `Success`.
- Arranque de `com.sst.drivers/.MainActivity`: `Status: ok`.
- Ubicación del sistema activada. Pendiente: permiso de ubicación dentro de la app, comprobación GPS en campo y entrada/salida reales con revisión del administrador.

## Actualización 1.2

La versión 1.2 reemplaza la captura exclusiva de satélites por ubicación combinada de alta precisión. Se instaló en el Galaxy A07 conservando sesión y permiso preciso. El diagnóstico físico obtuvo precisión 12.814 m, edad 139 ms y ubicación no simulada. Rechazó correctamente una posición a más de 6 km del punto más cercano; el usuario confirmó estar fuera de la oficina. Sigue pendiente entrada/salida dentro de un área autorizada.

Compilación y Lint sin errores; 7 pruebas Kotlin y 43 pruebas de Firebase/dominio/recursos aprobadas. Se crearon y verificaron cuatro jornadas históricas DEMO (27 h 30 min) exclusivamente para `sst-prueba`, separadas de los totales reales en la versión 1.2. Repetir la carga el mismo día no creó duplicados. Ver [detalle](ACTUALIZACION_1_2.md) y [captura del historial con horas](screenshots/history-demo-en.png).

4 pruebas Android de interfaz aprobadas en la ejecución final: historial independiente, idioma EN/ES y persistencia, historial de ejemplo con duraciones e informe demo separado. Total versión 1.2: 54 pruebas automatizadas y un diagnóstico físico GPS correctos. Las pruebas de interfaz se ejecutaron en el emulador para conservar la sesión del Samsung.

## Actualización 1.3

- Android: compilación y Lint sin errores, 7 pruebas unitarias aprobadas. Versión 1.3.0 instalada en el Galaxy A07, conservando sesión y datos, con logo original y gestión de choferes.
- Firebase: 49 pruebas aprobadas; reglas desplegadas con edición/suspensión/baja auditadas, protección de administradores y jornadas abiertas, conservación de historial y bloqueo de acceso de perfiles inactivos.
- Panel local: compilación y 7 pruebas de dominio/idiomas aprobadas; auditoría de dependencias de producción sin vulnerabilidades reportadas.
- Navegador: flujo completo de creación, edición, suspensión/reactivación y baja aprobado con un chofer temporal propio. Se comprobó en Firebase el bloqueo de acceso y su restauración, informes demo separados, tres ubicaciones, logo, EN/ES persistente, diseño estrecho y cierre de sesión. Acceso de chofer al panel rechazado.
- Android: prueba de gestión de choferes aprobada en el emulador con otro perfil temporal dedicado, cuya baja quedó auditada. No se modificaron choferes existentes ni marcaciones.

Detalle y capturas: [ADMINISTRACION_1_3.md](ADMINISTRACION_1_3.md). Panel ejecutándose en `http://127.0.0.1:4173`; acceso de doble clic preparado en el proyecto.

## Actualización 1.4

- Ejecutable portátil Windows creado, formato PE y contenido x64 comprobados; prueba de integridad NSIS correcta. Archivo: `releases/desktop/SST-Administration-1.4.0-Windows-Portable.exe`. No se ejecutó aún en un Windows físico y no tiene certificado comercial de firma.
- Aplicación Mac Apple Silicon empaquetada, instalada en Applications del usuario y firma ad hoc verificada. Prueba real del paquete con inicio de sesión y consultas aprobada mientras el servidor 4173 estaba apagado; ninguna petición a localhost.
- Cloudflare Worker desplegado, secreto técnico cargado fuera de los paquetes y `/health` preparado. Petición a cambio de contraseña sin sesión rechazada con HTTP 401.
- Cambio de contraseña real desde Electron aprobado sobre un chofer temporal: anterior rechazada, nueva aceptada, auditoría verificada sin guardar contraseña. Se comprobaron gestión de choferes, informes demo separados, tres puntos e idiomas. El perfil temporal se dio de baja; no se cambiaron contraseñas existentes del piloto ni del administrador.
- 50 pruebas Firebase/dominio/recursos, 12 Worker, 7 Kotlin y 7 dominio/idiomas de escritorio aprobadas. Android 1.4 compilado y Lint sin errores; APK instalado en Galaxy A07 con símbolo sin letras.
- Paquete `app.asar` revisado: no contiene archivos privados de cuenta de servicio, `.local` ni claves de piloto. Los ejecutables no necesitan Node, Firebase CLI ni Wrangler en el computador final.
- Terminal abierta a petición del usuario con registros reales de compilación y pruebas. El servidor web provisional se detuvo.

Guía y limitaciones: [ESCRITORIO_Y_NUBE_1_4.md](ESCRITORIO_Y_NUBE_1_4.md).
