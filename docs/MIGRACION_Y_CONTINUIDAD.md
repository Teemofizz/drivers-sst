# Entrega técnica y migración de SST Drivers

## Ubicación y arquitectura

Carpeta actual en este Mac: `/Users/jeremy/Documents/Drivers SST`. Abrir esta carpeta directamente en Android Studio. La aplicación Android es nativa, Kotlin con Jetpack Compose, paquete `com.sst.drivers`, versión `1.4.0` (código 5), mínimo Android 8.0/API 26, SDK de compilación 36.1 y objetivo 36. Desde 1.4 también se entrega una aplicación de escritorio empaquetada y un servicio Cloudflare.

El backend de cuentas/datos está en Firebase, proyecto **drivers-sst**: Authentication con correo/contraseña y Firestore `(default)` en **us-central1**. Cloudflare Workers añade la API de cambio de contraseñas; no hay Cloud Functions ni un servidor dependiente del Mac personal. Se eligieron planes gratuitos y no se añadió un método de pago. Las cuotas gratuitas siguen aplicando.

Cambiar de computadora no requiere trasladar los usuarios o registros de Firestore si se conserva el mismo proyecto Firebase. Copiar el código no equivale a copiar la base de datos. Una migración a otro proyecto Firebase requeriría un trabajo separado para usuarios, perfiles, claims administrativos, registros, reglas, índices y configuración Android.

## Archivos principales

| Ruta | Responsabilidad |
| --- | --- |
| `app/src/main/java/com/sst/drivers/MainActivity.kt` | Pantallas Compose, permisos, inicio, historial y administración |
| `app/src/main/java/com/sst/drivers/SstViewModel.kt` | Estado, acciones, GPS bajo demanda y reintentos |
| `app/src/main/java/com/sst/drivers/FreshLocation.kt`, `LocationPolicy.kt` | Captura combinada de alta precisión y política de aceptación compartida |
| `app/src/main/java/com/sst/drivers/WorkTime.kt` | Cálculo de horas por día y exclusión de registros DEMO de totales reales |
| `app/src/main/java/com/sst/drivers/SparkRepository.kt` | Authentication, consultas y transacciones Firestore, geocercas e informes |
| `app/src/main/java/com/sst/drivers/FirebaseStore.kt` | Cliente Firestore con caché en memoria |
| `app/src/main/java/com/sst/drivers/AppLanguage.kt` | Inglés inicial y selección persistente EN/ES |
| `app/src/main/res/values/strings.xml`, `values-es/strings.xml` | Textos de ambos idiomas |
| `app/google-services.json` | Configuración Android del proyecto Firebase; excluida de Git |
| `firestore.rules`, `firestore.indexes.json` | Autorización, validación de marcaciones e índice de historial |
| `firebase.json`, `.firebaserc` | Despliegue Firestore y proyecto predeterminado |
| `config/attendance-sites.json` | Tres ubicaciones aprobadas, enlaces y radios |
| `scripts/` | Herramientas administrativas y configuración de ubicaciones |
| `firebase-tests/` | Pruebas de reglas, cálculos, traducciones y acceso real |
| `app/src/androidTest/` | Pruebas Android de navegación e idiomas |
| `docs/` | Estado, validación, capturas y guías de prueba |
| `admin-local/` | Panel para computador: choferes, informes y ubicaciones con acceso administrativo |
| `Abrir Administracion SST.command` | Acceso de doble clic en Mac para iniciar o abrir el panel local |
| `desktop/` | Aplicación Electron de escritorio, sin puerto web local |
| `cloudflare-api/` | Servicio de contraseñas, configuración Wrangler y pruebas |
| `releases/desktop/` | Ejecutable portátil Windows y ZIP Mac para entregar |

Las cuentas de piloto son `sst-prueba` y `admin-sst`. Las contraseñas se guardan en `.local/cuentas-piloto.json`, archivo privado excluido de Git. No están incluidas en este documento ni se almacenan como texto en Firestore. Cada chofer tiene UID de Authentication e identificador SST único; los correos internos sintéticos no reciben recuperación por email.

## Reglas funcionales implementadas

- Entradas y salidas dentro de La Plantation, Princess Juliana Airport u oficina SST; radio actual 150 m. Coordenadas exactas en [UBICACIONES.md](UBICACIONES.md).
- GPS real bajo demanda, sin seguimiento en segundo plano. Precisión máxima 50 m, lectura de hasta 30 segundos, rechazo de ubicaciones simuladas y comprobación de distancia más incertidumbre dentro del área.
- Se requiere conexión. Las fechas se guardan con hora del servidor; jornada, estado del usuario y recibo se enlazan en una transacción. Reintentos con identificador persistido y espera mínima de 30 segundos entre marcas.
- Chofer: inicio simple, comprobación de ubicación, entrada/salida con confirmación e historial separado. No ve acumulado del día. Las duraciones solo aparecen para jornadas terminadas antes de hoy.
- Administrador: informes, totales, jornadas abiertas, alta de choferes y edición de ubicaciones. Requiere claim firmado `admin: true` y perfil administrativo activo; no basta con mostrar una pantalla o cambiar un campo local.
- Zona horaria `America/Lower_Princes`. Los informes dividen jornadas nocturnas por día. No hay cálculo de nómina, descansos ni horas extras.
- Las reglas protegen los datos y validan geocercas en Firestore. La ubicación declarada por un dispositivo manipulado no constituye una prueba infalible de presencia física.

## Qué trasladar a otra computadora

Copiar únicamente la carpeta del proyecto y su código: `app/src`, manifiesto y recursos, archivos Gradle y wrapper, configuración Firebase, reglas, índices, `config`, scripts, pruebas con sus lockfiles y documentación. No copiar el repositorio Git de una carpeta superior: no se ha establecido aquí un repositorio independiente con remoto confirmado.

Transferir por un medio privado `app/google-services.json` o descargarlo nuevamente para la app `com.sst.drivers` en Firebase. Es configuración de cliente, no una clave de cuenta de servicio. El proyecto compila sin ese archivo, pero no queda conectado: verificarlo antes de probar.

Para el uso cotidiano en Windows, transferir únicamente el ejecutable de `releases/desktop/`; no necesita Node ni Firebase CLI. En Mac, extraer el ZIP en Applications, fuera de Documents sincronizado. Ambos usan las mismas cuentas/datos y necesitan internet. El puerto 4173 quedó solo para desarrollo; la app usa interfaz incorporada. Ver [escritorio y nube 1.4](ESCRITORIO_Y_NUBE_1_4.md).

Para migrar el desarrollo, copiar además `admin-local/`, `desktop/` y `cloudflare-api/` con sus lockfiles y configuraciones públicas. Excluir `node_modules/`, `dist/`, `desktop/ui/`, `.wrangler/` y `.local/`. La identidad técnica del Worker requiere custodia/rotación independiente; nunca debe ir dentro de los ejecutables ni en un repositorio. El acceso operativo a Firebase y Cloudflare debe pertenecer al operador autorizado.

Si es necesario conservar las credenciales de piloto, transferir `.local/cuentas-piloto.json` por separado, con acceso restringido. No copiar sesiones OAuth de Firebase CLI ni credenciales de Google; iniciar sesión de nuevo en la nueva computadora.

Para actualizar instalaciones de prueba existentes hay que conservar la misma firma. La clave de depuración habitual de este Mac está en `/Users/jeremy/.android/debug.keystore`; revisarla y transferirla de forma privada solo si se decide mantener estas instalaciones. No está incluida en el proyecto ni se ha preparado una clave de producción. Para distribución estable, generar y custodiar una clave propia y usarla en todas las actualizaciones.

Excluir cachés y salidas: `.gradle/`, `.gradle-user/`, `.kotlin/`, `**/build/`, `node_modules/`, `.firebase/`, logs y `local.properties`. Si queda `functions/node_modules`, es un resto local del prototipo y no forma parte del backend activo.

## Entorno y reconstrucción

Este Mac usa Android Studio en `/Applications/Android Studio.app` y SDK en `/Users/jeremy/Library/Android/sdk`. Java para compilar: JBR 21 integrado. Gradle wrapper 9.4.1, Android Gradle Plugin 9.2.1 y plugin Compose Kotlin 2.2.10 están definidos en el proyecto. Las dependencias usan versiones concretas/BOM y los paquetes Node tienen lockfile.

En la nueva computadora:

1. Instalar Android Studio y los componentes SDK que solicita el proyecto, incluida Platform 36.1 y Platform Tools. Generar `local.properties` con la ruta SDK de esa computadora.
2. Abrir la carpeta y sincronizar Gradle con JDK 21. El proyecto desactiva compilación incremental Kotlin y usa compilación en proceso por un conflicto de caché observado anteriormente.
3. Colocar la configuración Firebase correcta y compilar:

```sh
./gradlew assembleDebug lintDebug
```

4. Instalar Node y Firebase CLI si se necesita administrar o desplegar. Iniciar sesión con una cuenta autorizada y comprobar que se opera sobre `drivers-sst`. Instalar dependencias reproducibles:

```sh
npm --prefix scripts ci
npm --prefix firebase-tests ci
firebase login
firebase projects:list
```

5. Solo si se modificaron reglas o índices, desplegarlos al proyecto explícito:

```sh
firebase deploy --only firestore --project drivers-sst
```

La Firebase CLI de este Mac está instalada temporalmente en `/private/tmp/sst-firebase-cli/node_modules/.bin/firebase`; no depender de esa ruta al migrar. Los scripts que usan la sesión de la CLI requieren `FIREBASE_TOOLS_MODULE` apuntando al módulo instalado. Revisar cada script antes de ejecutarlo: `provision-pilot.cjs` y `bootstrap-admin.cjs` son herramientas de alta, no pasos necesarios para reconectar la app existente. `configure-sites.cjs` escribe las ubicaciones de la configuración; tampoco hace falta repetirlo para instalar en otro equipo.

## Validación y flujo de trabajo

Modificar código en Android Studio, compilar, ejecutar verificaciones relacionadas, instalar en el dispositivo y comprobar el flujo. Desplegar reglas solo cuando cambien. No hace falta publicar en tiendas; el APK se instala directamente. APK actual: `app/build/outputs/apk/debug/app-debug.apk`.

Las verificaciones anteriores registradas en [VALIDACION.md](VALIDACION.md) incluyen compilación y Lint sin errores, 38 pruebas de reglas/dominio/recursos y 2 pruebas Android de navegación e idiomas. Se verificaron las cuentas y los tres puntos en Firebase real sin crear jornadas ficticias. Estos resultados previos no sustituyen una prueba de campo.

Para repetir las pruebas de Firestore, la versión instalada de su emulador requiere **Java 25**, separado del JDK Android:

```sh
firebase emulators:exec --only firestore --project demo-sst-spark 'npm --prefix firebase-tests test'
```

Configurar `JAVA_HOME` al JDK 25 para ese comando. En este Mac se descargó temporalmente en `/private/tmp/sst-jdk25/jdk-25.0.5.1+2/Contents/Home`; esa ruta no es portable. `firebase-tests/smoke-cloud.cjs`, ejecutado desde su carpeta, usa las cuentas privadas para comprobar acceso al proyecto real sin marcar asistencia. Las pruebas Android reciben las credenciales por argumentos en ejecución; no están incorporadas al APK. No ejecutar pruebas conectadas indiscriminadamente sobre el teléfono de campo, porque pueden cambiar su sesión o estado local.

## Pendientes operativos

- Completar entrada/salida dentro de la oficina en teléfono físico: [PRUEBA_TELEFONO_FISICO.md](PRUEBA_TELEFONO_FISICO.md). La versión 1.2 ya está instalada en el Galaxy A07 y obtuvo ubicación precisa real. Se comprobó el rechazo fuera de los sitios, donde el usuario confirmó que estaba.
- Validar cobertura real de los tres radios y calidad del GPS dentro y alrededor de cada sitio.
- Preparar firma propia para distribución operativa y comprobar una actualización que conserve sesión.
- Definir procedimiento autorizado de corrección de jornadas olvidadas. La app no cierra automáticamente por salir de la zona ni ofrece corrección administrativa de marcas.
- Revisar consumo de cuotas Spark durante el piloto sin activar facturación.

Referencias adicionales: [README](../README.md), [estado Firebase](ESTADO_FIREBASE.md), [piloto completo](PILOTO.md) y [entorno Android Studio](PRUEBA_ANDROID_STUDIO.md).
