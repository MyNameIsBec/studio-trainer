# Conteggio dei match nei file `.txt`

Scrivi uno script bash `script.sh` che, dati un **pattern** e una **directory**, conta per ogni file `.txt` della directory le righe che corrispondono al pattern.

**Invocazione:** `./script.sh PATTERN DIR`

## Output atteso

- Per ogni file regolare `DIR/*.txt` con conteggio **maggiore di 0** una riga su stdout, nel formato esatto:
  `DIR/nome.txt: N match(es)`
  (il percorso è quello che si ottiene espandendo `DIR/*.txt`, quindi con `DIR` scritto come nell'argomento).
- I file con 0 match non compaiono. Nessun'altra riga su stdout.
- Le stesse righe, identiche, vanno anche nel file `results.txt` della directory corrente. Il file viene **sovrascritto** a ogni esecuzione (se non c'è nessun match resta vuoto).

## Controlli sull'input

- numero di argomenti diverso da 2: messaggio ed `exit 1`;
- `DIR` non è una directory: messaggio ed `exit 1`.

## Convenzioni

- Lo script gira con `LC_ALL=C.UTF-8`: l'ordine dei file è quello dell'espansione del glob `*.txt` (ordine dei byte).
- Il pattern è un'espressione regolare di `grep` (base). Il conteggio è per **righe**, non per occorrenze.
- Solo file **regolari**: una directory il cui nome termina in `.txt` va ignorata. Altri tipi di file (es. `.md`) non vengono considerati.
- Il messaggio d'errore può essere qualsiasi: si verifica solo il codice d'uscita diverso da 0 e la presenza di un messaggio.
