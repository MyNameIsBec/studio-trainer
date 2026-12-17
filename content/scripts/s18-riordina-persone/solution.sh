#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 persone.csv" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

# Il separatore è "virgola con eventuali spazi attorno": i campi non conservano lo spazio iniziale
awk -F ' *, *' 'BEGIN { OFS = "," } { print $2 " " $1, $3 }' "$1"
