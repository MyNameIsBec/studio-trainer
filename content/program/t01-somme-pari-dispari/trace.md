# Somme pari e dispari con due thread

Scrivi un programma C con Pthreads che, dato un array di interi, usa **due thread** per calcolare la somma degli elementi in posizione pari (0, 2, 4, …) e dispari (1, 3, 5, …). Il `main` crea i thread, li attende e stampa i risultati.

**Invocazione:** `./prog n1 n2 ...` (almeno un numero; le posizioni si contano da 0 sull'elenco dei numeri, i valori sono interi anche negativi).

**Output atteso (stampa finale)**

```
Pari: X, Dispari: Y
```

una sola riga. Esempio: `./prog 1 2 3 4 5 6 7 8` → `Pari: 16, Dispari: 20`. Codice d'uscita 0.

**Chiamate richieste:** `pthread_create`, `pthread_join`.

## Vincoli

- I due thread scrivono variabili diverse: non serve una mutex.
- Attendi i thread con `pthread_join` **prima** di stampare.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
