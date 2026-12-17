#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 access.log" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

awk '
$4 == "401" && $2 == "POST" { print $0; count++ }
$4 == "403" { print "BLOCKED:", $1, "tried", $3; count++ }
END { print "Totale righe segnalate:", count + 0 }
' "$1"
