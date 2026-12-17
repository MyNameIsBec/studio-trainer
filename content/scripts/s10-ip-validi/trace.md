# Indirizzi IPv4 validi

Scrivi uno script bash `script.sh` che stampa le righe di un file che sono indirizzi IPv4 validi.

**Invocazione:** `./script.sh FILE`

## Output atteso

Su stdout, nell'ordine del file, le righe che sono **per intero** un indirizzo IPv4 valido: quattro numeri decimali da 0 a 255 separati da punti, **senza zeri iniziali superflui** (`0` va bene, `007` e `0199` no). Una riga con altro testo dopo l'indirizzo (`8.8.8.8 extra`) non è valida.

Esempi validi: `192.168.1.1`, `255.255.255.255`, `0.0.0.0`. Non validi: `256.1.1.1`, `10.0.0`, `1.2.3.4.5`, `1.2.3.a`, `0199.1.1.1`.

## Controlli sull'input

Controlli **aggiunti dal trainer** (la traccia originale non li chiede):

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`; si valuta una riga alla volta, per intero.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
