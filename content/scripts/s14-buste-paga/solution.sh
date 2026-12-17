#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 payroll.dat" >&2
    exit 1
fi
if [ ! -f "$1" ]; then
    echo "Errore: $1 non trovato" >&2
    exit 1
fi

awk 'BEGIN { RS = ";"; FS = ":"; OFS = "\t" }
NF < 8 { next }      # il file termina con ";" + newline: l ultimo "record" è vuoto e va scartato
{
    name  = $2
    dept  = $4
    hours = $6
    rate  = $8
    if (hours <= 40)
        gross = hours * rate
    else
        gross = 40 * rate + (hours - 40) * rate * 1.5
    print name, dept, gross
    total += gross
    if (dept == "Engineering") eng_total += gross
}
END {
    # niente virgola: con OFS = TAB il totale uscirebbe separato da un TAB invece che da uno spazio
    print "\nTotale buste paga: " total + 0
    print "Totale Engineering: " eng_total + 0
}' "$1"
