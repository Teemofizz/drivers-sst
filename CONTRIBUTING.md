# Trabajo en Git

Repositorio privado: [Teemofizz/drivers-sst](https://github.com/Teemofizz/drivers-sst).

`main` conserva la base estable. Cada cambio se desarrolla en una rama `codex/descripcion`, se verifica y se publica mediante un pull request inicialmente en borrador. Después de la revisión se integra en `main`. No trabajar en el repositorio ajeno que existe en una carpeta superior.

Las terminales de desarrollo en el Mac de Jeremy se abren visiblemente:

```sh
node scripts/visible-terminal.cjs 'Pruebas de escritorio' 'npm test --prefix admin-local'
```

Para comandos complejos, crear un archivo privado `.local/terminal/tarea.sh` y usar `--file .local/terminal/tarea.sh`. No introducir contraseñas ni claves en comandos o registros.

## Comprobaciones

```sh
npm ci --prefix admin-local
npm test --prefix admin-local
npm run build --prefix admin-local
npm ci --prefix cloudflare-api
npm test --prefix cloudflare-api
./gradlew assembleDebug testDebugUnitTest lintDebug --no-daemon
```

Para verificar restauración de sesión Android, añadir `PersistentSessionTest` al objetivo instrumentado en un emulador dedicado. Esta prueba cierra la sesión de Firebase del emulador y no debe ejecutarse sobre el teléfono físico de uso del conductor.

El flujo de GitHub verifica JavaScript y Android. No despliega servicios ni genera entregables conectados a producción. Sin `app/google-services.json`, Android compila con la pantalla de instrucciones de configuración; descargar ese archivo desde el proyecto Firebase autorizado para una instalación funcional.

La prueba de calendario real (`node admin-local/scripts/check-calendar.mjs`) requiere Electron instalado, `node desktop/prepare.mjs` tras construir la interfaz y las cuentas piloto privadas en `.local/`. Consulta datos existentes; no crea asistencia ni modifica choferes. Las pruebas Android que cierran sesión se ejecutan en un emulador dedicado.

## Entregas y secretos

APK, ejecutable Windows y ZIP macOS se distribuyen mediante Releases. No se añaden binarios, cachés, `.local/`, claves técnicas o sesiones OAuth a Git. El hook `.githooks/pre-commit` revisa los archivos preparados; habilitarlo después de clonar con `git config core.hooksPath .githooks`.

La configuración de Firebase para reconstruir y las credenciales operativas se transfieren por un canal privado autorizado. Mantener Firebase Spark y Cloudflare gratuitos; no añadir métodos de pago.
