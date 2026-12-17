#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 config_file" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

# Si scartano commenti e righe vuote (anche con spazi iniziali); chiave e valore vengono ripuliti dagli spazi
awk -F '=' '
    /^[[:space:]]*(#|$)/ { next }
    {
        k = $1; v = $2
        gsub(/^[ \t]+|[ \t]+$/, "", k)
        gsub(/^[ \t]+|[ \t]+$/, "", v)
        if (v + 0 > 0) print k ":" v
    }
' "$1"
