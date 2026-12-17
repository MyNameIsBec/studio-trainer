# Conteggio dei file per estensione

**Prova d'origine:** Terzo appello 2026, quesito 3.

Scrivi uno script bash `script.sh` che, data una cartella e due estensioni, conta i file che hanno quelle estensioni e salva il risultato in `ppo.csv`.

**Invocazione:** `./script.sh DIR EXT1 EXT2` con le estensioni **senza punto** (`txt`, non `.txt`).

## Scelte interpretative (dichiarate)

- La ricerca è **ricorsiva** (si scende nelle sottocartelle), come fa `find`.
- Si contano solo i **file regolari** il cui nome **termina** con `.EXT`: una cartella chiamata `x.txt` non conta; `a.txt.bak` non conta per `txt`.
- Le maiuscole sono distinte: `B.TXT` non conta per `txt`.

## File prodotto

`ppo.csv` nella directory corrente (sovrascritto a ogni esecuzione) con **due righe**, nell'ordine degli argomenti, nel formato esatto `EXT : N` (estensione, spazio, due punti, spazio, numero). Se per un'estensione non c'è nessun file la riga è `EXT : 0`. Lo stdout non viene confrontato.

## Controlli sull'input

- numero di argomenti diverso da 3: messaggio ed `exit 1`;
- `DIR` non è una directory: messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
