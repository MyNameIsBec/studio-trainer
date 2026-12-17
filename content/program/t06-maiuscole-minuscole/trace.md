# Secondo appello: maiuscole e minuscole con due thread

*Secondo appello 2026 (resoconto a memoria, traccia riscritta).* In una stringa sostituisci le lettere **minuscole dalla `a` alla `l`** con le maiuscole e le lettere **maiuscole dalla `M` alla `Z`** con le minuscole; tutti gli altri caratteri restano invariati. Usa **due thread** sulla stessa stringa: uno per ciascuna trasformazione.

**Invocazione:** `./prog STRINGA` (nessuno spazio; contiene lettere, cifre e simboli).

**Output atteso (stampa finale)**

Una riga con la stringa trasformata. Esempio: `./prog Hello_World42` → `hELLO_wORLD42`. Codice d'uscita 0.

**Chiamate richieste:** `pthread_create`, `pthread_join`.

## Vincoli

- I due thread toccano insiemi di caratteri disgiunti: non serve una mutex.
- Passa a ogni thread una `struct` (stringa e categoria) come `void *arg`; modifica una copia della stringa (non `argv[1]` direttamente).
- `pthread_join` prima di stampare.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
