#!/bin/bash
# TODO: controlla che gli argomenti siano esattamente 2 (DIR e SOGLIA), altrimenti messaggio ed exit 1
# TODO: controlla che DIR sia una directory, altrimenti messaggio ed exit 1
# TODO: controlla che SOGLIA sia un intero >= 0 (regex ^[0-9]+$), altrimenti messaggio ed exit 1
# TODO: scrivi in large_files.txt "nome: dimensione" per i soli file regolari con dimensione > SOGLIA
#       (le directory non contano), nell'ordine in cui li elenca ls
