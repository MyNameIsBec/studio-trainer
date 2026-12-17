# Conta lettere e numeri con due thread

*Compito completo 10/07/2023 (traccia riscritta).* Data una **stringa alfanumerica** (senza spazi), realizza un programma C che istanzia **due thread** per contare rispettivamente le **lettere** e le **cifre** presenti in essa.

**Invocazione:** `./prog STRINGA`

**Output atteso (stampa finale)**

```
Lettere: X, Numeri: Y
```

con X = numero di lettere e Y = numero di cifre (i "numeri" sono le singole cifre). Esempio: `./prog abc123def45` → `Lettere: 6, Numeri: 5`. Codice d'uscita 0.

**Chiamate richieste:** `pthread_create`, `pthread_join`.

## Vincoli

- `argc == 2`; la stringa viene passata ai thread tramite puntatore (in una `struct` con anche il tipo di conteggio e il risultato).
- Ogni thread scrive in un campo separato: nessuna mutex.
- `pthread_join` prima di stampare.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
