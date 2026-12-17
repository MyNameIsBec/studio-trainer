# Riordinare i campi di `persone.csv`

Scrivi uno script bash `script.sh` che riordina i campi di un elenco di persone.

**Invocazione:** `./script.sh persone.csv`

Ogni riga ha il formato `Nome, Cognome, email` (dopo ogni virgola c'è uno spazio). Il cognome può contenere uno spazio (`Lo Verde`).

## Output atteso (stdout)

Per ogni riga, nell'ordine del file: `Cognome Nome,email`: cognome e nome separati da **un solo spazio**, poi una virgola, poi l'email, **senza spazi iniziali né attorno alla virgola**.

Esempio: `Mario, Rossi, mario.rossi@unipa.it` diventa `Rossi Mario,mario.rossi@unipa.it`.

## Controlli sull'input

Controlli **aggiunti dal trainer** (la traccia originale non li chiede):

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
