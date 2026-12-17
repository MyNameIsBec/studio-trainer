#!/bin/bash
# TODO: controlla che l'argomento sia uno solo e non vuoto, altrimenti messaggio ed exit 1
# TODO: cerca i processi il cui nome è ESATTAMENTE quello dato (pgrep -x), tutte le istanze
# TODO: se ce ne sono, terminali (kill) e stampa "NOME terminato"
# TODO: altrimenti stampa "NOME non in esecuzione"; in entrambi i casi il codice d'uscita è 0
# ATTENZIONE: il nome deve coincidere per intero: terminando "firefox" non va toccato "firefox-bin"
