# Studio Trainer

App di studio che gira sul tuo computer, per tre esami: Sistemi Operativi, Statistica (con R) e Fisica II. Le lezioni si
costruiscono dalle note del vault Obsidian, che l'app legge soltanto; dove il vault non c'è usa la copia in `content/note`.

**Su Windows:** vedi [LEGGIMI-WINDOWS.md](LEGGIMI-WINDOWS.md).

## Installare e avviare

Serve Node 22.18 o più recente (provata con Node 26).

```bash
npm install
npm start
```

`npm start` compila le pagine e avvia il server: apri <http://localhost:5180>. Si ferma con Ctrl+C.

Il resto è facoltativo: se manca, l'app parte lo stesso e nel terminale dice che cosa non si può correggere.

| Programma | Serve per |
|---|---|
| R (`/usr/bin/Rscript`) | eseguire e correggere gli esercizi di Statistica |
| `gcc` | gli esercizi C di Sistemi Operativi |
| un JDK (`java`, `javac`) | monitor e thread in Java |
| `bubblewrap` (`bwrap`) | far girare il tuo codice senza che possa toccare i tuoi file |

Gli esercizi di Statistica usano quattro pacchetti di R. Da una sessione di R:

```r
install.packages(c("MASS", "dplyr", "labstatR", "moments"))
```

## Impostazioni

Sono variabili d'ambiente, per esempio `SO_PORT=5280 npm start`.

| Variabile | Che cos'è | Se manca |
|---|---|---|
| `SO_PORT` | porta del server | 5180 |
| `SO_DATA_DIR` | cartella dei progressi | `data/`, qui dentro |
| `SO_VAULT_DIR` | radice del vault Obsidian | `~/Documents/AppuntiObsidian`; se non c'è, `content/note` |
| `SO_CONTENT_DIR` | cartella di esercizi e domande | `content/`, qui dentro |

## I tuoi dati

I progressi stanno in tre archivi SQLite, che git non segue:

- `data/progress.sqlite`: Sistemi Operativi (non è l'archivio dell'altra app, che resta dov'è);
- `data/statistica/progress.sqlite`: Statistica, più i minuti e l'elenco di «Oggi»;
- `data/fisica/progress.sqlite`: Fisica II.

Le bozze (codice, commenti, risposte a metà) stanno invece nella memoria del browser.

Per farne una copia, ferma l'app e copia la cartella intera:

```bash
cp -a data ~/studio-trainer-copia-$(date +%F)
```

Per tornare alla copia, ferma l'app, sposta `data` altrove e rimetti la copia al suo posto con il nome `data`.

Se un archivio è guasto l'app non lo tocca: dice quale file è e che cosa fare. Se è di Statistica o di Fisica, le altre
materie funzionano.

## Le note incluse

`content/note` è una copia: dopo aver cambiato le note del vault, aggiornala e mettila su GitHub, così la vedono anche gli
altri computer.

```bash
npm run note
```

## Test

```bash
npm run typecheck
npx vitest run --project shared
npx vitest run --project web --maxWorkers=2
npx vitest run --project server server/test/today server/test/subjects
```

`npm test` li lancia tutti, ma è lungo: i test di Java da soli hanno preso 47 minuti. Conviene un gruppo alla volta, cioè
una cartella di `server/test`. Quelli lenti lanciano processi veri: `monitor`, `content` e `runner` (Java), `program` (C e Java),
`r` (R, qualche minuto).

Con poca memoria (8 GB): un gruppo per volta, `--maxWorkers=2`, e niente Java insieme al resto. Un test che fallisce solo
sotto carico va rilanciato da solo prima di crederci.

Per provare l'app intera su un computer (note, R, Java; su Linux anche bash e C), in circa un minuto:

```bash
npm run build -w web && node scripts/prova-avvio.ts
```

I contenuti hanno controlli propri:

```bash
npm run verify:r          # soluzioni giuste e sbagliate degli esercizi R
npm run verify:calcolo    # valori del calcolo di Statistica, rifatti con R
npm run verify:monitors   # monitor Java, lento
```

## Correggere una nota: `errata.json`

Se una nota sbaglia, la lezione può dirlo senza cambiare il vault. Aggiungi una voce a `voci` in
`content/statistica/errata.json` o `content/fisica/errata.json`:

```json
{
  "voce": "Titolo che la identifica, diverso dalle altre",
  "tipo": "errore",
  "capitolo": 3,
  "sezioni": ["3.6"],
  "nota": "La nota scrive «parole copiate dalla nota».",
  "giusto": "Che cosa è giusto, con le formule fra $...$."
}
```

- `tipo` è `errore`, oppure `precisazione` se la nota è giusta solo a una condizione che non dice.
- Fra «» vanno solo parole prese dalla nota: quando correggi la nota e quelle parole spariscono, l'avviso sparisce da solo.
- Se la voce non riguarda una lezione (un esame svolto, per esempio), togli sia `capitolo` sia `sezioni`.
- `ERRATA.md`, nella stessa cartella, è l'elenco per esteso da leggere quando si correggono le note.

Poi controlla con `npx vitest run --project server server/test/study/errata.test.ts` e riavvia l'app.

## Aggiungere una materia

I contenuti vanno in `content/<materia>/` (`theory/`, e se servono `r/`, `orale/`, `errata.json`). Nel codice:

1. `shared/src/subjects.ts`: l'id in `SubjectId`, il prefisso in `SubjectProfile` e il profilo (capitoli, note, argomenti) in
   un file nuovo di `shared/src/subjects/`, da elencare in `SUBJECTS`.
2. `server/src/main.ts`: aprirla con `openSubjectIfSound`, con i suoi esercizi di calcolo o in R se ne ha.
3. `web/src/App.tsx`: il menu (`MENU`) e le pagine (`PAGES`).
4. `web/src/api.ts`: le sue chiamate, in `APIS`.
5. `server/src/routes/today.ts`: la data d'esame, in `Change`. «Oggi» è pensato per due materie: con tre vanno rivisti anche la
   divisione dei minuti e i prestiti in `server/src/today/` (`split.ts`, `day.ts`).
6. `web/src/pages/calc/CalcPage.tsx` e `CalcIndex.tsx`: se ha esercizi di calcolo, le parole diverse da quelle di Fisica.

`npm run typecheck` trova i punti 1, 3, 4 e 5 rimasti indietro (si ferma al primo pacchetto con errori: rilancialo dopo ogni
correzione), non il 2 e il 6.
