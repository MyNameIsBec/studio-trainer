#!/bin/bash
if [ $# -ne 2 ]; then
    echo "Uso: $0 MODO FILE   (MODO: lt10 | gt35 | lt255)" >&2
    exit 1
fi
if [ ! -f "$2" ]; then
    echo "Errore: $2 non trovato" >&2
    exit 1
fi

# Si ragiona sulle cifre: zeri iniziali ammessi, nessun confronto numerico
case "$1" in
    lt10)  grep -E "(^[0]*[0-9]$)|(^-[0-9]+$)" "$2" ;;
    gt35)  grep -E "(^[0]*[1-9][0-9]{2,}$)|(^[0]*[4-9][0-9]$)|(^[0]*[3][6-9]$)" "$2" ;;
    lt255) grep -E "(^[0]*[1]?[0-9]{1,2}$)|(^[0]*[2][0-4][0-9]$)|(^[0]*[2][5][0-4]$)" "$2" ;;
    *)
        echo "Errore: modo sconosciuto: $1" >&2
        exit 1
        ;;
esac
exit 0
