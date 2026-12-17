#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 ls_l.txt" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

# $1 !~ /^d/ : riga che non descrive una directory; $5 è la dimensione
awk '/./ { if ($1 !~ /^d/) sum += $5 } END { print "Total used memory " sum + 0 }' "$1"
