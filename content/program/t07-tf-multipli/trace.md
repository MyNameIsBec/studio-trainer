# Itinere: thread function sui multipli di 15 e di 3

*Prova in itinere 29/04/2026 (traccia riscritta).* Scrivi **soltanto la thread function** `void *modifica(void *arg)`, che viene eseguita da **due thread concorrenti** su uno stesso array di interi. Ciascun thread si occupa **esclusivamente** di una categoria:

- divisore 15: imposta a `-1` i multipli di 15 (anche lo 0);
- divisore 3: imposta a `1` i multipli di 3 che **non** sono multipli di 15.

La funzione restituisce come valore di ritorno il **numero di valori modificati**, come puntatore a `int` allocato con `malloc`.

**Il `main` è fornito** (file `harness.c`): crea i due thread, li attende, stampa il risultato e libera i valori restituiti. Il tuo file `modifica.c` non deve definire `main`. L'header fornito è `multipli.h`:

```c
#ifndef MULTIPLI_H
#define MULTIPLI_H

typedef struct {
    int *v;        /* array condiviso dai due thread */
    int n;         /* numero di elementi di v */
    int divisore;  /* 15 oppure 3: la categoria di cui il thread si occupa */
} ArgMultipli;

void *modifica(void *arg);

#endif
```

**Invocazione:** (programma fornito) `./prog n1 n2 ...` (interi tra -100 e 100).

**Stampa finale (a cura del main fornito)**

```
Array: v0 v1 v2 ...
Modificati (15): A
Modificati (3): B
```

dove `Array:` mostra l'array dopo la modifica. Se la funzione restituisce `NULL` il controllo fallisce (`nessun risultato`), senza crash.

## Vincoli

- Prototipo POSIX `void *modifica(void *arg)`: converti `arg` in `ArgMultipli *` con un cast all'inizio.
- Il risultato va sull'**heap** (`malloc`), non l'indirizzo di una variabile locale.
- Nessuna mutex: le categorie sono disgiunte e i valori scritti (`-1`, `1`) non sono multipli di 3.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
