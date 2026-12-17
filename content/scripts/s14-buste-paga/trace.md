# Buste paga

Scrivi uno script bash `script.sh` che legge un file di buste paga e stampa il lordo di ciascun dipendente e due totali.

**Invocazione:** `./script.sh payroll.dat`

Il file contiene **record separati da `;`**; i campi di un record sono separati da `:` e hanno il formato `nome:NOME:dept:REPARTO:ore:ORE:tariffa:TARIFFA` (il file termina con `;` e un a-capo).

## Calcolo

`lordo` = `ORE × TARIFFA` fino a 40 ore; oltre le 40 ore, le ore in più sono pagate 1,5 volte la tariffa: `40 × TARIFFA + (ORE − 40) × TARIFFA × 1,5`.

## Output atteso (stdout)

1. per ogni record una riga con **tre campi separati da TAB**: `nome<TAB>dept<TAB>lordo` (formato numerico di default di awk);
2. una **riga vuota**;
3. `Totale buste paga: X` (somma di tutti i lordi);
4. `Totale Engineering: Y` (somma dei lordi del reparto `Engineering`; 0 se non ce ne sono).

Il "record" vuoto dopo l'ultimo `;` non deve produrre nessuna riga di dati.

## Controlli sull'input

Controlli **aggiunti dal trainer** (la traccia originale non li chiede):

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`; il separatore decimale è il punto.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
