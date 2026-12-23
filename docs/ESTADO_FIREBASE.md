# Estado actual: Spark sin facturación

Proyecto: **drivers-sst**. App: **com.sst.drivers**.

La app se adaptó para operar directamente con Firebase Authentication y Firestore. No utiliza Cloud Functions, Blaze, tarjetas ni una cuenta de facturación.

Realizado:
- App Android registrada, configuración oficial guardada en `app/google-services.json`.
- Authentication por correo/contraseña habilitado.
- Firestore `(default)` creado en `us-central1`, región aprobada por el usuario.
- Reglas e índice de historial desplegados. Las reglas validan roles, distancia GPS, marcas de servidor, transiciones de jornada y recibos inmutables.
- Los tres pines proporcionados por el usuario están habilitados con radio 150 m; valores leídos y verificados desde Firebase. Detalle en [UBICACIONES.md](UBICACIONES.md).
- Versión 1.1 con inglés por defecto, selector EN/ES persistente, nueva interfaz y pantalla de historial independiente.
- Actualización 1.2 instalada en el Galaxy A07: ubicación combinada de alta precisión, diagnósticos y accesos a ajustes. Lectura física reciente de unos 13 m de precisión; rechazo correcto fuera de los sitios, situación confirmada por el usuario.
- Cuatro jornadas históricas etiquetadas DEMO para `sst-prueba`, total 27 h 30 min; la versión 1.2 las separa de los totales laborales. No se cambiaron el estado de jornada del usuario ni las reglas para permitirlas desde la app. Ver [ACTUALIZACION_1_2.md](ACTUALIZACION_1_2.md).
- Cuentas autorizadas `admin-sst` y `sst-prueba` creadas; claves en `.local/cuentas-piloto.json` con permisos 0600, fuera del repositorio.
- Acceso real comprobado con ambas cuentas. El administrador lee perfiles e informes; el chofer lee su historial y no puede consultar datos administrativos.
- Consulta de solo lectura a Google Cloud Billing: `billingEnabled: false`, sin cuenta de facturación vinculada.
- Versión 1.3: gestión administrativa de nombre, suspensión/reactivación y baja lógica de choferes, con auditoría y protección de jornadas abiertas; reglas desplegadas y verificadas. Panel local en `127.0.0.1:4173`, app web `SST Local Admin`, conectado al mismo proyecto sin Hosting ni Functions. Logo original integrado en ambos clientes. Ver [ADMINISTRACION_1_3.md](ADMINISTRACION_1_3.md).
- Versión 1.4: escritorio empaquetado sin servidor local y símbolo sin letras. Cloudflare Worker `sst-admin-api` cambia contraseñas de choferes mediante administrador confirmado y escribe auditoría sin contraseñas. Identidad técnica dedicada de permisos mínimos; clave solo en secreto Cloudflare y copia privada del operador, excluida de Android y escritorio. El servidor 4173 se detuvo. Ver [ESCRITORIO_Y_NUBE_1_4.md](ESCRITORIO_Y_NUBE_1_4.md).
- APK conectado compilado y analizado con Android Lint sin errores.

Pendiente de información del usuario:
- Prueba de entrada/salida en el área autorizada con un teléfono físico.
- Firma de producción propia para distribuir actualizaciones del APK.

La primera propuesta con Cloud Functions fue reemplazada. Su despliegue había sido bloqueado por revisión automática antes de ejecutarse; no generó servicios ni cargos. La autorización posterior se utilizó exclusivamente para las cuentas de prueba y la solución gratuita.
