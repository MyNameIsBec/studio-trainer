# Produttore e consumatore con buffer limitato

Schema produttore/consumatore con due thread e un **buffer circolare di 4 posizioni** (`#define DIM 4`): il produttore inserisce i valori 1, 2, …, N; il consumatore li preleva e li stampa. Il produttore si ferma quando il buffer è pieno, il consumatore quando è vuoto.

**Invocazione:** `./prog N` con N ≥ 1.

**Output atteso (stampa finale)**

Esattamente N righe, nell'ordine dei valori prodotti e **nessun'altra stampa**:

```
Consumato: 1
Consumato: 2
...
Consumato: N
```

Il programma deve terminare. Codice d'uscita 0.

**Chiamate richieste:** `pthread_cond_wait`, `pthread_cond_signal`, `pthread_mutex_lock`.

## Vincoli

- Una mutex e due condition variable (`nonPieno`, `nonVuoto`).
- `pthread_cond_wait` sempre in un `while`; `pthread_cond_signal` dopo aver aggiornato il conteggio degli elementi.
- Il main attende i due thread con `pthread_join`. (Il limite di 4 posizioni non è verificabile dall'esterno: rispettalo comunque.)

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
