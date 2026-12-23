#!/bin/zsh
cd "$(dirname "$0")"
printf '\033]0;SST · Compilación y pruebas\007'
printf 'Proyecto: %s\n\n' "$PWD"
printf 'Estos son los registros reales del empaquetado y las pruebas que estoy ejecutando.\n'
printf 'Windows: npm run pack:portable --prefix desktop\n'
printf 'macOS: npm run pack:mac --prefix desktop\n'
printf 'Pruebas: app de escritorio + cambio de contraseña real mediante Cloudflare\n\n'
printf 'Para dejar de observar los registros, pulsa Control+C.\n\n'
tail -n 22 -F /private/tmp/sst-windows-final-build.log /private/tmp/sst-mac-desktop-final-build.log /private/tmp/sst-v14-desktop-validation.log
