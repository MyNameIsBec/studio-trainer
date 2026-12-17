# Somme pari e dispari con due processi

Riscrittura con i **processi** dell'esercizio sui thread: dato un array di interi, due processi figli calcolano la somma degli elementi in posizione pari (0, 2, 4, …) e dispari (1, 3, 5, …) e inviano il risultato al padre, che lo stampa.

**Invocazione:** `./prog n1 n2 ...` (almeno un numero; le posizioni si contano da 0 sull'elenco dei numeri).

**Output atteso (stampa finale)**

```
Pari: X, Dispari: Y
```

una sola riga, stampata dal **padre** dopo aver letto le due somme e atteso i figli. Se non ci sono elementi in posizione dispari, `Y` vale 0.

**Chiamate richieste:** `fork`, `pipe`, `waitpid`.

## Vincoli

- **Una pipe per figlio** (due in tutto), create prima dei `fork`; ogni figlio scrive il proprio risultato come `int` binario e chiude le estremità che non usa.
- Il padre attende **entrambi** i figli.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
