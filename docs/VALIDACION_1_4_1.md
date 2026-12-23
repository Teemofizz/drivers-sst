# Entrega 1.4.1

## Cambios

- Android conserva el logo de la cabecera y elimina la imagen repetida de la tarjeta de bienvenida.
- Escritorio incorpora un selector de fecha propio, con mes, año, día anterior y siguiente. Funciona también al consultar días sin asistencia.
- Repositorio privado independiente, ramas `codex/`, hook de revisión de archivos preparados y verificaciones automáticas de fuente en GitHub. Los instaladores se distribuyen mediante Releases.

La interfaz anterior utilizaba un campo de fecha nativo sin restricciones mínimas o máximas. El código no bloqueaba fechas por falta de datos. Se reemplaza ese selector para ofrecer una navegación visible y uniforme en Electron; no se atribuye el fallo observado a la ausencia de registros.

## Verificación

- 12 pruebas de fechas, informes, gestión de cuentas e idiomas del frontend aprobadas.
- 12 pruebas del API de Cloudflare aprobadas; no hubo cambios de backend ni despliegues nuevos.
- Electron real: inicio de sesión, cambio de mes y año, día anterior/siguiente, consulta de `2099-02-17` sin registros (cero horas), consulta de jornadas DEMO existentes e interfaz en inglés y español. Sin creación de asistencia ni edición de cuentas.
- Android: compilación de APK y APK de prueba, pruebas unitarias y lint aprobados. Prueba Compose en emulador confirma un solo logo visible tanto en inglés como en español.
- APK 1.4.1 instalado y abierto en el Samsung Galaxy A07 conectado, conservando los datos de la instalación.

Capturas: [Android EN](screenshots/login-single-logo-en.png), [Android ES](screenshots/login-single-logo-es.png), [calendario EN](screenshots/desktop-calendar-en.png), [calendario ES](screenshots/desktop-calendar-es.png).

Se construyeron Windows portátil x64 y ZIP macOS arm64. La ejecución en un Windows físico sigue pendiente; una construcción desde macOS no sustituye esa comprobación. El APK es una compilación de depuración para las pruebas actuales.
