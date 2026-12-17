#!/bin/bash
# TODO: controlla che l'argomento sia uno solo (il file passwd), altrimenti messaggio ed exit 1
# TODO: controlla che il file esista (-f), altrimenti messaggio ed exit 1
# TODO: stampa i nomi utente (1° campo) la cui shell (7° campo) termina con bin/sh, bin/bash o bin/zsh
#       (grep -E / awk -F ':'), nell'ordine del file
