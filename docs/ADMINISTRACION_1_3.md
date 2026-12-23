# SST Drivers 1.3: administración y marca

## Uso en el computador

La administración local está en `admin-local/` y escucha en **http://127.0.0.1:4173**. Se abre con doble clic en `Abrir Administracion SST.command`, dentro de `/Users/jeremy/Documents/Drivers SST`. Si ya está ejecutándose, el acceso reutiliza la página existente. Si no, instala dependencias cuando faltan, compila e inicia el panel en el navegador. Mantener abierta la ventana de Terminal que lo ejecuta; Control+C detiene ese servidor.

Usar la misma cuenta **admin-sst** y su contraseña privada existente. Un chofer no puede entrar a este apartado. El panel permite gestionar choferes, consultar informes por fecha y modificar los tres puntos de asistencia. Inglés inicial y español seleccionable. El logo original del usuario aparece en el acceso y la barra lateral.

Es una interfaz local conectada al mismo Firebase: **necesita internet** para autenticar y sincronizar con Android. No crea una segunda base de datos, no publica un sitio en Hosting ni requiere instalar Android Studio para utilizar el panel. Requiere Node y un navegador actualizado. Instrucciones completas en [admin-local/README.md](../admin-local/README.md).

## Uso en Android

La versión 1.3.0 (código 4) está instalada en el Galaxy A07. Entrar como administrador y abrir **Manage drivers / Gestionar choferes**. Incluye búsqueda, nombre, identificador, acceso habilitado/suspendido, jornada abierta y botones para editar o eliminar.

La edición permite cambiar el nombre y suspender/reactivar el acceso. El identificador y el rol permanecen fijos. Un cambio de nombre se aplica al perfil y a nuevas marcaciones; no reescribe el nombre guardado en registros anteriores.

Eliminar requiere confirmación, bloquea el acceso a los datos SST y retira al chofer del listado operativo. **Es una baja lógica**, no un borrado de Firebase Authentication: conserva UID, identificador, historial y responsable de la operación. El identificador no se puede reutilizar ni se ofrece recuperación de una baja desde la app. Para una interrupción temporal usar suspensión, que sí permite reactivación.

Para evitar que queden horas acumulándose sin poder registrar salida, no se puede suspender ni eliminar a un chofer con jornada abierta. Debe cerrarla primero. No se agregó cierre ni corrección de marcaciones desde administración.

## Datos y autorización

- Edición/suspensión: `users/{uid}` cambia exclusivamente `name`, `active`, `updatedAt` y `updatedBy`.
- Baja: `active=false`, `deletedAt`, `deletedBy`, `updatedAt` y `updatedBy`.
- Fechas de auditoría mediante hora del servidor; actor igual al UID del administrador autenticado.
- Solo administradores con claim firmado `admin: true` y perfil administrativo activo pueden ejecutar estas acciones. No pueden modificar su propio perfil ni otro administrador desde la gestión de choferes.
- Las reglas impiden cambiar identificadores, roles, jornadas o registros históricos mediante esta función. Un chofer no puede editar ni eliminar perfiles, aunque use otro cliente.
- Los perfiles dados de baja permanecen de solo lectura para administración; el panel local ofrece «Mostrar choferes eliminados».

Se desplegaron únicamente las reglas de Firestore. La configuración sigue en Spark sin añadir facturación, Cloud Functions ni Hosting. Se registró una app web gratuita **SST Local Admin**, ID `1:102779701266:web:98bca5fb273077349b30cb`, en el proyecto existente `drivers-sst`.

## Archivos

| Área | Archivos |
| --- | --- |
| Android | `SparkRepository.kt`, `SstViewModel.kt`, `MainActivity.kt`, traducciones EN/ES |
| Marca Android | `app/src/main/res/drawable/sst_logo.png` y manifiesto |
| Panel | `admin-local/src/main.js`, `firebase.js`, `domain.js`, `i18n.js`, `style.css` |
| Configuración pública | `admin-local/src/firebase-config.json` |
| Marca panel | `admin-local/public/sst-logo.png` |
| Servidor local | `admin-local/vite.config.js`, `package.json` y lockfile |
| Acceso Mac | `Abrir Administracion SST.command` |
| Reglas y pruebas | `firestore.rules`, `firebase-tests/rules.test.cjs`, `admin-local/test/`, pruebas Android |

El logo es una copia fiel del PNG proporcionado; no se redibujó ni modificó. No hay contraseñas de piloto ni credenciales administrativas de Google en el código del panel. La configuración de Firebase web es pública; las reglas siguen determinando el acceso.

## Verificación

- Android: compilación y Lint sin errores, 7 pruebas unitarias Kotlin aprobadas.
- Firebase: 49 pruebas aprobadas, incluidas edición/suspensión/baja con auditoría, restricciones por rol, protección de jornadas abiertas y conservación de historial.
- Panel: 7 pruebas de dominio, informes, protección de estados, textos escapados y cobertura de idiomas aprobadas.
- Navegador real automatizado: chofer rechazado; administrador crea un chofer temporal, cambia su nombre, suspende y comprueba rechazo de datos en Firebase, reactiva y comprueba acceso, elimina y comprueba el bloqueo y la auditoría. También se verificaron informes DEMO separados, tres ubicaciones, logo, idioma persistente, diseño estrecho y cierre de sesión. No se modificaron choferes existentes durante esa comprobación.
- Dependencias de producción del panel: auditoría npm sin vulnerabilidades reportadas en esta ejecución.
- Interfaz Android: prueba completa aprobada en el emulador con otro chofer temporal propio: alta preparatoria, edición del nombre, suspensión, reactivación y baja; auditoría comprobada en Firebase y captura final guardada. El primer intento no pudo iniciar sesión durante la conexión inicial del emulador; al completar la conexión, la ejecución final pasó sin cambios adicionales en la app.

Capturas: [acceso](screenshots/admin-local-login.png), [choferes](screenshots/admin-local-drivers.png), [informe](screenshots/admin-local-report.png), [ubicaciones](screenshots/admin-local-sites.png), [vista estrecha en español](screenshots/admin-local-mobile-es.png), [gestión en Android](screenshots/android-manage-drivers.png).

Las cuentas creadas específicamente para verificar la gestión se dan de baja al terminar. Las pruebas no registran horas, no alteran ubicaciones y no editan los choferes existentes. El script de aceptación del panel solo se ejecuta con autorización explícita mediante la variable `SST_LIVE_ADMIN_TEST=1`; no se ejecuta al abrir el software.
