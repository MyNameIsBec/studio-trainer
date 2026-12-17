# Cancella mydirectory dopo averla ricevuta dal figlio

*Compito completo 26/06/2025 (traccia riscritta).* Scrivi un programma C che genera un processo F1 a partire da un processo P:

- **F1** invia a P, tramite una pipe, la stringa `mydirectory`;
- **P** legge la stringa, attende F1 ed esegue il comando di sistema necessario per cancellare la directory `mydirectory` e tutto il suo contenuto (`rm -r`, con una `exec*` oppure con `system`).

**Invocazione:** `./prog` (nella cartella corrente ci sono la directory `mydirectory` con file e sottocartelle e il file `altro.txt`, che **non** va toccato).

**Output atteso (stampa finale)**

Nessuna stampa richiesta: alla fine `mydirectory` non esiste più e `altro.txt` esiste ancora. Codice d'uscita 0.

**Chiamate richieste:** `fork`, `pipe`.

## Vincoli

- Una pipe creata prima del `fork`: F1 chiude `fd[0]`, scrive il nome e chiude `fd[1]`; P chiude `fd[1]`, legge, termina la stringa con `\0`.
- Se usi `exec`, P viene sostituito da `rm`: attendi F1 **prima** di eseguirla. Se usi `system`, costruisci il comando con `snprintf`.
- F1 deve essere atteso (la correzione segnala i figli non attesi).

## Compilatore

Il programma è compilato con `gcc -Wall -pthread` in modalità **C23** (gcc 16): una thread function deve essere dichiarata `void *f(void *arg)` — con `void *f()` il parametro non è più "qualunque" ma "nessuno" e il passaggio a `pthread_create` non compila — e un `#include` mancante è un **errore** di compilazione, non un avviso. I warning non bocciano l'esercizio.
