#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 inventory.csv" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

# OFS vale " | " per tutte le print con virgola: la riga finale va quindi costruita per concatenazione
awk 'BEGIN { FS = ","; OFS = " | " }
NR != 1 {
    total = $3 * $4
    print $1, $2, total
    grand += total
}
END { print "Totale: " grand }' "$1"
