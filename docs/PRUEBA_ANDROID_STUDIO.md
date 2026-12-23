# Prueba local en Android Studio

El proyecto se abre desde `/Users/jeremy/Documents/Drivers SST`.

1. En Android Studio, abre esta carpeta y espera la sincronización de Gradle.
2. Selecciona el módulo `app` y el dispositivo `SST_Drivers_API_36` en la barra superior. Si está apagado, inícialo desde **Tools > Device Manager**.
3. Pulsa **Run ▶**. Android Studio compilará e instalará la app.

Componentes preparados: Android SDK Platform 36.1, Build Tools, Platform Tools (ADB), Command-line Tools y una imagen Android 16/API 36 ARM64 con Google APIs. Android Studio usa su Java integrado.

El proyecto ya tiene la configuración de `drivers-sst` y utiliza el plan gratuito Spark, sin Cloud Functions ni facturación. Entra con `admin-sst` o `sst-prueba`; sus claves están en `.local/cuentas-piloto.json`. Si falta ese archivo, consulta al encargado de SST. No subas las claves al repositorio.

Las marcaciones requieren coordenadas reales de los puntos y GPS no simulado. El emulador permite probar instalación, interfaz y conexión con Firebase; la validación de presencia debe probarse en un teléfono físico. La aplicación rechaza ubicaciones que Android identifica como simuladas.

Consulta también [PILOTO.md](PILOTO.md) para las pruebas de aceptación antes del uso con choferes.
