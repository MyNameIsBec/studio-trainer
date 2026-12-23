# Terzo appello: F1 - P - F2

*Terzo appello 2026 (traccia riscritta).* Scrivi un programma C che genera **soltanto** i processi F1 - P - F2 (P al centro, F1 e F2 suoi figli):

- **P** legge da stdin il nome di un file, lo invia a **F2** e attende la fine di F1 (e poi di F2);
- **F2** riceve da P il nome e lo invia a **F1**;
- **F1** riceve il nome ed esegue il comando `bash <nome>`.

**Invocazione:** `./prog`, con una riga su stdin contenente il nome dello script (es. `saluta.sh`, presente nella cartella corrente, che stampa `ciao da $$`).

**Output atteso (stampa finale)**

La sola riga stampata dallo script, eseguito da F1:

```
ciao da X
```

con X = PID di F1. Codice d'uscita 0.

**Chiamate richieste:** `fork`, `pipe`, `waitpid`.

## Vincoli

- I processi comunicano tramite pipe. F1 esegue `bash <nome>` con una funzione `exec*`.
- P attende F1 e poi F2. La correzione segnala anche le pipe lasciate aperte.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
