#!/bin/bash
if [ $# -ne 2 ]; then
    echo "Uso: $0 file parola" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato o non è un file regolare" >&2
    exit 1
fi

# -o: una occorrenza per riga di output; -w: solo parole intere; -F: la parola è testo, non una regex
n=$(grep -o -w -F -- "$2" "$1" | wc -l)
echo "$n" > report.txt
