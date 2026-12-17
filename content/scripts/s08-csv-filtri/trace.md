# Filtri su un file CSV

Scrivi uno script bash `script.sh` che applica quattro filtri `grep` a un file CSV, scelti dal primo argomento.

**Invocazione:** `./script.sh MODO file.csv` con `MODO` ∈ `gt99`, `blu`, `terza-lt100`, `terza-vuota`.

## Output atteso (su stdout, ordine del file)

| MODO | Cosa stampa |
|---|---|
| `gt99` | le **righe intere** che contengono un numero maggiore di 99 (almeno tre cifre significative, zeri iniziali ignorati: `001` non conta, `100` sì) |
| `blu` | le **righe intere** che iniziano con `Blu` o `blu` |
| `terza-lt100` | la **terza colonna** (solo quella) delle righe il cui secondo campo è un numero minore di 100, se la terza colonna non è vuota |
| `terza-vuota` | le **righe intere** con la terza colonna vuota |

Il file di esempio ha sette righe (`blu,100,rosso`, `rosso,25,blu`, `Blu,810,,` ...) e ha sempre almeno tre campi per riga.

## Controlli sull'input

- `MODO` non riconosciuto: messaggio ed `exit 1`.
- Controlli **aggiunti dal trainer** (la traccia originale non li chiede): numero di argomenti diverso da 2 e file inesistente (o non regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`; il separatore del CSV è la virgola, nessun campo è tra virgolette.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
