# Numeri minori o maggiori di una soglia (solo regex)

Scrivi uno script bash `script.sh` che, dato un file con **un numero per riga**, stampa le righe che soddisfano una condizione scelta dal primo argomento. L'obiettivo è esercitarsi con le espressioni regolari: si ragiona sulle cifre, non sul valore.

**Invocazione:** `./script.sh MODO FILE` con `MODO` ∈ `lt10`, `gt35`, `lt255`.

## Output atteso (su stdout, ordine del file, righe intere)

| MODO | Righe stampate |
|---|---|
| `lt10` | numeri minori di 10, con eventuali zeri iniziali (`007`), **inclusi i negativi** (`-3`) |
| `gt35` | numeri maggiori di 35, con eventuali zeri iniziali (`099`); i negativi non compaiono |
| `lt255` | numeri **non negativi** minori di 255, con eventuali zeri iniziali; i negativi non vengono considerati in questa modalità |

Esempio: con le righe `0 7 007 10 35 36 099 100 254 255 256 1000 -3` si ottiene `lt10` → `0 7 007 -3`; `gt35` → `36 099 100 254 255 256 1000`; `lt255` → `0 7 007 10 35 36 099 100 254`.

## Controlli sull'input

- `MODO` non riconosciuto: messaggio ed `exit 1`.
- Controlli **aggiunti dal trainer** (la traccia originale non li chiede): numero di argomenti diverso da 2 e file inesistente (o non regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`; ogni riga del file contiene un solo intero, senza spazi.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
