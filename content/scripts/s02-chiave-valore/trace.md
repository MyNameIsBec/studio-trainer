# Coppie chiave=valore positive

Scrivi uno script bash `script.sh` che legge un file di configurazione fatto di commenti (`#`), righe vuote e coppie `chiave = valore`, e stampa solo le coppie con valore **strettamente positivo**.

**Invocazione:** `./script.sh FILE`

## Output atteso

Su stdout, una riga per coppia accettata, nell'ordine del file, nel formato esatto `chiave:valore`, **senza spazi** attorno a chiave e valore (`  indent = 7  ` diventa `indent:7`).

## Quali righe vengono scartate

- righe vuote e righe che iniziano (anche dopo spazi) con `#`;
- coppie con valore minore o uguale a 0 o non numerico;
- righe senza `=` (hanno valore vuoto, quindi non positivo).

I valori possono essere decimali (`0.5` è positivo e va stampato così com'è).

## Controlli sull'input

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`; il separatore è il carattere `=`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
