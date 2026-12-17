# Ridirezione dell'output di un comando su file

Scrivi un programma C che esegue un comando con lo stdout ridiretto su un file, come `cmd args > OUT` in una shell. Il figlio apre `OUT` (lo crea o lo tronca), ridirige lo stdout su di esso con `dup2` ed esegue il comando; il padre attende il figlio e stampa il suo stato di uscita.

**Invocazione:** `./prog OUT cmd [args ...]` (esempi: `./prog out.txt echo ciao`, `./prog out.txt sh -c "echo uno; exit 3"`).

**Output atteso (stampa finale)**

- Il file `OUT` contiene esattamente l'output del comando.
- Su stdout compare **solo** la riga stampata dal padre:

```
Stato: S
```

con `S` = codice di uscita del comando (`WEXITSTATUS`).

**Chiamate richieste:** `fork`, `open`, `dup2`, `execvp`, `waitpid`.

## Vincoli

- La ridirezione si fa nel figlio, prima di `exec`; il padre non tocca il proprio stdout.
- Se `exec` fallisce il figlio termina con `exit(127)`.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
