#!/bin/bash

# --- CONTROLLO 1: Verifica del numero di argomenti ---
# Lo script si aspetta esattamente 2 argomenti: il file e il numero della colonna
if [ "$#" -ne 2 ]; then
    echo "Errore: Numero di argomenti non corretto."
    echo "Uso: $0 <nome_file.csv> <numero_colonna>"
    exit 1
fi


file=$1
C=$2

# --- CONTROLLO 2: Verifica dell'esistenza del file ---
if [ ! -f "$file" ]; then
	echo "Errore: il file '$file' non esiste o non è un file regolare"
	exit 1
fi

# --- CONTROLLO 3: Verifica della leggibilità del file ---
if [ ! -r "$file" ]; then
	echo "Errore non si hanno i permessi di lettura per il file '$file'."
	exit 1
fi

# --- CONTROLLO 4: Verifica che C sia un intero positivo ---
if ! [[ "$C" =~ ^[0-9]+$ ]] || [ "$C" -le 0 ]; then
	echo "Errore: L'argomento C deve essere un numero intero positivo maggiore di 0."
	exit 1
fi

# --- CONTROLLO 5: Verifica che la colonna esista nel file ---
MAX_COLS=$(head -n 1 "$file" | awk -F',' '{print NF}')
if [ "$C" -gt "$MAX_COLS" ]; then
	echo "Errore: La colonna $C non esiste. Il file ha al massimo $MAX_COLS colonne."
	exit 1
fi


# --- CALCOLO DELLA MEDIA ---
# -F',' imposta la virgola come separatore
# NR > 1 salta la riga dei titoli (header)
# sum += $col somma i valori della colonna desiderata
media=$(awk -F',' -v col="$C" 'NR>1 {sum+=$col; count++} END {if (count>0) printf "%.2f\n", sum/count; else print "0"}' "$file")

# --- SALVATAGGIO DEI DATI ---
# Salva il risultato nel file report.txt sovrascrivendo eventuali dati precedenti
echo "$media" > report.txt

echo "Operazione completata con successo!"
echo "La media della colonna $C è: $media"
echo "Il valore è stato salvato in 'report.txt'."
