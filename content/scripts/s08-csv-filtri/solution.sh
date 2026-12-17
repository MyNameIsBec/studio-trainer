#!/bin/bash
if [ $# -ne 2 ]; then
    echo "Uso: $0 MODO file.csv   (MODO: gt99 | blu | terza-lt100 | terza-vuota)" >&2
    exit 1
fi
if [ ! -f "$2" ]; then
    echo "Errore: $2 non trovato" >&2
    exit 1
fi

case "$1" in
    gt99)        grep -E '0*[1-9][0-9]{2,}' "$2" ;;
    blu)         grep -E '^[bB]lu' "$2" ;;
    terza-lt100) grep -E ',0*[1-9]?[0-9],' "$2" | grep -oE '[^,]+$' ;;
    terza-vuota) grep -vE '^([^,]+,){2}[^,]' "$2" ;;
    *)
        echo "Errore: modo sconosciuto: $1" >&2
        exit 1
        ;;
esac
exit 0
