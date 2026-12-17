#!/bin/bash
if [ $# -ne 3 ]; then
    echo "Uso: $0 directory estensione1 estensione2" >&2
    exit 1
fi
if [ ! -d "$1" ]; then
    echo "Errore: $1 non è una directory" >&2
    exit 1
fi

# Si azzera il file, poi una riga per estensione nell'ordine degli argomenti
: > ppo.csv
for ext in "$2" "$3"; do
    n=$(find "$1" -type f -name "*.$ext" | wc -l)
    echo "$ext : $n" >> ppo.csv
done
