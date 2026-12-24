# Statistica e Fisica II — Piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. TDD per il codice.

**Goal:** aggiungere Statistica e Fisica II all'app, ciascuna con percorso, esercizi, prove e progressi propri.

**Architecture:** un contesto per materia (profilo, archivio, banca, lezioni, moduli) montato sotto un prefisso; Sistemi Operativi resta agli indirizzi attuali. Due motori nuovi: `r` (codice R eseguito e corretto sui valori) e `calc` (esercizi a risposta numerica con istanze variabili).

**Tech Stack:** quello esistente, più R 4.6 (`/usr/bin/Rscript`) con MASS, dplyr, labstatR, moments. Nessuna nuova dipendenza npm.

**Spec:** `docs/superpowers/specs/2026-12-24-multi-materia-design.md`

## Global Constraints
- Si lavora solo in `/home/bec/Projects/studio-trainer` e nei suoi worktree `/home/bec/Projects/studio-trainer-wt/*`. **Vietato scrivere** in `/home/bec/Projects/so-trainer` (app in uso, porta 5173) e nel vault `/home/bec/Documents/AppuntiObsidian`. Mai usare o fermare la porta 5173; per prove a mano: `SO_PORT` 5590–5599 e `SO_DATA_DIR` temporanea.
- Porta predefinita 5180. Nome dell'app: "Studio Trainer".
- Restano validi i vincoli dell'app: server solo su 127.0.0.1, sintassi TS cancellabile, import con `.ts`, nessuna chiamata a LLM, nessuna rete nella sandbox, UI in italiano sobria chiaro/scuro.
- I test di Sistemi Operativi passano con le stesse attese: si possono cambiare solo import, indirizzi o preparazione.
- Id delle materie: `so`, `statistica`, `fisica`. Prefissi web `/statistica`, `/fisica`; API `/api/statistica`, `/api/fisica`; SO resta senza prefisso, la sua pagina iniziale passa a `/so`. Contenuti in `content/statistica`, `content/fisica`; progressi in `<dataDir>/<id>/progress.sqlite`, tranne SO che resta `<dataDir>/progress.sqlite`.
- Statistica: solo i 7 appelli del 2026, E1–E4. Niente E5 né massima verosimiglianza in esercizi, lezioni, quiz, prove o piano.
- Le tracce si prendono dal "Testo (integrale)" dei file `Statistica/Esami Svolti/Esame * 2026 - Svolto.md`, non dalla mappa del dossier (che per il 22 gennaio dimentica l'ANOVA su `warpbreaks`).
- Nessun numero atteso si copia dalle note: si ricalcola (R o codice) e poi si confronta con le note. Le differenze vere vanno in `content/<materia>/ERRATA.md` con nota, punto, valore scritto e valore ricalcolato.
- Una risposta giusta non va mai bocciata: ogni scelta lasciata aperta dalla traccia è o accettata in tutte le forme valide, o fissata dal testo della traccia.
- Il computer ha 7 GB di RAM quasi pieni: mai più di due gruppi di test insieme; `npx vitest run <file>` mentre si lavora, la suite intera una volta prima di consegnare.

## Review Focus
1. Lo stesso calcolo scritto in R in un altro modo (`aov` o `lm`+`anova`, `var` o formula) → accettato.
2. Codice R che si ferma a metà → si vedono errore e riga, e gli oggetti già creati vengono corretti.
3. Numeri scritti all'italiana, con notazione scientifica o prefissi (`6,64·10^6`, `6.64e6`, `6,64 MN/C`) → accettati.
4. Materia senza data d'esame → il piano funziona e chiede la data.
5. Stesso capitolo o stesso id in due materie → progressi e bozze non si mescolano.

---

### Task 1: Base per più materie (opus) — ramo `t1-base`
**Files:** crea `shared/src/subjects.ts`, `shared/src/subjects/{so,statistica,fisica}.ts`, `server/src/subjects/context.ts`, `web/src/subject.ts`, `web/src/pages/SubjectsHome.tsx`; modifica `server/src/{app,main,config}.ts`, `server/src/study/lessons.ts`, `server/src/theory/bank.ts`, `scripts/theory-sections.ts`, `web/src/{App.tsx,api.ts}` e le pagine riusate.
**Interfaces — Produces:**
```ts
type SubjectId = 'so' | 'statistica' | 'fisica';
interface SubjectChapter { n: number; title: string; note: string; exclude?: string[] }   // exclude: titoli di sezione della nota da non studiare
interface SubjectProfile { id: SubjectId; label: string; prefix: '' | '/statistica' | '/fisica'; home: string; chapters: readonly SubjectChapter[]; topics: readonly { id: string; label: string; chapter: number }[]; numbering: 'decimale' | 'capitolo' }
const SUBJECTS: Record<SubjectId, SubjectProfile>;
interface SubjectContext { profile: SubjectProfile; store: ProgressStore; bank: TheoryBank; modules: CodeExerciseModule[]; lessons?: Lessons }
function useSubject(): SubjectProfile;             // web
function subjectApi(id: SubjectId): typeof api;    // web, stesse funzioni con prefisso
```
- [ ] Prima di modificare: suite di partenza, a gruppi, risultati nel report.
- [ ] `numbering: 'capitolo'`: "## 5. Titolo" del capitolo 3 diventa la sezione `3.5`; i titoli "### …" senza numero restano nella sezione. Un "### 8.3 …" dentro il capitolo resta testo della sezione `n.8`. Test su tutte le note delle due materie: più di una tappa per nota, nessun testo perso, sezioni escluse assenti; `parseStudyRef('3.5')` funziona.
- [ ] Capitoli di Statistica: 1 Statistica Descrittiva con R, 2 Probabilità e Teorema di Bayes, 3 Intervalli di Confidenza e Test di Ipotesi (esclusa la sezione 7 "Massima Verosimiglianza"), 4 Regressione Lineare con R, 5 ANOVA con R. La nota "Stimatori e Massima Verosimiglianza" non è un capitolo. Fisica II: gli 8 capitoli delle note, stessi titoli.
- [ ] Rotte di teoria, studio, esercizi, progressi montate una volta per materia sotto il prefisso. Banca vuota o cartella dei contenuti mancante: la materia si apre lo stesso e dice che cosa manca.
- [ ] Web: tutti i collegamenti interni, compresi quelli composti dal server, e tutte le chiavi di `localStorage`/`sessionStorage` tengono conto della materia; quelle di SO non cambiano. Un test scorre le pagine riusate con materia `statistica` e fallisce se trova un link interno senza prefisso.
- [ ] `/`: le tre materie, con data d'esame se c'è, avanzamento e "Continua". Per SO: "I progressi dell'app Sistemi Operativi non sono qui". Porta e nome nuovi.

### Task 2: Motore R con un esercizio di prova (opus) — ramo `t2-r`
**Files:** crea `server/src/r/{module,grader,run}.ts`, `server/src/r/harness.R`, `content/statistica/r/<id>/`, `scripts/verify-r.ts`, test in `server/test/r/`; modifica `server/src/runner/*` (profilo `r`), `shared/src/api.ts`.
**Interfaces — Produces:** `createRModule(contentDir, executor): Promise<CodeExerciseModule>` con `kind: 'r'` (cartella `<contentDir>/r`), più `run(id, source): Promise<RRunView>`; `CodeKind` comprende `'r'`; `GradeReport.plots?: string[]` (immagini `data:`), `RRunView { stdout: string; error?: { message: string; line?: number }; plots: string[]; durationMs: number; infrastructure?: boolean }`; `Tool` comprende `'r'`; `SolutionView.commento?: string`.
Formato: `exercise.json` = campi di base + `exam`, `slot: 'E1'|'E2'|'E3'|'E4'`, `checks: { name, object, accept?: string[], tol?: number, form: 'numero'|'vettore'|'tabella'|'testo'|'modello', ordered?: boolean, names?: boolean }[]`, `plots?: number`; `trace.md`, `starter.R`, `solution.R`, `commento.md`, `corrette/*.R`, `sbagliate/*.R`. I valori attesi si ottengono eseguendo `solution.R`; `accept` sono altre espressioni valide valutate nello stesso ambiente.
- [ ] Sandbox: `/usr/bin/Rscript --vanilla`; le librerie dell'utente (`/home/bec/R/…`, ricavate da `.libPaths()` all'avvio) leggibili tramite `R_LIBS_USER`; UTF-8; niente rete; grafici in PNG senza schermo. Tempo massimo 20 s.
- [ ] "Esegui" e "Correggi" separati: Esegui non registra tentativi. L'uscita è come in console (i valori di primo livello si stampano). Errore a metà: messaggio, riga, e oggetti già creati corretti. `rm(list=ls())`, `quit()`, ciclo infinito, uscita enorme, `Sys.setlocale`, grafici mai chiusi: esito chiaro, mai blocco del server.
- [ ] Il confronto avviene in un processo R separato che riceve gli oggetti dello studente come dati (`saveRDS`), così il codice dello studente non può alterare il correttore.
- [ ] Esercizio di prova: 6 luglio 2026, E1 (`quakes`), completo, almeno 3 `corrette` scritte in modi diversi e 3 `sbagliate` con errori tipici. `verify-r.ts`: ogni soluzione passa, ogni corretta passa, ogni sbagliata fallisce per il controllo giusto, ogni starter fallisce.

### Task 3: Motore di calcolo e primi esercizi di Fisica (opus) — ramo `t3-calc`
**Files:** crea `shared/src/calc/{types,units,parse,check}.ts`, `server/src/calc/{module,routes}.ts`, `server/src/calc/fisica/*.ts`, `web/src/pages/calc/{CalcIndex,CalcPage}.tsx`, test accanto.
**Interfaces — Produces:**
```ts
interface CalcPart { id: string; label: string; value: number; unit: string; tol?: number; wrong?: { value: number; message: string }[] }   // tol predefinita 0.02
interface CalcInstance { text: string; parts: CalcPart[]; steps: string[] }
interface CalcExercise { id: string; title: string; chapter: number; study: string[]; source: { note: string; section: string }; law?: { question: string; options: string[]; correct: number; why: string[] }; instance(seed: number): CalcInstance }  // seed 0 = dati originali della nota
function parseQuantity(text: string): { value: number; unit: string } | { error: string };
function createCalcModule(exercises: CalcExercise[]): CalcModule;   // list(), view(id, seed) senza risposte, check(id, seed, answers, law)
function registerCalcRoutes(app, { module, store, prefix }): void;  // GET {prefix}/calc, GET {prefix}/calc/:id?seed=, POST {prefix}/calc/:id/check
```
- [ ] Unità: SI con prefissi, equivalenze (N/C = V/m, T = Wb/m², H, F, Ω, eV…), virgola o punto, `·10^n`, `×10^n`, `e`, unità mancante → "manca l'unità", dimensione sbagliata → messaggio apposito. Cifre arrotondate a 3 significative sempre accettate.
- [ ] Pagina: prima la legge (se c'è), poi i risultati campo per campo con il messaggio dell'errore riconosciuto, poi i passaggi; "Nuovi dati"; tentativi registrati come `numeric` con id `calc:<id>`.
- [ ] I 7 esercizi di "Esercizi - Elettrostatica" e gli 8 di "Esercizi - Gauss, Condensatori e Dielettrici". Test: seme 0 riproduce il risultato della nota entro il 2% (altrimenti si ricalcola a mano e, se sbaglia la nota, `ERRATA.md`); 200 semi per esercizio danno valori finiti e plausibili, e nessun errore tipico entro due volte la tolleranza del valore giusto.

### Task 4: Montaggio dei due motori (sonnet)
Unisce Task 1–3: modulo R e pagina R (editor, Esegui, Correggi, grafici, commento modello) nella materia Statistica; calcolo in Statistica e Fisica; menu per materia. Prova nel browser.

### Task 5: Appelli 2026 di Statistica, esercizi R (opus, due agenti con cartelle separate)
5a: 22 gennaio, 5 febbraio, 19 febbraio, 10 aprile. 5b: 8 giugno, 25 giugno, 6 luglio (E2–E4). 28 esercizi in tutto, id `<aaaa-mm-gg>-e<n>`. Per ognuno almeno 2 `corrette` e 2 `sbagliate`, 3–5 domande di interpretazione (campo `exercise` nella banca) e il commento modello.

### Task 6: Calcolo di Statistica (sonnet, revisione opus)
Varianti generate da `scripts/genera-calcolo-statistica.R` in JSON: Bayes a 2 e 3 vie, v.a. discreta, Binomiale, Poisson, IC e test su media (σ nota/ignota), varianza, proporzione, ampiezza campionaria. Almeno 40 varianti ciascuno.

### Task 7: Altri esercizi di Fisica (opus, due agenti)
7a: corrente e circuiti, magnetismo forze (16). 7b: magnetismo sorgenti, induzione, induttanza e onde (24). Stesse regole del Task 3.

### Task 8: Quiz e collegamenti alle lezioni (sonnet, revisione opus)
8a Statistica, 8b Fisica: per ogni sezione studiata almeno 2 domande, 4 opzioni, spiegazione; collegamenti `study` da ogni esercizio alle sezioni.

### Task 9: Prove di Statistica (opus)
I 7 appelli e le prove miste; 180 minuti modificabili; correzione alla consegna; ripasso degli errori.

### Task 10: Orale di Fisica II (opus)
Un esercizio di calcolo e 3 domande da un elenco con punti chiave; risposta scritta o a voce, poi punti chiave da spuntare; l'esito alimenta il ripasso.

### Task 11: Piano fra materie (opus)
Che cosa fare oggi per Statistica e Fisica II; minuti divisi secondo la data d'esame; senza data, parti uguali e invito a inserirla.

### Task 12: Verifica e revisione finale (opus)
