#!/usr/bin/env bash
# Avvia Studio Trainer dentro WSL, dove si correggono anche gli script bash e gli esercizi in C.
# Uso, dalla cartella del progetto su Windows:   wsl bash scripts/wsl.sh
# Copia l'app nella cartella personale di Linux (SO_WSL_DIR, di solito ~/studio-trainer): da /mnt/c sarebbe lentissima e
# i componenti già installati per Windows non funzionerebbero. I progressi di Windows e di WSL restano separati.
set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
app=${SO_WSL_DIR:-$HOME/studio-trainer}

need=()
command -v gcc >/dev/null || need+=(build-essential)
command -v javac >/dev/null || need+=(default-jdk)
command -v bwrap >/dev/null || need+=(bubblewrap)
command -v Rscript >/dev/null || need+=(r-base)
if ((${#need[@]})); then
  echo "Mancano dei programmi: senza, alcuni esercizi non si correggono. Per installarli:"
  echo "  sudo apt update && sudo apt install -y ${need[*]}"
fi
# Il node di Windows è visibile da WSL, ma installerebbe i componenti sbagliati.
node=$(command -v node || true)
if [[ -z $node || $node == /mnt/* ]] || ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)'; then
  echo "Serve Node.js 22.18 o successivo dentro WSL: vedi LEGGIMI-WINDOWS.md." >&2
  exit 1
fi

if [[ $here != "$app" ]]; then
  if [[ -e $app && ! -f $app/.copia-di-studio-trainer ]]; then
    echo "$app esiste già e non è una copia fatta da questo script: scegline un'altra con SO_WSL_DIR." >&2
    exit 1
  fi
  mkdir -p "$app"
  touch "$app/.copia-di-studio-trainer"
  # Si sostituisce solo ciò che viene dal progetto; `data` (i progressi) e node_modules non si toccano.
  for item in content docs scripts server shared web package.json package-lock.json tsconfig.base.json vitest.config.ts README.md LEGGIMI-WINDOWS.md; do
    rm -rf "${app:?}/$item"
    cp -r "$here/$item" "$app/$item"
  done
  rm -rf "$app/server/node_modules" "$app/shared/node_modules" "$app/web/node_modules" "$app/web/dist"
fi
cd "$app"
if [[ ! -f node_modules/.package-lock.json ]] || ! cmp -s package-lock.json node_modules/.copia-lock; then
  npm install
  cp package-lock.json node_modules/.copia-lock
fi
exec npm start
