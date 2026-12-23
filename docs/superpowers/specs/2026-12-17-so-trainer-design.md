# SO Trainer — webapp di allenamento per l'esame di Sistemi Operativi

Data: 2026-12-17 · Stato: approvato, esteso il 2026-12-23 (§6.7)

## 1. Intento

Allenarsi all'esame di Sistemi Operativi (UniPA, Prof. Augello, a.a. 2025/26) facendo esercizi nello **stesso formato della prova** e ricevendo una **correzione immediata e automatica**, invece di limitarsi a rileggere gli appunti.

Formato d'esame (da `Sistemi Operativi/Indice.md` nel vault):
- **Prova in itinere**: teoria e programmazione di processi/thread in C/Java.
- **Prova finale** (simulazione: 90 minuti): teoria, **monitor Java**, **scripting bash**, **scheduling** (con/senza preemption, code multilivello). *(Indicazione dell'Indice, superata dalla struttura reale qui sotto: durate e composizione delle simulazioni seguono gli esami veri.)*

**Composizione reale degli esami (indicata dall'utente):** bash scripting (sui contenuti della dispensa: cap. 8 e 12 — metacaratteri, operatori, redirect, pipe, grep, awk), **pthread in C**, **pipe e fork in C**, **monitor in Java**. Le domande di teoria (anche quelle aperte delle simulazioni) nell'app diventano **a scelta multipla**.

**Struttura reale delle prove (dagli esami 2023–2026 forniti dallo studente, in `Esercizi/Esami/` e nella nota `Esercizi/Esami Passati.md`):**

| Prova | Durata | Composizione |
|---|---|---|
| **Prova in itinere** (pesa 1/3) | 80 min | 1 esercizio C fork/pipe/exec (generare *solo* i processi indicati, es. P con figli F1/F2 che si passano un nome di file via pipe e lo eseguono) + 1 **thread function** pthread (si scrive *solo* `void *f(void *arg)` con prototipo POSIX, gestendo input e output; il `main` non è richiesto) + 1 domanda di teoria |
| **Prova finale** (2026) | 120 min | 1 monitor Java + 1 script bash + 1–2 domande di teoria; a volte (terzo appello 2026) anche 1 esercizio C fork/pipe |
| **Compito completo** (anni passati) | 150 min | 1 monitor Java + 1 script bash + 1 esercizio C (processi o pthread) + 2 domande di teoria |

Ogni monitor d'esame chiede **sempre** anche: "definizione di deadlock e posticipazione indefinita e soluzione che eviti entrambi i fenomeni". Gli script d'esame lavorano spesso sull'ambiente reale (processi in esecuzione, permessi dei file, estensioni in una cartella, CSV). Argomenti di teoria usciti (con più peso nella banca domande): Lamport/bakery vs Peterson, deadlock (definizione, 4 condizioni, banchiere), posticipazione indefinita, interrupt, POSIX, proprietà delle primitive di mutua esclusione e disabilitazione degli interrupt, modelli e stati dei thread, frammentazione esterna, obiettivi dello scheduler e algoritmi preemptive, linking; inoltre hard/soft link e i-node, che **non** sono nel PDF né nelle note.

Sorgente dei contenuti: il vault Obsidian `/home/bec/Documents/AppuntiObsidian/Sistemi Operativi/` (13 note `Teoria/` che seguono la dispensa Girgenti, `Laboratorio/`, `Esercizi/`).

Utente: uno solo (lo studente), sul proprio PC Linux. Java, Node 26, Python 3, bash e awk sono già installati.

## 2. Obiettivi

Priorità: i punti 3, 4 e 5 sono il cuore dell'app perché sono l'esame; 1 e 6–7 li supportano; 2 è allenamento extra, costruito per ultimo.

1. **Quiz di teoria a scelta multipla** per capitolo (1–13) con ripetizione dilazionata degli errori. Le domande aperte delle note (Autoverifica, quesiti teorici delle simulazioni) sono convertite in scelta multipla con distrattori plausibili.
2. **(Extra, ultima fase) Esercizi numerici generati** casualmente, con correzione automatica e soluzione passo passo:
   - scheduling: FIFO, RR (quanto variabile), SPF, HRRN, SRT, code multilivello a retroazione → Gantt, tempi di attesa/turnaround/risposta, medie;
   - sostituzione delle pagine: FIFO, LRU, LFU, NUR, seconda chance, clock, OPT → tabella dei frame e numero di page fault; esercizio dedicato all'anomalia di Belady;
   - algoritmo del banchiere: stato safe/unsafe, sequenza sicura, accettazione di una richiesta;
   - posizionamento in memoria: first/best/worst/next-fit su partizioni variabili;
   - traduzione degli indirizzi: paginazione (bit di pagina/offset, tabella delle pagine), segmentazione, segmentazione+paginazione.
3. **Scripting bash/grep/awk**: l'utente scrive lo script nell'editor, il server lo **esegue davvero** su fixture e confronta output, file prodotti e codici d'uscita con l'atteso. Include gli script degli esami reali, anche quelli su processi e permessi: i processi da trovare/terminare sono processi finti avviati dal caso di test dentro la sandbox, i permessi sono impostati dal caso di test.
4. **Monitor Java**: l'utente completa uno scheletro di classe monitor, il server lo **compila ed esegue** con un harness multi-thread che rileva deadlock (timeout), violazioni degli invarianti (es. capacità superata, priorità non rispettata) e starvation evidente; poi mostra la soluzione modello. Ogni monitor ha in coda **2–3 domande a scelta multipla su deadlock e posticipazione indefinita in quello scenario** (la domanda fissa degli esami). Include i monitor degli esami reali (Piscina, Ospedale, Ponte, Autonoleggio ×2, Scambio ferroviario).
5. **C: processi e thread** — due famiglie di esercizi, compilati con `gcc -Wall -pthread` ed eseguiti:
   - **fork / pipe / exec / wait**: es. padre e figli che comunicano via pipe, pipeline tra processi, ridirezione con `dup2`. Correzione: output a proprietà + controlli strutturali (il sorgente usa davvero `fork`/`pipe`/`wait`; nessun processo zombie o orfano rimasto alla fine; file descriptor inutilizzati chiusi, verificati con l'harness);
   - **pthread**: es. somme parziali, stringa alternata, determinante (da `Esercizi - Thread in C e Java`), con correzione a proprietà e ripetizione per scovare race condition. Modalità **"solo thread function"** come all'itinere: l'utente scrive solo `void *nome(void *arg)` (prototipo POSIX, struttura dell'argomento e valore di ritorno fissati dalla traccia), il `main` che crea e attende i thread e stampa il risultato lo fornisce l'harness.
   Contenuti di riferimento: `Laboratorio/Programmazione dei Processi in C`, `Teoria/03`, `Teoria/04`, gli esercizi C degli esami reali.
6. **Simulazione d'esame** in tre modalità che ricalcano le prove reali (§1, dettagli in §6.4): **Prova in itinere** (80 min), **Prova finale** (120 min), **Compito completo** (150 min), col timer; la teoria resta a scelta multipla; a fine prova un report dei punti deboli per capitolo.
7. **Progressi** salvati in locale (per capitolo e per tipo di esercizio), visibili in una dashboard.

## 3. Non-obiettivi

- Multi-utente, login, deploy online.
- Risposte aperte di teoria: tutte convertite in scelta multipla.
- Riscrivere gli appunti: la modalità Studia mostra il testo delle note del vault così com'è, in sola lettura (modificato il 2026-12-23, §6.7).
- Supporto mobile curato (funziona nel browser desktop).

## 4. Anti-obiettivi (sarebbe un fallimento anche se "funziona")

- Correzioni **sbagliate**: un generatore che dà la risposta giusta per errore, o un harness che boccia monitor corretti (falsi negativi) è peggio di nessuna correzione. Ogni algoritmo ha test contro esempi risolti a mano tratti dagli appunti.
- Convenzioni diverse da quelle del corso (es. RR che rimette in coda in ordine diverso da quello della dispensa, definizione di tempo di risposta diversa). Le convenzioni si fissano sugli appunti; dove ambigue, sono mostrate esplicitamente nell'esercizio.
- Codice dell'utente eseguito senza limiti: ogni esecuzione ha timeout, directory temporanea isolata e limiti di output.
- Contenuti di teoria inventati o non allineati alle note. Unica eccezione dichiarata: l'insieme "Extra (non nel PDF)" (hard/soft link, i-node), sempre etichettato come tale e basato su fonti verificabili (pagine `man`).

## 5. Approcci considerati

| | Approccio | Pro | Contro |
|---|---|---|---|
| A | **Webapp locale: server Node + frontend nel browser** (scelto) | Esegue davvero bash/Java/C; un solo linguaggio (TypeScript) per generatori, server e UI; si avvia con `npm start` | Richiede un processo server in esecuzione |
| B | Webapp interamente statica nel browser (artifact) | Nessun server, condivisibile | Niente esecuzione reale di script e Java: solo autovalutazione → scartato dall'utente |
| C | App desktop (Electron/Qt) | Integrazione col sistema | Più pesante da costruire senza vantaggi reali rispetto ad A |

**Scelta dell'utente:** correzione con esecuzione automatica → approccio A.

## 6. Design

### 6.1 Architettura

```
so-trainer/
  server/        Node 26 + TypeScript (Fastify): API REST, runner sandbox
  web/           Vite + TypeScript + Preact, editor CodeMirror 6
  shared/        generatori e risolutori degli esercizi numerici (TS puro, usati da server e web)
  content/       banca dati: domande teoria (JSON), esercizi script (traccia + fixture + test), esercizi monitor (scheltro + harness Java + soluzione)
  scripts/       import dal vault, generazione banca domande
  data/          progressi (SQLite via better-sqlite3), ignorato da git
```

- Avvio: `npm start` → server su `http://localhost:5173` (solo `127.0.0.1`).
- Generatori numerici in `shared/`: funzioni pure `generate(seed, difficoltà) → istanza` e `solve(istanza) → soluzione con passi`; la UI mostra la soluzione passo passo; la correzione confronta campo per campo (es. ogni cella del Gantt, ogni page fault).

### 6.2 Quiz di teoria

- Banca domande in `content/theory/capNN.json`, per ciascun capitolo 1–13, con riferimento alla sezione (es. `"sezione": "7.5.3"`).
- Tipi: solo scelta multipla (4 opzioni, una o più corrette) e vero/falso, tutte corrette automaticamente, con spiegazione e rimando alla sezione. Nessuna risposta aperta.
- Generazione: uno script una tantum legge le note `Teoria/*.md` (sezioni + "Autoverifica") e produce le domande con un LLM; le domande vengono **riviste** e salvate nel repo. A runtime nessuna chiamata a LLM.
- Ripetizione dilazionata semplice (Leitner a 5 scatole) per domanda.
- **Argomenti d'esame**: le domande sugli argomenti usciti agli esami (§1) portano un'etichetta di argomento; ne servono almeno 8 per argomento (sono la base dei blocchi di teoria delle simulazioni).
- **Insieme "Extra (non nel PDF)"**: hard/soft link e i-node, fuori dalla dispensa e dalle note ma usciti al compito completo; domande segnalate come extra nell'interfaccia, con fonte dichiarata (pagine `man` locali), attribuite al cap. 8 (Linux) per i progressi.
- **Domande di coda dei monitor**: 2–3 domande su deadlock/posticipazione indefinita legate a ciascun monitor (cap. 10), mostrate dopo la correzione del monitor e nelle simulazioni; escluse dal quiz per capitolo.

### 6.3 Runner di codice

- Ogni esecuzione: directory temporanea nuova, copia delle fixture, `bash`/`javac`+`java`/`gcc` lanciati come processo figlio con: timeout (script 5 s, Java 20 s), output troncato a 64 KB, variabili d'ambiente ripulite, nessun accesso alla rete richiesto (best effort: se disponibile `bwrap`/`unshare`, si usa; altrimenti solo limiti di processo — è codice dell'utente stesso).
- **Script**: ogni esercizio ha casi di test `{argomenti, fixture, stdout atteso | file attesi, exit code atteso}`; confronto normalizzato (spazi finali, ordine righe opzionale per esercizio). Include i casi di validazione degli argomenti (numero errato, directory inesistente) come nelle tracce d'esame. Un caso può avere un **setup**: permessi dei file da impostare dopo la copia delle fixture (git non conserva i permessi) e **processi finti** con nome dato, avviati dentro la sandbox prima dello script; nel namespace dei PID di `bwrap` lo script (`ps`, `pgrep`, `kill`) vede solo quelli, mai i processi reali dell'utente; l'atteso può citare i loro PID. Senza `bwrap` i casi con processi non vengono eseguiti (esito "errore" con spiegazione).
- **C "solo thread function"**: il sorgente dell'utente è compilato insieme a un `main` e a un header forniti dall'esercizio; prima della compilazione si controlla che il sorgente non definisca `main` e che la funzione abbia il prototipo `void *nome(void *)`.
- **Monitor Java**: ogni esercizio fornisce uno scheletro con nome classe e firme dei metodi fissati (es. `CheckIn.richiediAssistito(boolean gruppo, boolean grande, int id)`), così l'harness può chiamarli. L'harness:
  - avvia molti thread con ritardi casuali, ripetendo K volte con seed diversi;
  - registra entrate/uscite con un contatore istrumentato e verifica gli invarianti dell'esercizio (capacità, mutua esclusione, priorità);
  - segnala **deadlock** se nessun progresso entro il timeout (con dump dei thread bloccati), **violazioni** con la sequenza di eventi che le ha causate;
  - dopo l'esito, mostra soluzione modello e punti tipici (while vs if su `wait`, `notifyAll`, starvation).
- Esercizi iniziali: almeno 8 esercizi C (4 fork/pipe, 4 pthread) da `Laboratorio/` ed `Esercizi - Thread in C e Java`, più nuovi esercizi nello stesso stile; i 6 monitor di `Esercizi - Monitor` + check-in della `Simulazione Prova Finale`; i 5 script di `Esercizi - Scripting` + quelli di `Esercizi - grep e awk`; gli esercizi di `Esercizi - Thread in C e Java`. In più tutti gli esercizi degli esami reali (6 script, 7 esercizi C, 6 monitor), marcati con la prova di provenienza (es. "Prova finale 11/06/2026").

### 6.4 Simulazione d'esame

Tre modalità, con durata di default pari a quella reale (modificabile 10–240 min):

| Modalità | Durata | Codice | Teoria (scelta multipla) |
|---|---|---|---|
| **Prova in itinere** | 80 min | 1 C fork/pipe/exec + 1 pthread in modalità "solo thread function" | 1 blocco |
| **Prova finale** | 120 min | 1 monitor Java (+ 2–3 domande di coda su deadlock/posticipazione indefinita) + 1 script bash; opzione "includi esercizio C fork/pipe" (come al terzo appello 2026) | 2 blocchi |
| **Compito completo** | 150 min | 1 monitor Java (+ domande di coda) + 1 script bash + 1 esercizio C (fork/pipe o pthread) | 2 blocchi |

- Un **blocco di teoria** sostituisce una domanda aperta d'esame: 4 domande a scelta multipla sullo stesso argomento d'esame (§6.2), argomenti diversi tra blocchi. All'itinere solo argomenti dei capitoli 1–5 (prima parte del corso).
- Lo scheduling numerico non è nelle prove reali: nelle simulazioni è solo un'opzione (finale e completo).
- Durante la prova la correzione è nascosta; alla consegna (o allo scadere) corregge tutto e produce il report per capitolo/tipo.

### 6.5 Progressi e dashboard

- SQLite locale: tentativi (tipo, id esercizio, capitolo, esito, durata, data).
- Dashboard: percentuale per capitolo, esercizi più sbagliati, suggerimento "cosa ripassare oggi" con link alla nota del vault.

### 6.6 Interfaccia (schema)

```
+------------------------------------------------------------+
| SO Trainer   [Teoria] [Numerici] [Script] [Monitor] [Simul] |
+------------------+-----------------------------------------+
| Capitoli 1..13   |  Esercizio: Round-Robin, q=2            |
|  ✓ 03 Processi   |  P1 arr 0 burst 5 ...                   |
|  ! 07 Mem.virt.  |  [Gantt da compilare]  [Correggi]       |
|  ...             |  Soluzione passo passo ▸                |
+------------------+-----------------------------------------+
```

### 6.7 Funzioni di studio (aggiunte il 2026-12-23, su delega dell'utente)

Correggere non basta: l'app deve anche guidare la preparazione.

- **Studia (il centro dell'app)**: l'utente vuole studiare in modo interattivo, non leggere prima il materiale ed esercitarsi dopo. Ogni sezione delle note diventa una tappa breve: una domanda prima di leggere, il testo con i termini chiave coperti da ricordare, la verifica immediata, l'esercizio pratico che usa quel concetto. Dagli errori, anche negli esercizi di codice, si torna alla sezione che serve senza uscire dall'app.

- **Suggerimenti graduali** (3 per esercizio: idea, struttura, costrutto chiave) e **promemoria di sintassi** per tipo, consultabili mentre ci si esercita e assenti nelle simulazioni.
- **Padronanza**: un esercizio superato subito dopo aver visto la soluzione non conta come imparato e torna da rifare.
- **Piano di oggi** a partire da data dell'esame, modalità e minuti al giorno: teoria dovuta, esercizi da rifare, nuovi (prima quelli d'esame), simulazioni nelle ultime due settimane.
- **Esami veri** rifacibili per intero e **ripasso degli errori** dopo ogni simulazione.
- Le opzioni delle domande sono mescolate, per non memorizzare la posizione.

Queste funzioni precedono gli esercizi numerici, che nelle prove reali non compaiono.

## 7. Decisioni lasciate al builder

- Struttura interna dei componenti UI, stile grafico (sobrio, tema chiaro/scuro).
- Formato esatto dei file JSON di contenuto.
- Numero di ripetizioni dell'harness e seed, purché un monitor corretto passi in modo affidabile (< 1% falsi negativi su 100 esecuzioni).
- Scelta tra `bwrap` e semplici limiti di processo, in base a cosa c'è sul sistema.

## 7bis. Scelte fatte dall'orchestratore (da verificare in lettura)

- **Tracce riscritte per la correzione automatica.** Le tracce di script, monitor e thread delle note sono vaghe (firme, formato d'output). Il builder le riscrive in `content/` con formato d'output esatto, fixture finte (niente `/etc/passwd` o `ls -l` reali: file finti equivalenti), firme dei metodi e invarianti espliciti. La traccia originale resta citata.
- **Validazione degli argomenti negli script:** si valuta dal codice d'uscita (≠ 0) e dalla presenza di un messaggio (stdout o stderr, testo libero); non si confronta il testo del messaggio.
- **Soluzioni modello verificate:** ogni soluzione modello deve passare il proprio harness. Dove la soluzione nelle note è sbagliata o incompleta (es. Barbiere senza barbieri né FIFO; condizione ridondante nell'Aeroporto) si corregge in `content/` e si elenca la discrepanza in un file `content/ERRATA.md`, da riportare poi nel vault.
- **Thread C/Java non deterministici:** correzione a proprietà (es. alternanza cifra/lettera e lunghezza N, somma corretta, nessun dato perso), non confronto esatto dell'output; il formato di stampa finale è imposto dalla traccia riscritta.
- **Banchiere:** modello a risorsa singola come nella dispensa (t, loan, claim, a = t − Σloan); variante a più tipi di risorsa (Available/Max/Allocation/Need) come livello avanzato. Se più sequenze sicure esistono, se ne accetta qualunque, verificandola.
- **Domande di teoria:** generate una tantum da subagent Claude durante lo sviluppo (nessuna API key necessaria), ciascuna con la sezione della dispensa da cui deriva; nell'app ogni domanda ha un pulsante "segnala" per le domande sbagliate, così la revisione avviene anche usando l'app.
- **Convenzioni dei numerici** (dove il corso non le fissa): RR — il nuovo arrivato entra in coda prima del processo appena interrotto; pareggi risolti per ordine di arrivo, poi per id; tempo di risposta = primo istante in esecuzione − arrivo; context switch a costo zero salvo indicazione. La convenzione usata è sempre mostrata nella traccia dell'esercizio.
- **Tracce d'esame ambigue** (fissate nella traccia riscritta, l'originale resta citata): media della colonna → `report.txt` come sul foglio stampato (la trascrizione e la soluzione dello studente dicono `report.csv`), con riga d'intestazione nel CSV; "conta la parola" = occorrenze come parola intera, maiuscole distinte, più occorrenze per riga contate tutte; estensioni cercate ricorsivamente (`find`), formato `ext : N`; "nome del processo" = nome del comando (`comm`); `termina` confronta il nome esatto; permessi `rw-` / `--x` / `r--` intesi come permessi esatti (`614`); il vigile del Ponte è una regola del monitor (non un thread) e "P veicoli" = P ingressi consecutivi nello stesso senso; nel Ponte i veicoli speciali hanno precedenza nella coda del proprio senso; Ospedale: programmati serviti per numero riservato crescente fra quelli presenti (non si aspetta un numero mancante); Autonoleggio: gruppi fino a 4 → cat. B, 5–6 → cat. A, il premium prova prima A (classe superiore) poi la categoria adatta, altrimenti lista speciale con precedenza; Scambio ferroviario: un treno alla volta sul tratto condiviso; nei processi C il padre attende tutti i figli (la correzione segnala gli zombie anche se la traccia nomina un solo figlio).
- **Priorità e anti-starvation nei monitor d'esame**: la domanda chiede di evitare la posticipazione indefinita, quindi una soluzione può derogare alle priorità dopo un certo numero di servizi consecutivi (aging). Le priorità si verificano solo in scenari deterministici che partono con le risorse occupate da thread della classe meno prioritaria, così qualunque contatore anti-starvation ragionevole è azzerato e la priorità stretta è l'unico comportamento corretto.

## 8. Posizione

Progetto in `~/Projects/so-trainer/` (repository git separato dal vault, per non mettere `node_modules` e codice nel vault Obsidian). Il vault viene solo letto.
