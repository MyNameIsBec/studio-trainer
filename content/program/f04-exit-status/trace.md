# Stato di uscita dei figli

Il padre crea N figli; il figlio i (i = 1..N) termina con `exit(i)`. Il padre li attende **in ordine di creazione** e stampa lo stato di ciascuno.

**Invocazione:** `./prog N` con 1 ≤ N ≤ 20.

**Output atteso (stampa finale)**

N righe, nell'ordine di creazione dei figli:

```
Figlio 1 terminato con stato 1
Figlio 2 terminato con stato 2
...
Figlio N terminato con stato N
```

**Chiamate richieste:** `fork`, `waitpid`, `exit`.

## Vincoli

- I figli sono N, tutti creati dal padre (nessun figlio ne crea altri).
- L'ordine delle righe è quello di creazione, anche se i figli terminano in ordine diverso: attendi ciascuno con `waitpid` sul suo PID e ricava lo stato con `WEXITSTATUS`.
- Usa `exit(i)` (non `_exit`, non `return`) nel figlio.

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
