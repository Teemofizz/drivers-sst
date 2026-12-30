# SST Administration · escritorio 1.5.0

Esta es la aplicación de escritorio empaquetada con Electron. La interfaz y su runtime viajan dentro de la distribución. **No inicia un servidor web local, no usa el puerto 4173 y no requiere Node, npm, Android Studio ni mantener una Terminal abierta en el computador de la compañía.**

## Windows de la compañía

Archivo de entrega: `releases/desktop/SST-Administration-1.5.0-Windows-Portable.exe`.

1. Copiar ese único archivo al Windows de la compañía, por ejemplo a una carpeta SST.
2. Hacer doble clic. Es una distribución portátil: extrae sus componentes para ejecutarse y abre su propia ventana.
3. Entrar con `admin-sst` y la contraseña administrativa existente. No se incluye ninguna contraseña dentro del ejecutable.
4. Mantener internet para autenticar y sincronizar con Firebase y Cloudflare. El Mac personal puede estar apagado.

Objetivo: Windows 10/11 de 64 bits (Intel/AMD). El lanzador NSIS es PE32 y contiene la aplicación Electron x64; es normal que una herramienta identifique el archivo exterior como Intel 80386. La aplicación interior es PE32+ AMD64. El paquete no tiene un certificado comercial de firma de código; Windows o las políticas de la empresa pueden exigir revisión antes de permitir su uso. No se ha ejecutado sobre un Windows físico en esta sesión.

## Prueba en este Mac

La versión de prueba Apple Silicon está instalada en `/Users/jeremy/Applications/SST Administration.app`; el ZIP transferible está en `releases/desktop/SST-Administration-1.5.0-macOS-arm64.zip`. El acceso `Abrir Administracion SST.command` abre la aplicación instalada, no un navegador ni un puerto local. La versión Mac usa firma ad hoc para pruebas, sin notarización comercial. Instalarla en Applications, fuera de carpetas sincronizadas que puedan añadir metadatos a sus componentes.

## Consultar otras fechas

Abrir **Hours & shifts / Horas y jornadas**, pulsar **Choose date / Elegir fecha** y seleccionar día, mes y año. Las flechas de la barra cambian al día anterior o siguiente. También puede escribirse `YYYY-MM-DD`. Las fechas sin marcaciones muestran un informe vacío y cero horas; siguen estando disponibles para consulta.

## Reportes mensuales y tarifas

En **Choferes → Tarifa por hora**, el administrador puede guardar el importe en USD o XCG. Para quitarlo, deja el campo vacío y guarda.

En **Reportes mensuales**, elige el chofer, mes y año. La vista y el CSV incluyen el detalle diario y los totales. El CSV se puede abrir en Excel. Las jornadas que cruzan el límite del mes solo aportan los minutos del período elegido. Se excluyen las jornadas abiertas y de demostración. La tarifa vigente se aplica a cualquier mes y el pago estimado se redondea a centavos sobre el total de minutos. Si falta la tarifa, el importe queda en blanco. Para conservar el importe calculado con una tarifa anterior, descarga el CSV antes de cambiarla.

## Servicios en la nube

- **Firebase `drivers-sst`**: Authentication, perfiles, horas, sitios y auditoría; conserva el plan Spark existente.
- **Cloudflare Workers**: `https://sst-admin-api.jeremyrestrepo16-b19.workers.dev`, con operaciones administrativas de contraseña autenticadas.
- El Worker exige administrador activo, claim administrativo vigente en Authentication y una confirmación reciente de su contraseña. Solo cambia contraseñas de choferes no eliminados. No expone un método para consultar contraseñas existentes.
- La identidad técnica tiene únicamente `firebaseauth.users.get` y `firebaseauth.users.update`. Su clave se guarda en un secreto del Worker; no se incluye en escritorio, Android ni `desktop/ui`.
- La contraseña nueva se muestra durante la operación y puede copiarse voluntariamente. No se guarda en Firestore ni en preferencias. Al cerrar la confirmación ya no se puede recuperar desde la app; puede establecerse otra.
- Se conserva auditoría sin contraseñas en `users/{uid}/adminActions/{requestId}`. Los reintentos con el mismo identificador recuperan la confirmación cuando ya existe.
- El cambio invalida los tokens de renovación anteriores según Firebase. No se promete una expulsión instantánea de todos los ID tokens previamente emitidos.

No se vinculó un método de pago ni se activaron planes de pago. Aplican las cuotas gratuitas de Firebase y Cloudflare. Este diseño no traslada la base de datos a Cloudflare ni depende del computador personal como servidor.

## Construcción

Desde la carpeta principal, con las dependencias instaladas:

```sh
npm run build --prefix admin-local
node desktop/prepare.mjs
ELECTRON_BUILDER_COMPRESSION_LEVEL=3 npm run pack:portable --prefix desktop
ELECTRON_BUILDER_COMPRESSION_LEVEL=3 npm run pack:mac --prefix desktop
```

Para ejecutar desde código durante desarrollo: `npm start --prefix desktop`. El frontend de desarrollo sigue disponible en `admin-local`, pero no es la distribución para la compañía.

`main.cjs` sirve únicamente archivos incorporados mediante el protocolo interno `sst://admin`; mantiene aislamiento de contexto, sandbox del renderer, Node deshabilitado en la interfaz y política de contenido restringida. Solo los enlaces de Maps permitidos pueden abrir el navegador externo.

## Operación y claves

Para el uso cotidiano, el computador de la compañía necesita solo el ejecutable, internet y la cuenta SST. **No transferir `.local`, claves de servicio, sesiones OAuth ni la carpeta completa del proyecto como si fueran parte del ejecutable.**

Las herramientas de despliegue están en `cloudflare-api/`. El operador autorizado conserva acceso a Firebase/Google Cloud y Cloudflare para rotación del secreto y mantenimiento. La copia local de la credencial técnica en `.local/cloudflare/` tiene permisos restringidos y está excluida del repositorio y del empaquetado.

Referencias: [sesiones de Firebase](https://firebase.google.com/docs/auth/admin/manage-sessions), [administración de usuarios](https://firebase.google.com/docs/auth/admin/manage-users), [límites gratuitos de Workers](https://developers.cloudflare.com/workers/platform/limits/).
