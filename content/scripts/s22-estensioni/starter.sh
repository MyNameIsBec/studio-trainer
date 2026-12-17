#!/bin/bash
# TODO: controlla che gli argomenti siano esattamente 3 (DIR, EXT1, EXT2), altrimenti messaggio ed exit 1
# TODO: controlla che DIR sia una directory, altrimenti messaggio ed exit 1
# TODO: azzera ppo.csv (sovrascritto a ogni esecuzione)
# TODO: per ognuna delle due estensioni conta i file regolari DIR/**/*.EXT (find -type f -name), ricorsivamente
# TODO: scrivi in ppo.csv una riga "EXT : N" per estensione, nell'ordine degli argomenti
