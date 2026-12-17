#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 file" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

# Ogni ottetto: 0-255 scritto senza zeri iniziali superflui (0, 7, 42, 199, 249, 255)
ott='(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])'
grep -E "^$ott(\.$ott){3}$" "$1"
exit 0
