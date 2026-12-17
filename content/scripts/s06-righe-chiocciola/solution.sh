#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 directory" >&2
    exit 1
fi
if [ ! -d "$1" ]; then
    echo "Errore: $1 non è una directory" >&2
    exit 1
fi

for file in "$1"/*; do
    [ -f "$file" ] || continue
    # grep -n stampa "numero:riga": con cut si tiene solo il numero
    for n in $(grep -n "@" "$file" | cut -d: -f1); do
        echo "$file: $n"
    done
done
