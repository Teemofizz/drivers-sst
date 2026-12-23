#!/bin/zsh
set -e
cd "$(dirname "$0")"
app_path="$HOME/Applications/SST Administration.app"
if [ -d "$app_path" ]; then
  open "$app_path"
else
  echo "Abre SST Administration.app desde la distribución para macOS."
  echo "Para Windows, copia SST-Administration-1.4.0-Windows-Portable.exe al computador de la compañía."
  read -r "?Pulsa Enter para cerrar."
fi
