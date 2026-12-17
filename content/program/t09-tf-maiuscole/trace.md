# Thread function: maiuscole e minuscole

Variante "solo thread function" dell'esercizio del secondo appello. Scrivi **soltanto la thread function** `void *trasforma(void *arg)`, eseguita da due thread concorrenti sulla stessa stringa:

- `modo` 0: le lettere minuscole da `a` a `l` diventano maiuscole;
- `modo` 1: le lettere maiuscole da `M` a `Z` diventano minuscole;
- tutti gli altri caratteri restano invariati.

La funzione restituisce il **numero di caratteri cambiati** come puntatore a `int` allocato con `malloc`.

**Il `main` è fornito** (`harness.c`): il tuo file `trasforma.c` non deve definire `main`. L'header fornito è `trasforma.h`:

```c
#ifndef TRASFORMA_H
#define TRASFORMA_H

typedef struct {
    char *s;   /* stringa modificabile, condivisa dai due thread */
    int modo;  /* 0: lettere a-l -> maiuscole; 1: lettere M-Z -> minuscole */
} ArgTrasforma;

void *trasforma(void *arg);

#endif
```

**Invocazione:** (programma fornito) `./prog STRINGA`

**Stampa finale (a cura del main fornito)**

```
Stringa: <stringa trasformata>
Modificati (a-l): A
Modificati (M-Z): B
```

Se la funzione restituisce `NULL` il controllo fallisce (`nessun risultato`), senza crash.

## Vincoli

- Prototipo POSIX `void *trasforma(void *arg)`: cast di `arg` a `ArgTrasforma *` all'inizio.
- Risultato sull'heap, non sullo stack; nessuna mutex (categorie disgiunte).

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
