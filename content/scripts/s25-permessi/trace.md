# File con permessi rw---xr--

**Prova d'origine:** Compito completo 26/06/2023, quesito 2.

Scrivi uno script bash `script.sh` che, dato il percorso di una cartella `folder`, mostra i file leggibili e scrivibili dal proprietario, eseguibili dal gruppo e leggibili dagli altri.

**Invocazione:** `./script.sh folder`

## Scelte interpretative (dichiarate)

- I permessi devono essere **esattamente** `rw-` `--x` `r--`, cioè `614` in ottale (non "almeno questi"): un file `714` o `615` non va stampato.
- Si considerano solo i **file regolari** direttamente dentro `folder` (**non ricorsivo**): le sottocartelle sono escluse e non si guarda al loro interno.
- I permessi vanno letti dal file (`stat -c %a`), non con `[ -r ]`/`[ -w ]`, che riguardano l'utente che esegue lo script e non il proprietario.

## Output atteso (stdout)

Il **solo nome** (basename, senza `folder/`) di ciascun file che soddisfa la condizione, uno per riga, nell'ordine del glob `folder/*`. Se nessun file soddisfa la condizione non si stampa nulla.

## Controlli sull'input

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- l'argomento non è una directory: messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
