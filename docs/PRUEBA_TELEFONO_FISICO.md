# Prueba de ubicación en teléfono físico

## Estado de preparación

El APK de prueba 1.2.0 está en `app/build/outputs/apk/debug/app-debug.apk` y usa Firebase `drivers-sst`. Se instaló correctamente por ADB en el Samsung Galaxy A07 (SM-A075M), Android 16/API 36, conservando sesión y permisos. El permiso preciso está concedido. El diagnóstico físico obtuvo precisión de unos 13 m y rechazó una posición fuera de los tres sitios; el usuario confirmó que estaba fuera de la oficina. Falta validar entrada/salida reales dentro del lugar autorizado. Detalle en [ACTUALIZACION_1_2.md](ACTUALIZACION_1_2.md).

## Conectar e instalar

1. Usar un Android 8.0 o posterior, desbloqueado, con un cable USB de datos. El modo «Transferir archivos / Android Auto» no sustituye a la depuración USB.
2. En Ajustes → Acerca del teléfono (en algunos modelos, Información de software), pulsar siete veces Número de compilación. Introducir el PIN si Android lo solicita.
3. En Opciones de desarrollador, activar Depuración USB. Reconectar y aceptar «Permitir depuración USB» para esta computadora.
4. Comprobar con `adb devices -l`: el estado debe ser `device`. `unauthorized` significa que falta aceptar el aviso; una lista vacía significa que aún no hay conexión ADB. Probar otro cable/puerto si no aparece.
5. En Android Studio abrir el proyecto, seleccionar `app`, elegir el teléfono físico y pulsar Run. Alternativamente, instalar el APK con los comandos siguientes, sustituyendo SERIAL por el identificador observado:

```sh
/Users/jeremy/Library/Android/sdk/platform-tools/adb devices -l
/Users/jeremy/Library/Android/sdk/platform-tools/adb -s SERIAL install -r 'app/build/outputs/apk/debug/app-debug.apk'
/Users/jeremy/Library/Android/sdk/platform-tools/adb -s SERIAL shell am start -W -n com.sst.drivers/.MainActivity
```

Si la firma de una instalación anterior es distinta, detenerse y revisar; desinstalar borraría la sesión y los datos locales. Esta versión tiene firma de depuración.

Referencia: [conectar un dispositivo físico a Android Studio](https://developer.android.com/studio/run/device).

## Primera prueba en la oficina

1. Activar internet y Ubicación/GPS. Usar la cuenta de chofer `sst-prueba` y su contraseña privada; esta cuenta distingue la prueba de una jornada laboral real.
2. Pulsar **Check my location / Comprobar mi ubicación**. Cuando Android solicite acceso, elegir **Ubicación precisa** y **Mientras se usa la aplicación**. No necesita acceso permanente.
3. Esperar el resultado dentro de la oficina SST. Si el GPS falla dentro del edificio, acercarse a un lugar seguro con cielo visible y volver a comprobar. Este botón no inicia horas.
4. Confirmar que la app reconoce una zona permitida. La oficina está configurada en `18.0419942, -63.1192419`, con radio 150 m. La precisión debe ser de 50 m o mejor y distancia al centro + precisión debe ser menor o igual a 150 m. No se aceptan ubicaciones simuladas ni lecturas de más de 30 segundos.
5. Pulsar **Check in / Registrar entrada** y aceptar la confirmación. Esperar el mensaje de éxito y que el botón cambie a salida. Si muestra un error o no confirma, no dar la entrada por registrada.
6. Mantener la jornada abierta durante la prueba. Para cerrarla, permanecer o regresar a cualquiera de los tres puntos permitidos y pulsar **Check out / Registrar salida**, confirmando. Esperar al menos 30 segundos desde la entrada. Alejarse de la zona no cierra automáticamente la jornada; fuera de la zona tampoco se permite marcar salida.
7. Abrir **Work history / Historial de trabajo** desde el menú superior. Comprobar una sola jornada y sus marcas. El chofer no ve horas del día actual; la duración de la jornada cerrada aparecerá cuando corresponda a un día anterior en Saint Maarten.
8. En la cuenta `admin-sst`, revisar el informe de la fecha local y el registro del chofer de prueba. El administrador sí puede consultar las horas del día.

El perfil `sst-prueba` ya tiene cuatro jornadas históricas DEMO (27 h 30 min). Estas permiten ver el historial con valores sin declarar trabajo real. En el informe administrativo se muestran por separado y quedan excluidas de los totales laborales. Revisar las fechas 18–21 de diciembre de 2026 para estos ejemplos; no confundirlas con las marcaciones reales del piloto.

Los tres centros y enlaces están en [UBICACIONES.md](UBICACIONES.md). No ajustar coordenadas o radios para forzar una prueba positiva: primero verificar el pin real, la distancia y la precisión obtenida.

## Casos de rechazo y evidencia

- Fuera del área permitida: la comprobación informa que no se permite marcar. No debe crearse otra entrada ni cerrarse una jornada.
- GPS apagado, permiso denegado o sin internet: debe aparecer un error; no debe mostrarse éxito.
- Tras un error de conexión, reintentar y comprobar que solo exista una marcación. El identificador de reintento evita duplicados.
- Cambiar EN/ES, reiniciar y comprobar que conserva idioma y sesión. El historial debe continuar en una pantalla separada.

Anotar modelo/versión de Android, lugar, hora local, precisión y distancia mostradas, resultado de entrada/salida y comprobación del administrador. No compartir contraseñas ni coordenadas personales en capturas. La aceptación requiere confirmar los registros del servidor, además del mensaje de la pantalla.

Después de instalar, el cable y Android Studio no son necesarios para marcar: basta con internet, GPS y permiso de ubicación mientras se usa la app. El proyecto continúa usando el plan gratuito Spark; no se requiere un método de pago.
