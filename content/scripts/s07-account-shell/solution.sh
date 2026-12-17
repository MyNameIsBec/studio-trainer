#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 passwd_file" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

# La shell è il 7° campo: ci si ancora alla fine del campo, senza guardare gli altri
awk -F ':' '$7 ~ /bin\/(ba|z)?sh$/ { print $1 }' "$1"
