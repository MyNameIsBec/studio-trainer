#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 lettera" >&2
    exit 1
fi
if ! [[ "$1" =~ ^[A-Za-z]$ ]]; then
    echo "Errore: l'argomento deve essere una sola lettera" >&2
    exit 1
fi

# pid= e comm= senza intestazione; nome che inizia con la lettera e finisce con una cifra
ps -e -o pid=,comm= | awk -v l="$1" 'index($2, l) == 1 && $2 ~ /[0-9]$/ { print $1 }'
