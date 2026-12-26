# SST Drivers 1.4.1 · Android, escritorio y nube

App Android en Kotlin/Jetpack Compose y aplicación administrativa de escritorio, conectadas al proyecto Firebase **drivers-sst**. Authentication y Firestore conservan el plan **Spark**. Cloudflare Workers añade las operaciones administrativas de contraseña. No se añadió método de pago ni se activó Cloud Functions.

Código privado: [Teemofizz/drivers-sst](https://github.com/Teemofizz/drivers-sst). Flujo de ramas, verificaciones y entrega: [CONTRIBUTING.md](CONTRIBUTING.md).

La versión 1.4.1 elimina el segundo logo de bienvenida en Android e incorpora un calendario propio en escritorio, con navegación por mes, año y día. Las fechas sin asistencia se pueden seleccionar y muestran un informe vacío; no bloquean el calendario. La versión Android 1.4.2 conserva la sesión Firebase activa al volver a abrir la app y recuerda el identificador SST si la sesión se cierra; no guarda contraseñas en las preferencias.

## Aplicación de escritorio para la compañía

- **Windows 10/11 x64:** `releases/desktop/SST-Administration-1.4.1-Windows-Portable.exe`. Copiar ese archivo al PC y hacer doble clic. No necesita Node, un navegador ni Terminal, y el Mac personal puede estar apagado.
- **Este Mac:** `/Users/jeremy/Applications/SST Administration.app`, abierta también mediante `Abrir Administracion SST.command`. ZIP en `releases/desktop/SST-Administration-1.4.1-macOS-arm64.zip`.
- Ambas necesitan internet para Firebase y Cloudflare. Cuenta administrativa existente: `admin-sst`, con su contraseña privada habitual.
- La interfaz viaja dentro de la aplicación; no depende de `localhost:4173`. El servidor web provisional se detuvo.
- Logo actualizado al símbolo sin letras. El administrador puede establecer una nueva contraseña, verla durante el cambio y copiarla. Las contraseñas existentes no se recuperan ni se guardan como texto legible.

Guía de uso y construcción: [desktop/README.md](desktop/README.md). Entrega, verificación y arquitectura: [docs/ESCRITORIO_Y_NUBE_1_4.md](docs/ESCRITORIO_Y_NUBE_1_4.md).

## Estado actual

- App Android `com.sst.drivers` registrada y conectada mediante `app/google-services.json`.
- Authentication habilitado; Firestore `(default)` en `us-central1`.
- Reglas de seguridad e índice de historial desplegados.
- Cuentas iniciales autorizadas: `admin-sst` (administrador) y `sst-prueba` (chofer).
- Claves aleatorias en **`.local/cuentas-piloto.json`**, con permisos privados y excluido del repositorio. No se guardan contraseñas en Firestore.
- Los tres puntos de Google Maps ya están configurados y habilitados: La Plantation (ubicada en Lucky Shopping Center, **350 m**), Princess Juliana Airport y oficina SST. Ver [ubicaciones](docs/UBICACIONES.md).
- Nueva interfaz en inglés por defecto, con selector EN/ES que conserva el idioma elegido. Incluye textos, errores, historial y administración.
- Historial en pantalla independiente, accesible desde el menú superior; no hay lista de registros ni botón de historial debajo del inicio.
- Versión 1.2: captura combinada de alta precisión bajo demanda, hasta 45 segundos, con diagnóstico de distancia, precisión, radio y hora. Errores separados para ubicación imprecisa, antigua o simulada; accesos a ajustes si falta permiso o ubicación.
- `sst-prueba` tiene cuatro jornadas históricas **DEMO**, que suman **27 h 30 min**, incluida una nocturna. Solo sirven para revisar la interfaz. La versión 1.2 las etiqueta y las excluye de los totales laborales reales; el administrador ve sus horas en un total demo separado.
- Versión 1.3: logo original de St Maarten Sightseeing Tours integrado y nueva sección **Manage drivers / Gestionar choferes**: editar nombre, suspender/reactivar y eliminar con conservación del historial. Identificadores y roles no se editan; no se suspende ni elimina una cuenta con jornada abierta.
- El frontend compartido se desarrolla en [`admin-local/`](admin-local/README.md); desde 1.4, la distribución para la compañía es la aplicación empaquetada en [`desktop/`](desktop/README.md). El panel con puerto queda únicamente como herramienta de desarrollo.

Consulta [docs/ESTADO_FIREBASE.md](docs/ESTADO_FIREBASE.md) y [docs/VALIDACION.md](docs/VALIDACION.md).

Para continuar en otro equipo: [resumen técnico y migración](docs/MIGRACION_Y_CONTINUIDAD.md). Para instalar y validar el GPS real: [prueba en teléfono físico](docs/PRUEBA_TELEFONO_FISICO.md).

## Probar ahora

1. Abre esta carpeta en Android Studio y espera la sincronización.
2. Selecciona `app` y el dispositivo `SST_Drivers_API_36`; pulsa **Run ▶**.
3. Entra con `admin-sst` y su clave del archivo privado. Puedes consultar informes, crear choferes y configurar los puntos.
4. Los puntos proporcionados ya están habilitados. Desde **Attendance locations / Puntos de asistencia** puedes revisarlos y ajustar su área de registro si fuera necesario. El radio configurado es 150 m.
5. Cambia de idioma con el selector **EN / ES** de la cabecera. Usa el menú de la esquina superior izquierda para abrir **Work history / Historial de trabajo** en su propia pantalla.
6. Entra con `sst-prueba` para ver el flujo de chofer. Para marcar asistencia, usa un teléfono físico con internet y GPS preciso dentro de un punto habilitado. Android identifica como simuladas ciertas ubicaciones del emulador y esas marcaciones se rechazan.

APK: `app/build/outputs/apk/debug/app-debug.apk`. Para distribución privada operativa, genera un APK firmado desde **Build > Generate Signed Bundle / APK > APK** y conserva la misma clave para actualizaciones. No hace falta publicar en una tienda.

## Comportamiento

- Chofer: cuenta individual, pantalla de inicio con estado, botón grande de entrada/salida y confirmación. No muestra el acumulado del día.
- Comprobación de ubicación bajo demanda: muestra si el GPS está dentro de una zona permitida y su precisión, sin registrar asistencia. Los tres puntos tienen acceso a sus enlaces de Maps.
- Historial independiente y menú superior; botón Atrás de Android devuelve al inicio. Al cambiar de idioma no se cierra la sesión. Inglés es el valor inicial, incluso si el teléfono usa español.
- Historial: 30 jornadas por página. Las horas solo se muestran para jornadas terminadas antes de hoy en Saint Maarten; una jornada que termina hoy no muestra duración hasta mañana.
- Administrador: informe por fecha, total de la flota y por chofer, jornadas abiertas, alta de choferes y edición de puntos.
- Cada cuenta usa un UID único de Firebase Authentication y un identificador SST único. Los emails internos tienen forma `sst-001@drivers.sst.invalid`; no se usan para recibir correo.
- Las entradas y salidas requieren internet y ubicación. Solo se consulta GPS al marcar, sin seguimiento en segundo plano.
- La consulta de ubicación aprovecha el proveedor combinado de Google Play services (GPS y otras fuentes disponibles). Espera una lectura de hasta 50 m de precisión; no amplía los radios para aceptar una señal deficiente. No requiere una API de Maps de pago.
- Ambas marcaciones requieren estar en cualquiera de los tres puntos. Se exige precisión de 50 m o menos y que todo el círculo de incertidumbre quede dentro del radio.
- Horas guardadas por el servidor mediante `serverTimestamp`, comprobadas en las reglas contra `request.time`. Las transacciones vinculan jornada, estado y recibo; los reintentos conservan el mismo identificador. Espera mínima: 30 segundos entre marcaciones.
- Zona horaria: `America/Lower_Princes` (UTC−4). Los informes reparten un turno nocturno entre los días correspondientes. Los minutos se redondean hacia abajo por segmento; no aplica reglas de nómina, descansos ni horas extras automáticas.

## Seguridad y límites

Las reglas permiten a cada chofer leer sus propios registros y actualizar exclusivamente su estado mediante una marcación válida. No puede editar fechas, identidad, rol ni registros anteriores. El administrador necesita simultáneamente un custom claim `admin: true` y un perfil activo con rol `admin`. Un registro público en Authentication no concede acceso a los datos: hace falta un perfil creado por el administrador.

Los totales se calculan en la app a partir de las marcas del servidor. La app obtiene la fecha de referencia mediante una escritura y lectura de hora del servidor; el reloj del teléfono no define la fecha de las marcaciones.

La validación GPS comprueba la distancia también en las reglas de Firestore, no solo en la interfaz. Un teléfono o cliente manipulado puede falsear los datos de ubicación: no es una garantía contra fraude en dispositivos modificados. La prueba de presencia real debe hacerse en campo.

La app usa lecturas del servidor y caché en memoria, sin base persistente de Firestore en el teléfono. Una operación sin conexión no se presenta como registrada. Las claves de piloto quedan en un archivo local privado; entrégalas únicamente a las personas autorizadas.

**Spark es gratuito dentro de sus cuotas**. No se vinculó una cuenta de facturación. Si se agotan las cuotas, el servicio puede limitar operaciones en vez de cobrar automáticamente. Es apropiado para este grupo pequeño; los informes históricos amplios pueden consumir más lecturas. Referencias: [plan Spark](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) y [cuotas Firestore](https://firebase.google.com/docs/firestore/quotas).

## Operación de cuentas

- Crea choferes desde el administrador. Identificador: 3–30 letras minúsculas, números o guiones; clave: 8–128 caracteres.
- El alta utiliza una sesión de Authentication secundaria, por lo que conserva la sesión del administrador.
- Para suspender un chofer, un operador autorizado puede establecer `users/{uid}.active = false` en la consola y deshabilitar su usuario de Authentication. Las reglas rechazan nuevas marcaciones y consultas de historial cuando el perfil está inactivo.
- El administrador puede gestionar el nombre y acceso desde Android o desde el panel local. Las operaciones guardan hora del servidor y administrador responsable. Eliminar hace una baja lógica (`active=false`, `deletedAt`, `deletedBy`), conserva historial y reserva el identificador; no borra el usuario de Firebase Authentication. La baja no se puede revertir desde la app. Para una suspensión temporal usar el interruptor de acceso.
- Para restablecer claves, el administrador utiliza **Change password / Cambiar contraseña**, confirma su propia contraseña y establece la nueva mediante Cloudflare. Se guarda auditoría sin contraseñas. Los correos sintéticos no reciben mensajes de recuperación.
- No hay cierre automático ni corrección de jornadas desde la app. Acordar y documentar el procedimiento de correcciones por un operador autorizado antes de usar los datos para control laboral.

## Desarrollo y despliegue gratuito

Requisitos: Android Studio con JDK integrado, SDK Platform 36.1 y teléfono API 26 o superior. `local.properties` apunta al SDK local y no se versiona.

```sh
./gradlew assembleDebug lintDebug
firebase deploy --only firestore --project drivers-sst
```

`firebase.json` solo despliega Firestore. No incluye servicios de pago. Para otra instalación, registra la app Android, habilita correo/contraseña, crea Firestore en producción y descarga la configuración. Las herramientas administrativas están en `scripts/`; `npm --prefix scripts ci` instala Firebase Admin SDK. `scripts/provision-pilot.cjs` utiliza una sesión de Firebase CLI autorizada y requiere `FIREBASE_TOOLS_MODULE` apuntando a ese módulo. No imprime claves ni genera cuentas de servicio.

## Pruebas

```sh
npm --prefix firebase-tests ci
firebase emulators:exec --only firestore --project demo-sst-spark 'npm --prefix firebase-tests test'
```

La versión instalada de Firebase CLI necesita Java 25 para el emulador Firestore; Android Studio compila con su propio JDK. La suite reúne 28 pruebas de reglas ejecutadas contra Firestore emulado (incluidos los tres puntos reales), 8 pruebas de cálculo/geografía y 2 comprobaciones de traducciones completas y sus formatos. No usa recursos reales ni facturación.

`firebase-tests/smoke-cloud.cjs` verifica las dos cuentas de piloto contra el proyecto real sin crear jornadas ni ubicaciones. Ejecutarlo desde `firebase-tests/` en un equipo autorizado con el archivo privado de claves disponible.

Ver [docs/PILOTO.md](docs/PILOTO.md) para las pruebas en teléfonos y [docs/PRUEBA_ANDROID_STUDIO.md](docs/PRUEBA_ANDROID_STUDIO.md) para abrir el emulador.

Detalle de la mejora y de los datos de demostración: [docs/ACTUALIZACION_1_2.md](docs/ACTUALIZACION_1_2.md).

Las pruebas Android en `app/src/androidTest/` comprueban la navegación independiente del historial, el cambio EN/ES y su persistencia al recrear la actividad. Usan la cuenta de piloto mediante argumentos de instrumentación; sus claves no se incluyen en el APK.
