# Thread function: conta lettere o cifre

Variante "solo thread function" dell'esercizio del 10/07/2023. Scrivi **soltanto la thread function** `void *conta(void *arg)`, eseguita da due thread concorrenti sulla stessa stringa alfanumerica: con `cosa` 0 conta le **lettere**, con `cosa` 1 conta le **cifre**. Restituisce il conteggio come puntatore a `int` allocato con `malloc`.

**Il `main` è fornito** (`harness.c`): il tuo file `conta.c` non deve definire `main`. L'header fornito è `conta.h`:

```c
#ifndef CONTA_H
#define CONTA_H

typedef struct {
    const char *s;  /* stringa alfanumerica, senza spazi */
    int cosa;       /* 0: conta le lettere; 1: conta le cifre */
} ArgConta;

void *conta(void *arg);

#endif
```

**Invocazione:** (programma fornito) `./prog STRINGA`

**Stampa finale (a cura del main fornito)**

```
Lettere: X, Numeri: Y
```

Se la funzione restituisce `NULL` compare `nessun risultato` al posto del numero (controllo fallito, senza crash).

## Vincoli

- Prototipo POSIX `void *conta(void *arg)`: cast di `arg` a `ArgConta *` all'inizio.
- Risultato sull'heap, non sullo stack; usa `<ctype.h>` con cast a `unsigned char`.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
