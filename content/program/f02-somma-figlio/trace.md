# Somma calcolata dal figlio

Scrivi un programma C che crea una pipe e un processo figlio. Il padre invia al figlio, tramite la pipe, i numeri interi passati come argomenti; il figlio li legge fino a EOF e stampa la somma. Il padre attende il figlio e ne stampa lo stato di uscita.

**Invocazione:** `./prog n1 n2 ...` (almeno un numero intero).

**Output atteso (stampa finale)**

Due righe, in quest'ordine:

```
Somma: X
Figlio terminato con stato 0
```

`X` è la somma dei numeri; la prima riga la stampa il **figlio**, la seconda il **padre** dopo `wait` (lo stato è il codice di `exit` del figlio, che termina con `exit(0)`).

**Chiamate richieste:** `fork`, `pipe`, `wait`.

## Vincoli

- I numeri viaggiano come `int` binari (`write`/`read` con `sizeof`), non come testo.
- Il figlio chiude `fd[1]` prima di leggere; il padre chiude `fd[1]` dopo l'ultima scrittura (EOF per il figlio).
- Un solo figlio, atteso dal padre.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
