#!/bin/bash
# TODO: controlla che l'argomento sia uno solo (il file con l'output di ls -l), altrimenti messaggio ed exit 1
# TODO: controlla che il file esista (-f), altrimenti messaggio ed exit 1
# TODO: con awk somma il 5° campo (dimensione) delle righe che non iniziano con d ($1 !~ /^d/)
# TODO: alla fine stampa "Total used memory N" (N = 0 se non c'è nulla da sommare)
