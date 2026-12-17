#!/bin/bash
# TODO: controlla che l'argomento sia uno solo (payroll.dat), altrimenti messaggio ed exit 1
# TODO: controlla che il file esista (-f), altrimenti messaggio ed exit 1
# TODO: con awk imposta RS = ";" (record), FS = ":" (campi), OFS = "\t"; i campi utili sono $2 (nome), $4 (dept), $6 (ore), $8 (tariffa)
# TODO: lordo = ore * tariffa; oltre 40 ore le ore extra sono pagate 1.5 volte
# TODO: per ogni record stampa nome<TAB>dept<TAB>lordo (scarta l'eventuale record vuoto finale)
# TODO: alla fine una riga vuota, poi "Totale buste paga: X" e "Totale Engineering: Y"
