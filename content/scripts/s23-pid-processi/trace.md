# PID dei processi per nome

**Prova d'origine:** Compito completo 26/06/2025, quesito 3.

Scrivi uno script bash `script.sh` che stampa il **PID di tutti i processi** il cui nome **inizia con la lettera specificata** in input e **termina con un numero**.

**Invocazione:** `./script.sh LETTERA`

## Processi finti e sandbox

Per rendere il risultato indipendente da cosa gira sul tuo PC, lo script viene eseguito in una sandbox con uno spazio dei PID **isolato**: vede solo i processi finti avviati per il caso (`server1`, `server22`, `sx`, `s3cret`, `backup3`) più quelli di servizio della sandbox (`bash`, `ps`, `awk`, `sleep`, `seq`, `grep`...), nessuno dei quali termina con una cifra. Questo esercizio richiede `bwrap` (bubblewrap): senza, non viene eseguito.

## Scelte interpretative (dichiarate)

- Il "nome" del processo è il nome del comando (`comm`), non la riga di comando con i suoi argomenti.
- Il confronto con la lettera è **case sensitive**.
- Se nessun processo corrisponde il comportamento non viene verificato.

## Output atteso (stdout)

I PID, **uno per riga, in qualsiasi ordine**. Ad esempio con la lettera `s` si stampano i PID di `server1` e `server22` ma non quelli di `sx` (non termina con una cifra) né di `s3cret` (termina con una lettera) né di `backup3` (inizia con un'altra lettera).

## Controlli sull'input

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- l'argomento non è **una sola lettera** (`ab`, `7`): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
