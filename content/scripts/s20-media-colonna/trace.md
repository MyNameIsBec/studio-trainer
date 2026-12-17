# Media di una colonna di un CSV

**Prova d'origine:** Prova finale 11/06/2026, quesito 2.

Scrivi uno script bash `script.sh` che, dati un file CSV e un intero `C`, calcola la media dei valori della colonna `C` e la salva in un file di output.

**Invocazione:** `./script.sh file.csv C`

## Scelte interpretative (dichiarate)

- La **prima riga del CSV è un'intestazione** e non entra nella media.
- Il file di output si chiama **`report.txt`** (il foglio stampato dell'esame dice `report.txt`; la trascrizione in testo dice `report.csv`: qui vale il foglio).
- Le colonne sono numerate da 1 e il separatore è la virgola; i valori possono essere negativi o decimali; non ci sono valori vuoti né campi tra virgolette.

## File prodotto

`report.txt` nella directory corrente (sovrascritto a ogni esecuzione) con **una sola riga**: la media della colonna `C` con due decimali (`%.2f`), ad esempio `8.69`. Lo stdout è libero e non viene confrontato.

## Controlli sull'input

- numero di argomenti diverso da 2: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`;
- `C` non è un intero positivo (`abc`, `0`, `-2`, `1.5`): messaggio ed `exit 1`;
- `C` è maggiore del numero di colonne del file: messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
