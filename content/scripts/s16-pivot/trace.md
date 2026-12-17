# Tabella pivot

Scrivi uno script bash `script.sh` che raggruppa le misure di un file per chiave.

**Invocazione:** `./script.sh sensors2.txt`

Ogni riga ha il formato `chiave istante valore` (es. `temp 10:00 21`); le righe non sono ordinate.

## Output atteso (stdout)

Una riga per ogni chiave nel formato `chiave v1,v2,...`, con i valori separati da virgola **senza spazi**, e le chiavi in **ordine di `sort`** (alfabetico). Dentro una chiave i valori seguono l'ordine che si ottiene ordinando le righe del file con `sort` sull'intera riga (cioè per istante).

Esempio: le righe `temp 10:00 21` e `temp 11:00 22` producono `temp 21,22`.

## Controlli sull'input

Controlli **aggiunti dal trainer** (la traccia originale non li chiede):

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
