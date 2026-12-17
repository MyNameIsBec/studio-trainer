# Diagonale di una matrice

Scrivi uno script bash `script.sh` che stampa la diagonale principale di una matrice quadrata.

**Invocazione:** `./script.sh matrix.txt`

Il file contiene una matrice quadrata: una riga per riga della matrice, elementi separati da spazi.

## Output atteso (stdout)

Gli elementi della diagonale principale (riga 1 colonna 1, riga 2 colonna 2, ...), **uno per riga**, dall'alto in basso. Per la matrice `1 2 3 / 4 5 6 / 7 8 9` si stampano `1`, `5`, `9` su tre righe.

## Controlli sull'input

Controlli **aggiunti dal trainer** (la traccia originale non li chiede):

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
