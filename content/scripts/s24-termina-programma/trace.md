# Termina un programma

**Prova d'origine:** Compito completo 10/07/2023, quesito 2.

Realizza uno script che, dato in ingresso il **nome di un programma**, verifichi che questo sia attualmente in esecuzione ed eventualmente ne provochi la **terminazione**. Esempio: `./termina.sh firefox`.

**Invocazione:** `./termina.sh NOME` (nella sandbox il file si chiama `script.sh`).

## Processi finti e sandbox

Lo script viene eseguito in una sandbox con uno spazio dei PID **isolato**: vede solo i processi finti avviati per il caso (ad esempio `firefox` e `firefox-bin`, in realtà `sleep` con un altro nome) e quelli di servizio della sandbox. **Nessun processo reale del tuo PC è visibile né raggiungibile**, quindi terminare i processi non comporta rischi. Questo esercizio richiede `bwrap` (bubblewrap): senza, non viene eseguito.

## Scelte interpretative (dichiarate)

- Il nome deve coincidere **esattamente** con il nome del processo (`comm`), maiuscole comprese: `firefox` non deve terminare `firefox-bin` né un processo chiamato `firefox2`, e `fire` non corrisponde a `firefox`.
- Se ci sono **più istanze** con quel nome, si terminano tutte.
- Il comportamento è lo stesso (codice d'uscita **0**) sia se il programma è stato terminato sia se non era in esecuzione.

## Output atteso (stdout)

- se almeno un processo di nome esattamente `NOME` è in esecuzione: lo si termina e si stampa `NOME terminato`;
- altrimenti si stampa `NOME non in esecuzione`.

## Controlli sull'input

- numero di argomenti diverso da 1 (o argomento vuoto): messaggio ed `exit 1` (diverso da 0).

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
