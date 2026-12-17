# Numeri di riga con `@`

Scrivi uno script bash `script.sh` che, data una directory, per ogni file regolare in essa stampa i numeri delle righe che contengono il carattere `@`.

**Invocazione:** `./script.sh DIR`

## Output atteso

Su stdout, una riga per ogni riga con `@` di ogni file, nel formato esatto `DIR/nome: N` dove `N` è il numero di riga (la prima riga è la 1).

- I file si scorrono nell'ordine del glob `DIR/*`; dentro ogni file i numeri sono in ordine crescente.
- Una riga che contiene più `@` produce **una sola** riga di output.
- I file senza `@` non producono nulla.
- Le sottodirectory vengono ignorate (non si scende al loro interno).

## Controlli sull'input

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- `DIR` non è una directory: messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`; `DIR` viene scritto senza `/` finale, così il percorso stampato è `DIR/nome`.
- È la variante "file: riga" del quesito 2 della simulazione di prova finale.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
