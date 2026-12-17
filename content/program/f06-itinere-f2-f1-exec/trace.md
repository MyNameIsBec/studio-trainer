# Itinere: F2 legge il path, F1 lo esegue

*Prova in itinere 29/04/2026 (traccia riscritta).* Scrivi un programma C che genera **soltanto** i processi P (padre) con due figli F1 e F2:

- **F2** legge da tastiera (stdin) il path di un programma e lo invia a **F1** con una pipe;
- **F1** esegue quel programma con una funzione della famiglia `exec`;
- **P** attende la terminazione di F2 e stampa il PID di F2; poi attende anche F1.

**Invocazione:** `./prog`, con una riga su stdin contenente il path (es. `./saluta`, uno script eseguibile presente nella cartella corrente che stampa `ciao da $$`).

**Output atteso (stampa finale)**

- Il programma eseguito da F1 stampa `ciao da X` con X = PID di F1 (lo script stampa il proprio `$$`).
- P stampa una riga, **solo dopo** aver atteso F2:

```
PID di F2: N
```

L'ordine tra le due righe non è fissato. Codice d'uscita 0.

**Chiamate richieste:** `fork`, `pipe`, `waitpid`.

## Vincoli

- **Una sola pipe**, creata da P prima dei due `fork` (F2 scrive, F1 legge); P chiude subito entrambe le estremità.
- F1 toglie il `\n` dal path, esegue con `exec` (non `system`: il PID dello script deve essere quello di F1) e, se `exec` ritorna, stampa l'errore ed esce con `exit(1)`.
- Controlla `pipe`, `fork`, `read` (`n > 0`) e `fgets` (`NULL`).
- P attende **entrambi** i figli (F2, poi F1).

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
