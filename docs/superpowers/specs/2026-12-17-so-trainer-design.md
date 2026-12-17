# SO Trainer — webapp di allenamento per l'esame di Sistemi Operativi

Data: 2026-12-17 · Stato: bozza da approvare

## 1. Intento

Allenarsi all'esame di Sistemi Operativi (UniPA, Prof. Augello, a.a. 2025/26) facendo esercizi nello **stesso formato della prova** e ricevendo una **correzione immediata e automatica**, invece di limitarsi a rileggere gli appunti.

Formato d'esame (da `Sistemi Operativi/Indice.md` nel vault):
- **Prova in itinere**: teoria e programmazione di processi/thread in C/Java.
- **Prova finale** (simulazione: 90 minuti): teoria, **monitor Java**, **scripting bash**, **scheduling** (con/senza preemption, code multilivello).

**Composizione reale degli esami (indicata dall'utente):** bash scripting (sui contenuti della dispensa: cap. 8 e 12 — metacaratteri, operatori, redirect, pipe, grep, awk), **pthread in C**, **pipe e fork in C**, **monitor in Java**. Le domande di teoria (anche quelle aperte delle simulazioni) nell'app diventano **a scelta multipla**.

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
3. **Scripting bash/grep/awk**: l'utente scrive lo script nell'editor, il server lo **esegue davvero** su fixture e confronta output, file prodotti e codici d'uscita con l'atteso.
4. **Monitor Java**: l'utente completa uno scheletro di classe monitor, il server lo **compila ed esegue** con un harness multi-thread che rileva deadlock (timeout), violazioni degli invarianti (es. capacità superata, priorità non rispettata) e starvation evidente; poi mostra la soluzione modello.
5. **C: processi e thread** — due famiglie di esercizi, compilati con `gcc -Wall -pthread` ed eseguiti:
   - **fork / pipe / exec / wait**: es. padre e figli che comunicano via pipe, pipeline tra processi, ridirezione con `dup2`. Correzione: output a proprietà + controlli strutturali (il sorgente usa davvero `fork`/`pipe`/`wait`; nessun processo zombie o orfano rimasto alla fine; file descriptor inutilizzati chiusi, verificati con l'harness);
   - **pthread**: es. somme parziali, stringa alternata, determinante (da `Esercizi - Thread in C e Java`), con correzione a proprietà e ripetizione per scovare race condition.
   Contenuti di riferimento: `Laboratorio/Programmazione dei Processi in C`, `Teoria/03`, `Teoria/04`.
6. **Simulazione d'esame**: 90 minuti col timer, composta come l'esame (1 script bash, 1 esercizio C, 1 monitor Java, 8 domande di teoria a scelta multipla; vedi §6.4); a fine prova un report dei punti deboli per capitolo.
7. **Progressi** salvati in locale (per capitolo e per tipo di esercizio), visibili in una dashboard.

## 3. Non-obiettivi

- Multi-utente, login, deploy online.
- Risposte aperte di teoria: tutte convertite in scelta multipla.
- Sostituire gli appunti: l'app rimanda alla nota del vault (link `obsidian://`) per ripassare.
- Supporto mobile curato (funziona nel browser desktop).

## 4. Anti-obiettivi (sarebbe un fallimento anche se "funziona")

- Correzioni **sbagliate**: un generatore che dà la risposta giusta per errore, o un harness che boccia monitor corretti (falsi negativi) è peggio di nessuna correzione. Ogni algoritmo ha test contro esempi risolti a mano tratti dagli appunti.
- Convenzioni diverse da quelle del corso (es. RR che rimette in coda in ordine diverso da quello della dispensa, definizione di tempo di risposta diversa). Le convenzioni si fissano sugli appunti; dove ambigue, sono mostrate esplicitamente nell'esercizio.
- Codice dell'utente eseguito senza limiti: ogni esecuzione ha timeout, directory temporanea isolata e limiti di output.
- Contenuti di teoria inventati o non allineati alle note.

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

### 6.3 Runner di codice

- Ogni esecuzione: directory temporanea nuova, copia delle fixture, `bash`/`javac`+`java`/`gcc` lanciati come processo figlio con: timeout (script 5 s, Java 20 s), output troncato a 64 KB, variabili d'ambiente ripulite, nessun accesso alla rete richiesto (best effort: se disponibile `bwrap`/`unshare`, si usa; altrimenti solo limiti di processo — è codice dell'utente stesso).
- **Script**: ogni esercizio ha casi di test `{argomenti, fixture, stdout atteso | file attesi, exit code atteso}`; confronto normalizzato (spazi finali, ordine righe opzionale per esercizio). Include i casi di validazione degli argomenti (numero errato, directory inesistente) come nelle tracce d'esame.
- **Monitor Java**: ogni esercizio fornisce uno scheletro con nome classe e firme dei metodi fissati (es. `CheckIn.richiediAssistito(boolean gruppo, boolean grande, int id)`), così l'harness può chiamarli. L'harness:
  - avvia molti thread con ritardi casuali, ripetendo K volte con seed diversi;
  - registra entrate/uscite con un contatore istrumentato e verifica gli invarianti dell'esercizio (capacità, mutua esclusione, priorità);
  - segnala **deadlock** se nessun progresso entro il timeout (con dump dei thread bloccati), **violazioni** con la sequenza di eventi che le ha causate;
  - dopo l'esito, mostra soluzione modello e punti tipici (while vs if su `wait`, `notifyAll`, starvation).
- Esercizi iniziali: almeno 8 esercizi C (4 fork/pipe, 4 pthread) da `Laboratorio/` ed `Esercizi - Thread in C e Java`, più nuovi esercizi nello stesso stile; i 6 monitor di `Esercizi - Monitor` + check-in della `Simulazione Prova Finale`; i 5 script di `Esercizi - Scripting` + quelli di `Esercizi - grep e awk`; gli esercizi di `Esercizi - Thread in C e Java`.

### 6.4 Simulazione d'esame

- Durata 90 minuti (configurabile); composizione come l'esame: 1 script bash, 1 esercizio C (fork/pipe oppure pthread), 1 monitor Java, più 8 domande di teoria a scelta multipla (sostituiscono i quesiti aperti delle simulazioni).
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

## 8. Posizione

Progetto in `~/Projects/so-trainer/` (repository git separato dal vault, per non mettere `node_modules` e codice nel vault Obsidian). Il vault viene solo letto.
