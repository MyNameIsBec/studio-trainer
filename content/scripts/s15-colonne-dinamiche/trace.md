# Stampa dinamica di colonne

Scrivi uno script bash `script.sh` che legge un file di misure dove ogni intestazione dice quale colonna leggere per le righe seguenti.

**Invocazione:** `./script.sh sensors.dat`

Il file alterna **intestazioni** (righe che iniziano con `#`, del tipo `# nome N`: il terzo campo `N` è il numero di colonna) e **righe di dati** (`sensore v1 v2 v3`).

## Output atteso (stdout)

- per ogni intestazione, una **riga vuota** (anche per la prima), e nessun'altra riga per l'intestazione;
- per ogni riga di dati: `campo1 N valore`, cioè il primo campo, il numero di colonna `N` della **più recente intestazione** e il campo numero `N` di quella riga.

Esempio: dopo `# temperatura 2`, la riga `s1 20 21 22` produce `s1 2 20` (il campo 2 della riga è `20`: il campo 1 è il nome del sensore).

## Controlli sull'input

Controlli **aggiunti dal trainer** (la traccia originale non li chiede):

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
