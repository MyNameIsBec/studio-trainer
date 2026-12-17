#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 sensors.dat" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

awk '
/^#/ {
    col = $3
    print ""
    next
}
{
    print $1, col, $col
}' "$1"
