# Totale dei byte dei file (escluse le cartelle)

Scrivi uno script bash `script.sh` che, a partire dall'output (finto, salvato in un file) di `ls -l`, calcola il totale dei byte dei file escludendo le cartelle.

**Invocazione:** `./script.sh ls_l.txt`

Il file contiene l'output di `ls -l`: una prima riga `total N` e poi una riga per elemento (`permessi link utente gruppo dimensione mese giorno ora nome`).

## Output atteso (stdout)

Una sola riga: `Total used memory N`, con `N` = somma della **quinta colonna** (dimensione) di tutte le righe il cui primo campo **non inizia con `d`**. Le righe dei collegamenti simbolici (`l...`) contano; la riga `total N` ha il quinto campo vuoto e non aggiunge nulla. Se non c'è nulla da sommare `N` è 0.

## Controlli sull'input

Controlli **aggiunti dal trainer** (la traccia originale non li chiede):

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
