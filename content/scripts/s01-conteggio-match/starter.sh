#!/bin/bash
# TODO: controlla che gli argomenti siano esattamente 2 (PATTERN e DIR), altrimenti stampa un messaggio ed esci con codice 1
# TODO: controlla che DIR sia una directory, altrimenti stampa un messaggio ed esci con codice 1
# TODO: azzera results.txt (deve essere sovrascritto a ogni esecuzione, non accumulato)
# TODO: per ogni file regolare DIR/*.txt conta le righe che corrispondono a PATTERN (grep -c)
# TODO: se il conteggio è > 0 stampa "DIR/nome.txt: N match(es)" e scrivi la stessa riga in results.txt
