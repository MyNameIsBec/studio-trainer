# Scambio dei PID tra padre e figlio

*Compito completo 26/06/2023 (traccia riscritta).* Scrivi un programma C che genera due processi (padre e un figlio) con questo comportamento: il padre invia al figlio il **proprio PID**; il figlio riceve il PID del padre e risponde inviando il **proprio PID**; ciascuno stampa il PID ricevuto.

**Invocazione:** `./prog` (nessun argomento).

**Output atteso (stampa finale)**

Due righe, una per processo (l'ordine tra le due non è fissato):

```
Figlio: PID del padre = X
Padre: PID del figlio = Y
```

con X = PID del padre e Y = PID del figlio, **ricevuti tramite le pipe** (non ottenuti con `getppid()`). Codice d'uscita 0.

**Chiamate richieste:** `fork`, `pipe`, `wait`.

## Vincoli

- Due pipe (le pipe sono unidirezionali), una per verso, create prima del `fork`; ogni processo chiude le estremità che non usa.
- Il PID viaggia come `pid_t` binario (con `sizeof`).
- Controlla `fork`, `read` e `write`; il padre attende il figlio con `wait`.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
