# File più grandi di una soglia

Scrivi uno script bash `script.sh` che, data una directory e una dimensione in byte, elenca i file regolari più grandi della soglia.

**Invocazione:** `./script.sh DIR SOGLIA`

## File prodotto

`large_files.txt` nella directory corrente (sovrascritto a ogni esecuzione): una riga per file nel formato esatto `nome: dimensione`, dove `nome` è il solo nome del file (senza `DIR/`) e `dimensione` i byte.

- Entrano solo i **file regolari** con dimensione **strettamente maggiore** di `SOGLIA`. Le sottodirectory sono escluse anche se `ls -l` mostra per loro una dimensione (tipicamente 4096).
- Ordine: quello di `ls` (alfabetico per byte, quindi lo stesso del glob `DIR/*`).
- Se nessun file supera la soglia il file è vuoto. Lo stdout non viene confrontato.

## Controlli sull'input

- numero di argomenti diverso da 2: messaggio ed `exit 1`;
- `DIR` non è una directory: messaggio ed `exit 1`;
- `SOGLIA` non è un intero maggiore o uguale a 0 (solo cifre): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`; i nomi dei file non contengono spazi e non ci sono file nascosti.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
