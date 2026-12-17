# Join tra due file chiave-valore

Scrivi uno script bash `script.sh` che, dati due file di coppie `chiave valore` (separate da spazi), per ogni chiave del **primo** file stampa la chiave con il valore che ha nel **secondo** file, se esiste.

**Invocazione:** `./script.sh FILE1 FILE2`

## Output atteso

Su stdout, una riga `chiave valore` (separati da un solo spazio) per ogni chiave di `FILE1` presente anche in `FILE2`, **nell'ordine di `FILE1`**. Il valore stampato è quello di `FILE2`; il valore di `FILE1` viene ignorato. Le chiavi di `FILE1` assenti in `FILE2` non producono nessuna riga.

## Controlli sull'input

- numero di argomenti diverso da 2: messaggio ed `exit 1`;
- `FILE1` non esiste (o non è un file regolare): messaggio ed `exit 1`;
- `FILE2` non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`; le chiavi sono uniche in ciascun file e non contengono spazi.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
