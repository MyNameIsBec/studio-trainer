# Riformattazione di un inventario CSV

Scrivi uno script bash `script.sh` che legge un inventario in CSV e ne stampa una versione riformattata con il valore di ogni articolo.

**Invocazione:** `./script.sh inventory.csv`

Il file ha una riga di intestazione e poi righe `item,category,quantity,unit_price`.

## Output atteso (stdout)

- la riga di intestazione **non** viene stampata;
- per ogni articolo una riga `item | category | totale` (campi separati da ` | `, con spazi), dove `totale` = `quantity` × `unit_price` nel formato numerico di default di awk;
- come ultima riga `Totale: X`, con `X` la somma dei totali (esattamente `Totale: ` seguito dal numero, **senza** ` | `).

## Controlli sull'input

Controlli **aggiunti dal trainer** (la traccia originale non li chiede):

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`; il separatore decimale è il punto.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
