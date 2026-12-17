#!/bin/bash
# TODO: controlla che l'argomento sia uno solo (il CSV), altrimenti messaggio ed exit 1
# TODO: controlla che il file esista (-f), altrimenti messaggio ed exit 1
# TODO: con awk (FS = "," e OFS = " | ") salta la riga di intestazione (NR != 1)
# TODO: per ogni riga stampa "item | category | totale" dove totale = quantity * unit_price
# TODO: alla fine stampa "Totale: X" con X = somma dei totali (attenzione a OFS: deve uscire "Totale: X", non "Totale: | X")
