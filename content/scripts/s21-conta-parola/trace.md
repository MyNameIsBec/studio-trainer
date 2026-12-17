# Occorrenze di una parola

**Prova d'origine:** Secondo appello 2026, quesito di scripting.

Scrivi uno script bash `script.sh` che, dati un file e una parola, conta quante volte la parola compare nel file e salva il numero in `report.txt`.

**Invocazione:** `./script.sh FILE PAROLA`

## Scelte interpretative (dichiarate)

- Si contano le **occorrenze**, non le righe: `gatto gatto` sulla stessa riga vale 2.
- La parola va trovata come **parola intera**: `gattone` e `gattino` non contano per `gatto`; `gatto,` e `gatto.` sì (la punteggiatura non fa parte della parola).
- Il confronto è **case sensitive**: `Gatto` non conta per `gatto`.
- La parola è testo semplice (nessuna espressione regolare).

## File prodotto

`report.txt` nella directory corrente (sovrascritto a ogni esecuzione), con una sola riga: il numero di occorrenze (anche `0`). Lo stdout non viene confrontato.

## Controlli sull'input

- numero di argomenti diverso da 2: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
