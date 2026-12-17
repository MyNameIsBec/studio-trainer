#!/bin/bash
# TODO: controlla che gli argomenti siano esattamente 2 (file.csv e C), altrimenti messaggio ed exit 1
# TODO: controlla che il file esista ed sia un file regolare, altrimenti messaggio ed exit 1
# TODO: controlla che C sia un intero positivo (>= 1), altrimenti messaggio ed exit 1
# TODO: controlla che C non superi il numero di colonne del file (guarda la prima riga), altrimenti messaggio ed exit 1
# TODO: calcola con awk -F ',' la media della colonna C, saltando la prima riga (intestazione)
# TODO: scrivi la media con 2 decimali (%.2f) in report.txt, sovrascrivendolo; lo stdout è libero
