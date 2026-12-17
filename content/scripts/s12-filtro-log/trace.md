# Filtraggio di un log di accessi

Scrivi uno script bash `script.sh` che segnala le righe "sospette" di un log di accessi web.

**Invocazione:** `./script.sh access.log`

Ogni riga del log ha il formato `IP METODO PATH STATO` (campi separati da spazi), ad esempio `10.0.0.2 POST /login 401`.

## Output atteso (stdout, nell'ordine del file)

- per ogni riga con metodo `POST` **e** stato `401`: la riga intera, così com'è;
- per ogni riga con stato `403` (con qualunque metodo): `BLOCKED: IP tried PATH`;
- alla fine `Totale righe segnalate: N`, con `N` il numero di righe segnalate dalle due regole sopra. Se nessuna riga è segnalata si stampa `Totale righe segnalate: 0`.

Le altre righe (stato 200, o `401` con metodo diverso da `POST`) non producono output.

## Controlli sull'input

Controlli **aggiunti dal trainer** (la traccia originale non li chiede):

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`; lo stato è confrontato come stringa.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
