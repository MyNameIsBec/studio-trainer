# Conteggio delle righe ERROR

Scrivi uno script bash `script.sh` che, dato un file di log, raccoglie le righe che contengono `ERROR` (in qualunque combinazione di maiuscole e minuscole) e ne riporta il totale.

**Invocazione:** `./script.sh LOG`

## File prodotto

`error_count.txt` nella directory corrente (sovrascritto a ogni esecuzione):

1. le righe del log che contengono `ERROR` (case-insensitive), nell'ordine originale e così come sono;
2. come ultima riga `Totale righe ERROR: N`, con `N` = numero di quelle righe. Se non ce ne sono, il file contiene solo `Totale righe ERROR: 0`.

Lo stdout non viene confrontato.

## Controlli sull'input

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`. Il confronto è per **sottostringa**: una riga conta se contiene `error` in una qualunque capitalizzazione.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
