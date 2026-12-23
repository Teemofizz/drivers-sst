# Prueba de aceptación en teléfonos

Usar las cuentas autorizadas y distinguir los registros de prueba de los laborales.

1. Revisar los tres puntos ya habilitados según [UBICACIONES.md](UBICACIONES.md), con radio 150 m. Probar los límites físicamente.
2. Entrar como `admin-sst` y `sst-prueba` con las claves del archivo privado. Comprobar que sus pantallas y permisos son distintos.
3. En un punto, registrar entrada y comprobar el mensaje de éxito y el estado. Esperar 30 segundos y registrar salida. Comprobar sitios y fechas en historial.
4. Fuera de los radios, con GPS desactivado, permiso aproximado, ubicación simulada o sin internet, no debe guardarse asistencia ni mostrarse éxito.
5. Interrumpir la conexión durante una marcación y reintentar: debe quedar una sola jornada. Probar también dos teléfonos con el mismo chofer.
6. No deben aparecer horas acumuladas del día en la pantalla del chofer. Las jornadas que terminaron ayer deben mostrar duración; las que terminaron hoy la mostrarán mañana.
7. Administrador: consultar horas actuales y pasadas, totales por chofer y total de la flota. Un turno 23:00–02:00 local aporta 60 minutos al primer día y 120 al segundo.
8. Crear un chofer desde el administrador sin perder la sesión administrativa. No debe permitirse reutilizar un identificador existente.
9. Suspender un perfil en Firestore y deshabilitar su usuario en Authentication: se deben rechazar nuevas operaciones. Una cuenta de Authentication sin perfil no accede a los datos.
10. Probar texto ampliado, permiso denegado, reanudación desde ajustes y reinicio de la app durante la captura GPS.
11. Generar e instalar APK firmado propio; probar una actualización con la misma firma.

El emulador permite probar arranque, interfaz y conexión a Firebase. Para presencia geográfica, utilizar un teléfono físico. No habilitar ubicaciones supuestas solo para hacer pasar la prueba.

Spark no requiere método de pago. Si se alcanza una cuota gratuita, las operaciones pueden quedar limitadas; controlar el uso desde Firebase sin cambiar de plan.

12. Confirmar que la app abre en inglés en la primera instalación; cambiar a español desde EN, reiniciar y verificar que se conserva. Comprobar errores y administración en ambos idiomas.
13. Desde el menú superior, abrir el historial y volver con la flecha o el botón Atrás. No debe aparecer contenido del historial debajo del inicio.
