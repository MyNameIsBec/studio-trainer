#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 voti.txt" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

awk 'BEGIN { print "Nome", "Media"; count = 0 }
     {
         avg = ($2 + $3 + $4) / 3
         print $1, avg
         count++
     }
     END { print "Studenti analizzati:", count }' "$1"
