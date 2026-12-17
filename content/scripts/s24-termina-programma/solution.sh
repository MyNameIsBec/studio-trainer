#!/bin/bash
if [ $# -ne 1 ] || [ -z "$1" ]; then
    echo "Uso: $0 nome_programma" >&2
    exit 1
fi

# -x: il nome deve coincidere esattamente (firefox-bin non è firefox); niente -f: non si guarda la riga di comando
pids=$(pgrep -x -- "$1")
if [ -n "$pids" ]; then
    kill $pids
    echo "$1 terminato"
else
    echo "$1 non in esecuzione"
fi
exit 0
