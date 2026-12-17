# Determinante 3x3 con Sarrus

Calcola il determinante di una matrice 3×3 con la regola di Sarrus usando **due thread**: uno somma i prodotti delle diagonali principali, l'altro quelli delle diagonali secondarie; il `main` sottrae le due somme.

```
| a b c |
| d e f | = aei + bfg + cdh - ceg - bdi - afh
| g h i |
```

**Invocazione:** `./prog a b c d e f g h i` (nove interi, per righe).

**Output atteso (stampa finale)**

```
Determinante: D
```

Esempio: `./prog 1 2 3 4 5 6 7 8 9` → `Determinante: 0`. Codice d'uscita 0.

**Chiamate richieste:** `pthread_create`, `pthread_join`.

## Vincoli

- I due thread scrivono variabili diverse: non serve una mutex.
- Attendi i thread con `pthread_join` prima di calcolare la differenza.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
