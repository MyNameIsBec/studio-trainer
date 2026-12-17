# Stringa alternata cifre/lettere

Due thread generano una stringa di N caratteri: il thread A scrive **cifre** `[0-9]`, il thread B **lettere minuscole** `[a-z]`, e i caratteri devono comparire **alternati** (es. `15ad36gt78`), a partire dalla cifra. I caratteri sono casuali (`rand`).

**Invocazione:** `./prog N` con N ≥ 1.

**Output atteso (stampa finale)**

Una sola riga di esattamente N caratteri: le posizioni pari (0, 2, 4, …) sono cifre, le dispari lettere minuscole. Codice d'uscita 0.

**Chiamate richieste:** `pthread_create`, `pthread_join`, `pthread_mutex_lock`, `pthread_cond_wait`.

## Vincoli

- Sincronizza i thread con una mutex e una condition variable e una variabile `turno`.
- `pthread_cond_wait` va in un **`while`** che ricontrolla la condizione; dopo ogni scrittura cambia il turno e sveglia l'altro thread.
- Entrambi i thread devono terminare quando sono stati scritti N caratteri (anche se N è dispari): il programma non deve restare bloccato.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
