#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 log_file" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

# count+0 stampa 0 (e non una stringa vuota) quando non ci sono righe ERROR
grep -i "ERROR" "$1" | awk '
    { print $0; count++ }
    END { print "Totale righe ERROR:", count + 0 }
' > error_count.txt
