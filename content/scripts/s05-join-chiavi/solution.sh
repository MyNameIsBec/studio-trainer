#!/bin/bash
if [ $# -ne 2 ]; then
    echo "Uso: $0 file1.txt file2.txt" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi
if [ ! -f "$2" ]; then
    echo "Errore: $2 non trovato" >&2
    exit 1
fi

# Prima legge il secondo file in un array associativo, poi scorre il primo nell'ordine originale
awk 'NR == FNR { val[$1] = $2; next } $1 in val { print $1, val[$1] }' "$2" "$1"
