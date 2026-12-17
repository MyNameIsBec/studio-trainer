#!/bin/bash
if [ $# -ne 2 ]; then
    echo "Uso: $0 search_pattern directory" >&2
    exit 1
fi
if [ ! -d "$2" ]; then
    echo "Errore: $2 non è una directory" >&2
    exit 1
fi

# Sovrascrive results.txt a ogni esecuzione (con >> i risultati si accumulerebbero)
: > results.txt
for file in "$2"/*.txt; do
    if [ -f "$file" ]; then
        count=$(grep -c -- "$1" "$file")
        if [ "$count" -gt 0 ]; then
            echo "$file: $count match(es)" | tee -a results.txt
        fi
    fi
done
