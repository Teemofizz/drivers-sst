# Entrega 1.4: aplicación de escritorio y Cloudflare

## Archivos entregados

| Destino | Archivo |
| --- | --- |
| Windows compañía | `releases/desktop/SST-Administration-1.4.0-Windows-Portable.exe` |
| Guía Windows | `releases/desktop/LEEME-WINDOWS.txt` |
| Comprobación de transferencia | `releases/desktop/SHA256SUMS.txt` |
| Mac Apple Silicon | `releases/desktop/SST-Administration-1.4.0-macOS-arm64.zip` |
| App instalada en este Mac | `/Users/jeremy/Applications/SST Administration.app` |
| Android piloto | `releases/android/SST-Drivers-1.4.0-debug.apk` |
| Símbolo sin letras | `assets/brand/sst-symbol.png` |

El Windows portátil contiene el runtime y la interfaz. Copiar únicamente el `.exe` al Windows 10/11 de 64 bits y abrirlo. No requiere Node, npm, Android Studio, navegador ni una Terminal abierta. Necesita internet y la cuenta SST. No lleva contraseñas incorporadas. El ejecutable y sus archivos interiores se comprobaron como PE/Windows y su archivo NSIS pasó la prueba de integridad. **No se ejecutó sobre un Windows físico en esta sesión y no tiene certificado comercial de firma de código.**

## Qué cambió respecto a localhost

Antes, Vite servía la interfaz desde el puerto 4173. Esa era una interfaz web local de desarrollo, aunque Firebase ya guardaba los datos en la nube.

Ahora, Electron incluye esa interfaz dentro de la aplicación, la abre en una ventana propia y la carga con `sst://admin`. El servidor provisional del puerto 4173 se detuvo. La prueba del paquete Mac inició sesión y consultó choferes, informes y las tres ubicaciones con ese puerto apagado y sin peticiones a localhost. El computador de la compañía no necesita que el Mac personal esté encendido.

El frontend compartido sigue en `admin-local` para desarrollo. `desktop/main.cjs` incorpora aislamiento de contexto, sandbox del renderer, Node deshabilitado en la interfaz, política de contenido y navegación restringidas. Los enlaces permitidos de Maps pueden abrir un navegador externo, pero no convierten la aplicación en un panel alojado en un puerto.

## Contraseñas administrativas

Firebase Authentication no devuelve la contraseña actual de un usuario. Se añadió **Cambiar contraseña** en escritorio y Android:

1. Seleccionar un chofer no eliminado.
2. Escribir o generar una nueva contraseña de 8–128 caracteres.
3. Mostrarla mediante el interruptor, si hace falta, y confirmar la contraseña del administrador.
4. Cloudflare valida la sesión, claim administrativo, perfil activo y privilegios actuales en Authentication; exige autenticación de los últimos cinco minutos.
5. Actualiza exclusivamente al chofer seleccionado. No permite restablecer administradores ni perfiles eliminados.
6. Presenta una confirmación donde se puede mostrar/copiar la nueva contraseña. Al cerrar, no queda guardada en preferencias, Firestore ni archivos de la aplicación.

No se habilitó consulta de contraseñas antiguas ni se creó un listado de claves legibles. Si se pierde la nueva, el administrador establece otra. La suspensión y la eliminación conservan su comportamiento independiente del cambio de contraseña.

El registro de auditoría se crea en `users/{uid}/adminActions/{requestId}` con acción `PASSWORD_RESET`, actor, destinatario y hora del servidor; nunca incluye contraseña. Es inmutable para los clientes. Los reintentos conservan identificador por contraseña seleccionada. Si la contraseña cambia pero falla la confirmación de auditoría, la respuesta distingue ese resultado parcial.

## Arquitectura cloud

- Firebase `drivers-sst`: Authentication, Firestore, perfiles, asistencia y auditoría. Sigue en Spark.
- Cloudflare Worker `sst-admin-api`: `https://sst-admin-api.jeremyrestrepo16-b19.workers.dev`.
- Salud: `/health`. Operación protegida: `POST /api/v1/drivers/{uid}/password`, con ID token Firebase y JSON.
- JWT Firebase verificado mediante biblioteca JOSE y claves públicas oficiales de Google; issuer y audience limitados a `drivers-sst`.
- Identidad técnica `sst-admin-password@drivers-sst.iam.gserviceaccount.com`, rol propio con solo `firebaseauth.users.get` y `firebaseauth.users.update`. No tiene permisos de facturación, borrado de usuarios ni base de datos.
- La clave técnica se guarda como secreto `FIREBASE_SERVICE_ACCOUNT` en el Worker. La copia del operador está en `.local/cloudflare/`, con permisos privados y fuera del repositorio/paquetes. El Worker usa el ID token del administrador para acceder a perfiles y escribir auditoría bajo las reglas de Firestore.
- CORS limitado al origen de la app de escritorio y al panel de desarrollo. Android usa el mismo endpoint por HTTPS con su sesión administrativa.
- Sin Cloud Functions, Hosting, bases nuevas ni método de pago añadido. No se activó un plan de pago; aplican las cuotas gratuitas de Workers y Firebase.

## Validación

- 50 pruebas de Firebase/dominio/recursos aprobadas, incluida auditoría de contraseñas de solo administrador, inmutable y sin campo de contraseña.
- 12 pruebas Worker aprobadas: autenticación, perfil, privilegios vigentes, sesión reciente, destinos permitidos, CORS, límites del cuerpo, reintentos y resultados parciales.
- 7 pruebas Kotlin aprobadas; Android compilado y Lint sin errores. APK 1.4 instalado en el Galaxy A07.
- 7 pruebas de dominio/idiomas de escritorio aprobadas.
- Prueba real Electron: chofer rechazado; administrador crea un chofer temporal, cambia su contraseña mediante Cloudflare, comprueba rechazo de la anterior y acceso con la nueva, verifica auditoría sin contraseñas, prueba gestión y da de baja ese perfil. No se cambiaron contraseñas de choferes existentes ni del administrador.
- Paquete Mac instalado fuera de Documents, firma ad hoc verificada. Inicio de sesión, consultas y navegación del paquete real comprobados con el servidor local detenido.
- Windows: formato PE y contenido portátil comprobados; prueba de integridad del ejecutable correcta. Pendiente validación de apertura y uso en el Windows físico de la compañía.

La compilación Mac en Documents recibió metadatos de Finder que interferían con la firma. Se generó la distribución en una carpeta temporal y se instaló en Applications del usuario, donde su firma se verificó. El ZIP válido se conserva en el proyecto. Esto no afectó al ejecutable Windows.

## Marca y Terminal

El icono ahora utiliza solo el símbolo, sin iniciales separadas ni el pie de letras. La variante se preparó con `imagegen`; archivo, método y prompt en [assets/brand/README.md](../assets/brand/README.md).

`Ver trabajo en Terminal.command` muestra registros reales de construcción y validación. Se abrió a petición del usuario. Sus archivos están en `/private/tmp/sst-windows-final-build.log`, `/private/tmp/sst-mac-desktop-final-build.log` y `/private/tmp/sst-v14-desktop-validation.log`. No contiene claves de servicio ni contraseñas. Cerrar esa ventana de observación no detiene los servicios de nube ni la app.

## Mantenimiento

El código del servicio y sus pruebas están en `cloudflare-api/`; las herramientas de identidad mínima, en `scripts/provision-password-service.cjs`. Desplegar solo el Worker correspondiente y mantener el secreto fuera de los artefactos. Las credenciales de Firebase CLI y Wrangler pertenecen al equipo del operador, no al ejecutable.

Al cambiar de operador o de cuenta de la compañía, transferir el acceso administrativo a Firebase y Cloudflare y rotar el secreto de servicio por un medio privado. El usuario final solo necesita el ejecutable y su cuenta SST.

Referencias oficiales: [administración de usuarios Firebase](https://firebase.google.com/docs/auth/admin/manage-users), [sesiones y revocación](https://firebase.google.com/docs/auth/admin/manage-sessions), [API de actualización de cuentas](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/projects.accounts/update), [límites de Workers](https://developers.cloudflare.com/workers/platform/limits/).
