# Administración SST en el computador

**Desde 1.4 este directorio contiene el frontend compartido para desarrollo. La distribución de la compañía es la [aplicación de escritorio](../desktop/README.md), no el servidor del puerto 4173. `Abrir Administracion SST.command` abre la app Mac instalada.** Las instrucciones siguientes con npm/Vite corresponden únicamente al modo de desarrollo.

Panel local conectado al mismo Firebase `drivers-sst` que la app Android. Solo permite entrar con un usuario administrativo activo y claim `admin: true`. Cuenta actual: `admin-sst`; usa su contraseña privada existente.

## Abrir en este Mac

Para desarrollar en el navegador, ejecutar `npm start` desde esta carpeta. Vite sirve en **http://127.0.0.1:4173**; Control+C detiene ese servidor. El usuario final no necesita este modo ni mantener una Terminal abierta.

También se puede iniciar desde Terminal:

```sh
cd '/Users/jeremy/Documents/Drivers SST/admin-local'
npm ci
npm start
```

Requiere Node compatible con Vite 8, navegador actualizado e internet. El servidor escucha únicamente en `127.0.0.1`: no publica el panel en internet ni en la red local. **Local significa que la interfaz corre en el computador; los datos y el inicio de sesión se sincronizan con Firebase y requieren internet.** No hay una base desconectada ni caché persistente de Firestore.

## Funciones

- Choferes: alta con cuenta individual, búsqueda, edición del nombre, suspensión/reactivación y eliminación del listado operativo con confirmación.
- La eliminación bloquea acceso mediante el perfil SST y conserva historial, identidad y auditoría. Es una baja lógica: no borra el usuario de Firebase Authentication ni libera su identificador. No permite editar roles ni cuentas administrativas. Los perfiles eliminados se pueden consultar mediante «Mostrar choferes eliminados».
- El nombre de un chofer puede actualizarse; sus registros históricos conservan el nombre de la marcación. El identificador de acceso permanece fijo.
- No se permite suspender ni eliminar a un chofer con jornada abierta. Primero debe cerrar su jornada. No se cierran ni se inventan marcas administrativas automáticamente.
- Informes por fecha con hora de Saint Maarten, turnos nocturnos repartidos por día y jornadas abiertas calculadas al consultar. Las jornadas DEMO aparecen separadas de los totales laborales.
- Configuración de los tres puntos de asistencia, con enlaces de Maps basados en sus coordenadas actuales.
- Inglés inicial y selector Español persistente. Sesión de Authentication limitada a la sesión del navegador; cerrar sesión cuando termine el uso en un equipo compartido.
- Logo original proporcionado por el usuario, sin modificar, integrado en la entrada y el menú lateral.

## Seguridad y coste

El navegador utiliza Firebase Web SDK y las mismas reglas desplegadas que Android. Las modificaciones incluyen `updatedAt` con hora del servidor y `updatedBy`; la baja agrega `deletedAt` y `deletedBy`. Las reglas impiden modificar UID, identificador, rol o estado de jornada desde este apartado.

No contiene contraseñas de piloto, claves privadas de servicio ni sesiones de Firebase CLI. `src/firebase-config.json` es la configuración pública oficial de la app web `SST Local Admin`, registrada en el proyecto existente. No confundir esta configuración con una autorización: los permisos dependen de Authentication y las reglas.

No usa Hosting ni Cloud Functions, no cambia Spark ni agrega facturación. Aplican las cuotas gratuitas existentes. Una operación sin confirmación se debe revisar actualizando la lista antes de reintentar.

## Desarrollo y pruebas

```sh
npm run dev
npm test
npm run build
```

`npm start` reconstruye antes de abrir el panel. `npm run preview` sirve la compilación existente sin reconstruir y sin abrir automáticamente el navegador. Para distribuir a otro computador, copiar código, lockfile, logo y configuración pública; instalar Node y ejecutar `npm ci`. No copiar `node_modules`, `dist`, contraseñas ni caches OAuth.

La comprobación completa del navegador está en `scripts/check-panel.mjs`. Es optativa, necesita Playwright/Chromium y requiere `SST_LIVE_ADMIN_TEST=1` porque crea **un chofer temporal** en el proyecto real, verifica su acceso y lo da de baja. No modifica los choferes existentes. Usa credenciales del archivo privado del proyecto sin incorporarlas al panel ni a las capturas. No se ejecuta al iniciar el software ni con `npm test`.
