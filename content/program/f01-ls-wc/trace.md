# ls | wc -l con due figli

Scrivi un programma C che realizza `ls DIR | wc -l` con due processi figli collegati da una pipe: F1 esegue `ls DIR` con lo stdout ridiretto sulla pipe, F2 esegue `wc -l` con lo stdin ridiretto dalla pipe. Il padre non fa altro che attendere.

**Invocazione:** `./prog DIR` (la cartella corrente contiene le directory `docs` e `vuota`; `ls` è usato **senza** `-a`, quindi le voci nascoste non contano).

**Output atteso (stampa finale)**

Su stdout compare soltanto il numero stampato da `wc -l`: il numero di voci (file e sottocartelle) di `DIR`. Codice d'uscita 0.

**Chiamate richieste:** `fork`, `pipe`, `dup2`, `execlp`, `waitpid`.

## Vincoli

- Due `fork`: i figli sono esattamente due (`ls` e `wc`), il padre non fa `exec`.
- Il padre attende **entrambi** i figli con `waitpid`: la correzione segnala come errore i figli non attesi.
- Ogni processo chiude le estremità della pipe che non usa (altrimenti `wc` non vede mai EOF e il programma non termina).

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
