#!/bin/bash
# TODO: controlla che l'argomento sia uno solo (la cartella), altrimenti messaggio ed exit 1
# TODO: controlla che sia una directory, altrimenti messaggio ed exit 1
# TODO: per ogni file regolare della cartella (non ricorsivo) leggi i permessi in ottale (stat -c %a)
# TODO: stampa il solo nome (basename) dei file con permessi esattamente 614 (rw- --x r--), nell'ordine del glob
