# Media dei voti

Scrivi uno script bash `script.sh` che legge un file di voti e stampa la media di ciascuno studente.

**Invocazione:** `./script.sh voti.txt`

Ogni riga del file ha il formato `Nome voto1 voto2 voto3` (campi separati da spazi, anche più di uno).

## Output atteso (stdout)

1. la riga di intestazione `Nome Media`;
2. una riga `nome media` per ogni riga del file, nell'ordine del file, dove `media` è la media dei tre voti **nel formato numerico di default di awk** (es. `27.6667`, `25`): non usare `printf` con un numero fisso di decimali;
3. come ultima riga `Studenti analizzati: N`.

## Controlli sull'input

Controlli **aggiunti dal trainer** (la traccia originale non li chiede):

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`; il separatore decimale è il punto.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
