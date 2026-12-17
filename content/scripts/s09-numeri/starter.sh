#!/bin/bash
# TODO: controlla che gli argomenti siano esattamente 2 (MODO e file), altrimenti messaggio ed exit 1
# TODO: controlla che il file esista (-f); MODO ignoto: messaggio ed exit 1
# TODO: lt10:  numeri minori di 10 (anche con zeri iniziali, e i negativi)
# TODO: gt35:  numeri maggiori di 35 (anche con zeri iniziali)
# TODO: lt255: numeri non negativi minori di 255 (anche con zeri iniziali)
#       ragiona sulle cifre con grep -E, ancorando inizio e fine riga (^ e $)
