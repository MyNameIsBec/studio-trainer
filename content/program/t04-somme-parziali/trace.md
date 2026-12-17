# Somme parziali con mutex

Somma i numeri da 1 a N con **T thread** che aggiornano la **stessa variabile condivisa** `long long totale`. I numeri 1..N sono divisi in T blocchi contigui (il thread k prende `N/T` numeri; l'ultimo assorbe il resto).

**Invocazione:** `./prog T N` con 2 ≤ T ≤ 8 e 10^5 ≤ N ≤ 10^6.

**Output atteso (stampa finale)**

```
Somma: S
```

con S = N(N+1)/2. Codice d'uscita 0.

**Chiamate richieste:** `pthread_create`, `pthread_join`, `pthread_mutex_lock`.

## Vincoli

- **Per ogni numero i** del suo blocco, ogni thread esegue `lock; totale += i; unlock` direttamente sulla variabile condivisa (niente somma locale): così l'assenza di mutua esclusione produce davvero somme sbagliate.
- Il programma viene eseguito più volte: basta una sola esecuzione errata per bocciarlo.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
