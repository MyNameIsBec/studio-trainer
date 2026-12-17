# Account con una shell valida

Scrivi uno script bash `script.sh` che, dato un file in formato `/etc/passwd` (campi separati da `:`), stampa i nomi degli account che hanno una shell "vera".

**Invocazione:** `./script.sh PASSWD`

## Output atteso

Su stdout, un nome utente (il primo campo) per riga, nell'ordine del file, per gli account il cui **ultimo campo** (la shell) termina con `bin/sh`, `bin/bash` oppure `bin/zsh` (quindi `/bin/sh`, `/bin/bash`, `/usr/bin/bash`, `/bin/zsh`...).

Non entrano gli account con `nologin`, né con shell diverse (`/usr/bin/fish`, `/bin/dash`...). Il file `passwd` della fixture è finto: nessun file reale del sistema viene letto.

## Controlli sull'input

Controlli **aggiunti dal trainer** (la traccia originale non li chiede):

- numero di argomenti diverso da 1: messaggio ed `exit 1`;
- il file non esiste (o non è un file regolare): messaggio ed `exit 1`.

## Convenzioni

- `LC_ALL=C.UTF-8`.
- Conta solo la shell: un `bin/sh` nel campo home (es. `/srv/bin/shared`) non rende valido l'account.
- Il messaggio d'errore può essere qualsiasi: si verifica solo exit ≠ 0 e che ci sia un messaggio.
