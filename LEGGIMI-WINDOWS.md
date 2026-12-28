# Studio Trainer su Windows

Non serve Obsidian: le note delle lezioni sono dentro l'app.

## Installare

1. **Node.js**, versione LTS: <https://nodejs.org>.
2. **R**, per gli esercizi di Statistica: <https://cran.r-project.org/bin/windows/base/>. Poi, dentro R:

   ```r
   install.packages(c("MASS", "dplyr", "labstatR", "moments"))
   ```

3. **Un JDK**, per gli esercizi Java: <https://adoptium.net>. Non serve modificare il PATH.

R e JDK sono facoltativi: senza, l'app parte lo stesso e dice che cosa non può correggere.

## Avviare

Doppio clic su **Avvia Studio Trainer.cmd**. La prima volta scarica i componenti e ci mette qualche minuto; poi si apre
<http://localhost:5180> nel browser. Per fermarla, chiudi la finestra nera.

## Che cosa funziona

| | Windows | Windows con WSL |
|---|---|---|
| Lezioni, quiz, orale, esercizi di calcolo | sì | sì |
| Esercizi e prove in R | sì | sì |
| Monitor e thread in Java | sì | sì |
| Script bash | si leggono, non si correggono | sì |
| Processi, pipe e thread in C | si leggono, non si correggono | sì |
| Simulazioni complete di Sistemi Operativi | no: contengono bash o C | sì |

Bash, `fork` e le pipe di Unix su Windows non esistono. WSL è Linux dentro Windows.

**Attenzione:** su Windows il codice che scrivi negli esercizi gira senza protezione, con gli stessi permessi dei tuoi
programmi. Non incollare codice che non capisci.

## Con WSL

1. In PowerShell come amministratore: `wsl --install -d Ubuntu`, poi riavvia il computer e scegli nome utente e password.
2. Dentro Ubuntu:

   ```bash
   sudo apt update && sudo apt install -y build-essential default-jdk bubblewrap r-base curl
   curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
   sudo apt install -y nodejs
   ```

3. Dalla cartella di Studio Trainer, nel Prompt dei comandi:

   ```bat
   wsl bash scripts/wsl.sh
   ```

   Apri <http://localhost:5180>.

Lo script copia l'app nella cartella personale di Ubuntu. **I progressi di Windows e quelli di WSL sono separati**: scegli
uno dei due modi e usa quello. Prima di avviarne uno, ferma l'altro.

## I progressi

Stanno nella cartella `data`. Per farne una copia, ferma l'app e copia quella cartella. Quelli dell'altro computer non ci
sono: per portarli qui, copia la sua cartella `data` al posto di questa, ad app ferma su tutti e due.

## Aggiornare

Scarica la versione nuova **sopra** quella vecchia (con `git pull`, oppure sovrascrivendo i file) senza cancellare `data`.
Se non parte, cancella la cartella `node_modules` e riprova.
