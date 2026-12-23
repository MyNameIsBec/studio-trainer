# File con i permessi richiesti

**Prova d'origine:** Compito completo 26/06/2023, quesito 2.

Scrivi uno script bash `script.sh` che, dato il percorso di una cartella `folder`, mostra i file leggibili e scrivibili dal proprietario, eseguibili dal gruppo e leggibili dagli altri.

**Invocazione:** `./script.sh folder`

## Scelte interpretative (dichiarate)

- I permessi devono essere **esattamente** questi: proprietario lettura e scrittura, gruppo sola esecuzione, altri sola lettura; né più né meno (non "almeno questi"): un file con anche solo un permesso in più non va stampato.
- Si considerano solo i **file regolari** direttamente dentro `folder` (**non ricorsivo**): le sottocartelle sono escluse e non si guarda al loro interno.
- I permessi sono quelli del proprietario, del gruppo e degli altri scritti sul file, non quelli di chi esegue lo script.

## Output atteso (stdout)

Il **solo nome** (basename, senza `folder/`) di ciascun file che soddisfa la condizione, uno per riga, nell'ordine del glob `folder/*`. Se nessun file soddisfa la condizione non si stampa nulla.

## Controlli sull'input

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- l'argomento non è una directory: messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
