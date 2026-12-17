#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 sensors2.txt" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

sort "$1" | awk '
{
    if ($1 != corrente) {
        if (corrente != "") print corrente, valori
        corrente = $1
        valori = $3
    } else {
        valori = valori "," $3
    }
}
END { if (corrente != "") print corrente, valori }'
