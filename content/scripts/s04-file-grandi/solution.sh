#!/bin/bash
if [ $# -ne 2 ]; then
    echo "Uso: $0 directory size_in_bytes" >&2
    exit 1
fi
if [ ! -d "$1" ]; then
    echo "Errore: $1 non è una directory" >&2
    exit 1
fi
if ! [[ "$2" =~ ^[0-9]+$ ]]; then
    echo "Errore: la dimensione deve essere un intero non negativo" >&2
    exit 1
fi

# Solo file regolari (le directory hanno una "dimensione" che non conta), nell'ordine del glob
: > large_files.txt
for f in "$1"/*; do
    [ -f "$f" ] || continue
    size=$(stat -c %s "$f")
    if [ "$size" -gt "$2" ]; then
        echo "$(basename "$f"): $size" >> large_files.txt
    fi
done
