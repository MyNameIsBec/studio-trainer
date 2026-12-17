#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 matrix.txt" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

awk 'BEGIN { i = 1 } 1 { print $i; i++ }' "$1"
