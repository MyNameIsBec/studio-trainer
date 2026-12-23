# SO Trainer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Webapp locale per allenarsi all'esame di Sistemi Operativi (UniPA 2025/26): esercizi nel formato d'esame (script bash, C fork/pipe e pthread, monitor Java, teoria a scelta multipla, simulazioni "Prova in itinere" 80 min / "Prova finale" 120 min / "Compito completo" 150 min come gli esami reali, numerici) con correzione automatica ottenuta eseguendo davvero il codice dell'utente.

**Architecture:** Monorepo npm workspaces: `shared/` (tipi API, capitoli, RNG, generatori/risolutori numerici in TS puro), `server/` (Fastify su `127.0.0.1:5173`, runner sandbox, correttori per tipo di esercizio, SQLite), `web/` (Vite + Preact + CodeMirror 6, servita come statico dal server). I contenuti (tracce riscritte, fixture, harness, soluzioni modello, domande) vivono in `content/` come file versionati e validati da test; nessuna chiamata LLM a runtime.

**Tech Stack:** Node 26 (type stripping nativo, niente build del server), TypeScript 5, Fastify 5 + @fastify/static, better-sqlite3, zod 4, Vite + Preact 10 + preact-iso, CodeMirror 6, marked, Vitest 4 (+ jsdom, @testing-library/preact), bash/gcc/javac/java di sistema, bwrap + systemd-run + prlimit per la sandbox.

**Spec:** docs/superpowers/specs/2026-12-17-so-trainer-design.md

## Global Constraints

- Node 26 (verificato: v26.13.0); il server gira con `node server/src/main.ts` (type stripping): solo sintassi TS cancellabile (`erasableSyntaxOnly`), import relativi con estensione `.ts`.
- Il server ascolta **solo** su `127.0.0.1`, porta `5173`; l'host non è configurabile. `npm start` → `http://localhost:5173`.
- Monorepo npm workspaces: `shared`, `server`, `web`; `content/`, `scripts/`, `data/` alla radice; `data/` in `.gitignore`.
- Timeout di esecuzione: script bash **5 s**; Java (harness monitor e programmi Java) **20 s**; esecuzione programmi C **5 s** per caso; compilazione `gcc`/`javac` **20 s**.
- stdout e stderr di ogni esecuzione troncati a **64 KB** (65536 byte) ciascuno, al confine di un carattere UTF-8, con flag `truncated`.
- Ogni esecuzione: directory temporanea nuova, fixture copiate, ambiente ripulito (`PATH=/usr/local/bin:/usr/bin:/bin` + bin di java, `HOME=<workdir>`, `LANG=C.UTF-8`, `LC_ALL=C.UTF-8`), nessuna rete (bwrap `--unshare-net` quando disponibile), process group/pid namespace ucciso a fine esecuzione.
- C compilato con `gcc -Wall -pthread`; warning mostrati, non bocciano.
- Nessuna chiamata a LLM a runtime; le domande di teoria sono file JSON nel repo.
- Domande di teoria: solo scelta multipla (4 opzioni, una o più corrette) e vero/falso; ogni domanda ha `sezione` e `spiegazione`.
- Leitner a 5 scatole per domanda.
- Simulazione: tre modalità con durata e composizione **ufficiali** (dagli esami reali; durata modificabile 10–240 min); correzione nascosta fino alla consegna. Teoria sempre a scelta multipla: un **blocco** = 4 domande sullo stesso argomento d'esame (`EXAM_TOPICS`), argomenti distinti tra blocchi.
  | `ExamMode` | Etichetta | Durata | Composizione |
  |---|---|---|---|
  | `itinere` | Prova in itinere | 80 min | 1 `program` C `fork-pipe` + 1 `program` `pthread` con `variant: 'thread-function'` + 1 blocco di teoria (solo argomenti dei capitoli 1–5) |
  | `finale` | Prova finale | 120 min | 1 monitor + le sue 2–3 domande di coda (deadlock/posticipazione indefinita) + 1 script + 2 blocchi; opzione `withC` → + 1 `program` C `fork-pipe` |
  | `completo` | Compito completo | 150 min | 1 monitor + domande di coda + 1 script + 1 `program` C (`fork-pipe` o `pthread`) + 2 blocchi |
  Lo scheduling numerico è solo un'opzione (`withScheduling`, modalità `finale`/`completo`), mai di default.
- Ogni monitor ha 2–3 domande di coda (`monitor: <id>`, cap. 10) su deadlock e posticipazione indefinita nello scenario del monitor.
- Script con processi finti (`setup.processes`) si eseguono **solo** con `bwrap` (namespace dei PID + `/proc` nuovo); senza, quei casi non partono e l'esito è `error`.
- Convenzioni numerici: RR — il nuovo arrivato entra in coda prima del processo appena interrotto; pareggi per ordine di arrivo, poi per id; tempo di risposta = primo istante in esecuzione − arrivo; context switch a costo zero. La convenzione usata è mostrata nella traccia.
- Banchiere: modello a risorsa singola (t, loan, claim, a = t − Σloan) come base, multi-risorsa come livello avanzato; qualunque sequenza sicura valida è accettata.
- Validazione argomenti negli script: si verifica solo codice d'uscita ≠ 0 e presenza di un messaggio (stdout o stderr), mai il testo.
- Ogni soluzione modello passa il proprio harness; ogni starter/scheletro fallisce almeno un controllo; correzioni alle note in `content/ERRATA.md`.
- Il vault `/home/bec/Documents/AppuntiObsidian/Sistemi Operativi/` è sola lettura; i link alle note usano `obsidian://open?vault=AppuntiObsidian&file=...`.
- UI in italiano, sobria, tema chiaro/scuro via `prefers-color-scheme`; solo desktop.
- Harness monitor: < 1% di falsi negativi su 100 esecuzioni della soluzione modello (obiettivo operativo: 0/100).

## Review Focus

1. **Script con loop infinito o figli in background** (`while :; do :; done`, `sleep 3001 &`, `setsid sleep 3001 &`): verdetto "Tempo scaduto (5 s)" entro 6,5 s, nessun processo superstite, server che risponde ancora; uno script che termina lasciando un figlio in background chiude subito con esito normale. Test in Task 3 e Task 4.
2. **Codice che stampa troppo** (monitor con `println` in ogni metodo sotto stress, script `yes`, C che stampa in loop): output troncato a 64 KB con avviso, il verdetto del harness resta corretto (il risultato del harness viaggia su file, non su stdout) e la UI non si blocca. Test in Task 3 (troncamento) e Task 11 (monitor rumoroso).
3. **Fork bomb o esplosione di processi in C** (`while(1) fork();`): fermata dal limite `TasksMax=64` e dal pid namespace, verdetto di errore/timeout entro 6,5 s, nessun processo superstite, macchina reattiva. Test in Task 4 (saltato se `systemd-run --user` non c'è) e Task 8 (verdetto lato correttore).
4. **Script incollati con CRLF, BOM o caratteri non ASCII**: CRLF e BOM rimossi prima dell'esecuzione con un avviso visibile; output con "è"/"à" confrontato correttamente; troncamento che non spezza caratteri multibyte. Test in Task 3 (UTF-8) e Task 5 (CRLF/BOM).
5. **Falsi negativi del harness su un monitor corretto** (macchina lenta, scheduling sfavorevole, soluzione corretta ma diversa dalla modello): gli invarianti si verificano solo su eventi emessi sotto il lock del monitor e le priorità solo in scenari deterministici con attesa sullo stato dei thread (`Thread.getState()`), mai con `sleep` come sincronizzazione; soluzione modello e una variante alternativa corretta passano 100/100. Test in Task 11 (scenario lento) e Task 12 (`SO_SLOW=1`).
6. **Script d'esame che toccano processi reali** (`ps`, `pgrep`, `pkill`, `kill`, `./termina firefox`) — il rischio più probabile, perché sono esercizi d'esame che lo studente eseguirà spesso: nella sandbox lo script deve vedere **solo** i processi finti del caso (pid namespace di bwrap con `/proc` nuovo), il risultato non deve dipendere da cosa gira sul PC, e uno script che fa `pkill firefox`, `pkill -f …` o `kill -9 -1` non deve mai poter terminare un processo dell'utente; senza bwrap quei casi non vengono eseguiti (esito `error` con spiegazione), mai eseguiti "alla buona". Test in Task 5 (processo esterno con marcatore che sopravvive a `pkill -f <marcatore>` lanciato dallo script; `ps -e` vede solo i processi del caso; executor senza bwrap → `error` senza esecuzione) e Task 6 (s23, s24).

---

## File Structure

```
package.json                      workspaces, script npm (start, dev, test, typecheck, verify:monitors)
tsconfig.base.json                opzioni TS comuni (strict, nodenext, erasableSyntaxOnly, allowImportingTsExtensions, noEmit)
vitest.config.ts                  progetti Vitest: shared, server, web
.gitignore                        node_modules, data/, web/dist

shared/package.json               @so/shared, exports "./src/index.ts"
shared/src/index.ts               re-export
shared/src/api.ts                 tipi API condivisi (Attempt, GradeReport, CheckResult, viste esercizi, simulazione)
shared/src/chapters.ts            13 capitoli (numero, titolo, nota) + obsidianLink()
shared/src/rng.ts                 mulberry32 + helper (pick, shuffle, int)
shared/src/exam.ts                EXAM_TOPICS (argomenti d'esame), EXAM_MODES (modalità di simulazione)
shared/src/program.ts             tipi dei checker dei programmi C/Java (usati da content/program/*/check.ts)
shared/src/numeric/types.ts       Step, FieldResult, NumericModule
shared/src/numeric/scheduling.ts  FIFO/RR/SPF/HRRN/SRT/MLFQ: generate, solve, grade
shared/src/numeric/paging.ts      FIFO/LRU/LFU/NUR/seconda chance/clock/OPT + Belady
shared/src/numeric/banker.ts      banchiere singola risorsa e multi-risorsa
shared/src/numeric/placement.ts   first/best/worst/next-fit
shared/src/numeric/translation.ts paginazione, segmentazione, segmentazione+paginazione
shared/test/*.test.ts

server/package.json
server/src/main.ts                avvio: config, store, sandbox, contenuti, listen
server/src/config.ts              loadConfig (host fisso 127.0.0.1)
server/src/app.ts                 buildApp(deps): Fastify + statico + route
server/src/store/db.ts            openStore: schema SQLite e query
server/src/routes/progress.ts     /api/attempts, /api/progress/summary
server/src/progress/summary.ts    calcolo dashboard (puro)
server/src/runner/limits.ts       costanti di timeout/limiti
server/src/runner/process.ts      runProcess: spawn, timeout, kill del gruppo, troncamento UTF-8
server/src/runner/sandbox.ts      detectSandbox, wrapCommand, cleanEnv
server/src/runner/workdir.ts      withWorkDir: tmp dir + copia fixture + pulizia
server/src/runner/executor.ts     createExecutor: unisce sandbox + process
server/src/exercises/types.ts     CodeExerciseModule
server/src/exercises/routes.ts    /api/exercises/* generiche
server/src/exercises/content.ts   lettura/validazione zod di exercise.json comuni
server/src/script/normalize.ts    normalizzazione output e sorgente
server/src/script/grader.ts       correttore script
server/src/script/module.ts       CodeExerciseModule 'script'
server/native/reaper.c            subreaper: conta i figli non attesi
server/native/fdcheck.c           LD_PRELOAD: pipe fd aperti all'uscita
server/src/program/native.ts      compila reaper/fdcheck in data/bin
server/src/program/static.ts      controlli strutturali sul sorgente
server/src/program/grader.ts      compilazione + casi + ripetizioni
server/src/program/module.ts      CodeExerciseModule 'program'
server/src/monitor/grader.ts      javac + harness + lettura harness-result.json
server/src/monitor/module.ts      CodeExerciseModule 'monitor'
server/src/theory/bank.ts         caricamento/validazione content/theory
server/src/theory/leitner.ts      scatole e selezione quiz (puro)
server/src/routes/theory.ts       /api/theory/*
server/src/simulation/compose.ts  composizione deterministica dal seed
server/src/simulation/report.ts   report per capitolo/tipo (puro)
server/src/routes/simulation.ts   /api/simulations/*
server/test/**                    test Vitest (unit, route con app.inject, contenuti)

web/package.json, web/vite.config.ts, web/index.html
web/src/main.tsx, web/src/App.tsx           shell, nav, router preact-iso
web/src/api.ts                               client tipizzato
web/src/styles.css                           tema chiaro/scuro
web/src/components/CodeEditor.tsx            CodeMirror 6 (bash/c/java)
web/src/components/GradeReportView.tsx       esito, controlli, avvisi, output
web/src/components/Markdown.tsx              rendering tracce
web/src/pages/ExerciseList.tsx               elenco per kind
web/src/pages/CodeExercisePage.tsx           editor + correggi + soluzione
web/src/pages/TheoryPage.tsx                 quiz per capitolo
web/src/pages/SimulationPage.tsx             timer, prova, report
web/src/pages/DashboardPage.tsx              progressi
web/src/pages/numeric/*.tsx                  un form per modulo numerico + NumericPage
web/test/*.test.tsx

content/ERRATA.md                 discrepanze rispetto alle note del vault
content/scripts/<id>/             exercise.json, trace.md, starter.sh, solution.sh, fixtures/<nome>/
content/program/<id>/             exercise.json, trace.md, starter.(c|java), solution.(c|java), check.ts,
                                  [fixtures/] (file copiati in work/), [<nome>.h + harness.c] (modalità "solo thread function")
content/monitor/_lib/             Traccia.java, Harness.java (libreria comune)
content/monitor/<id>/             exercise.json, trace.md, <Classe>.java (scheletro), solution/<Classe>.java,
                                  alt/<Classe>.java (variante corretta), broken/<nome>/<Classe>.java, <Id>Test.java
content/theory/capNN.json         domande capitolo NN (cap10 contiene anche le domande di coda dei monitor)
content/theory/extra.json         insieme "Extra (non nel PDF)": hard/soft link, i-node
scripts/theory-sections.ts        estrae sezioni numerate e Autoverifica da una nota
scripts/list-flags.ts             stampa le domande segnalate
scripts/verify-monitors.ts        esegue N volte ogni soluzione modello monitor
```

---

### Task 1: Scaffold monorepo, server Fastify, shell web

**Files:**
- Create: `package.json`, `tsconfig.base.json`, `vitest.config.ts`, `.gitignore`, `shared/package.json`, `shared/tsconfig.json`, `shared/vitest.config.ts`, `shared/src/index.ts`, `shared/src/api.ts`, `shared/src/chapters.ts`, `server/package.json`, `server/tsconfig.json`, `server/vitest.config.ts`, `server/src/config.ts`, `server/src/app.ts`, `server/src/main.ts`, `web/package.json`, `web/tsconfig.json`, `web/vite.config.ts`, `web/vitest.config.ts`, `web/index.html`, `web/src/main.tsx`, `web/src/App.tsx`, `web/src/api.ts`, `web/src/styles.css`
- Test: `shared/test/chapters.test.ts`, `server/test/app.test.ts`, `web/test/App.test.tsx`

**Interfaces:**
- Produces (`shared/src/api.ts`):
  ```ts
  export type ExerciseKind = 'script' | 'program' | 'monitor' | 'theory' | 'numeric';
  export type CodeKind = 'script' | 'program' | 'monitor';
  export type Outcome = 'pass' | 'fail' | 'error';
  export interface Attempt { kind: ExerciseKind; exerciseId: string; chapter: number; outcome: Outcome; durationMs: number; at: string; simulationId: string | null }
  export interface CheckResult { name: string; passed: boolean; severity: 'error' | 'warning'; message: string; expected?: string; actual?: string }
  export interface GradeReport { exerciseId: string; kind: CodeKind; outcome: Outcome; checks: CheckResult[]; warnings: string[]; notices: string[]; compileOutput?: string; stdout?: string; durationMs: number }
  export interface ExerciseSummary { id: string; kind: CodeKind; title: string; chapter: number; family: string; exam?: string; variant?: 'thread-function' }
  // exam: prova d'origine, es. "Prova finale 11/06/2026" (badge in UI); variant: solo esercizi C in modalità "solo thread function"
  export interface SourceRef { note: string; section: string; link: string }
  export interface CodeExerciseView { id: string; kind: CodeKind; title: string; chapter: number; family: string; exam?: string; variant?: 'thread-function'; trace: string; originalTrace: string; starter: string; language: 'bash' | 'c' | 'java'; fileName: string; source: SourceRef }
  export interface SolutionView { code: string; notes: string[]; errata: string[] }
  ```
- Produces (`shared/src/chapters.ts`): `export const CHAPTERS: readonly { n: number; title: string; note: string }[]`; `export function obsidianLink(notePath: string): string`; `export function chapterTitle(n: number): string`.
- Produces (`server/src/config.ts`): `export interface Config { host: '127.0.0.1'; port: number; dataDir: string; contentDir: string; webDist: string }`; `export function loadConfig(env: Record<string, string | undefined>): Config` (env: `SO_PORT`, `SO_DATA_DIR`, `SO_CONTENT_DIR`; default port 5173, dataDir `<root>/data`, contentDir `<root>/content`).
- Produces (`server/src/app.ts`): `export interface AppDeps { config: Config }` (estesa nei task successivi con campi opzionali); `export function buildApp(deps: AppDeps): FastifyInstance` — `GET /api/health` → `{ ok: true }`; serve `webDist` se esiste, fallback SPA su `index.html` per rotte non `/api`.

- [ ] **Step 1: Write the failing tests**

```ts
// shared/test/chapters.test.ts
test('13 capitoli con i titoli delle note', () => {
  expect(CHAPTERS).toHaveLength(13);
  expect(CHAPTERS[6]).toEqual({ n: 7, title: 'Gestione della Memoria Virtuale', note: 'Sistemi Operativi/Teoria/07 - Gestione della Memoria Virtuale.md' });
  expect(chapterTitle(12)).toBe('Linux Scripting');
});
test('obsidianLink codifica il percorso senza .md', () => {
  expect(obsidianLink('Sistemi Operativi/Teoria/07 - Gestione della Memoria Virtuale.md'))
    .toBe('obsidian://open?vault=AppuntiObsidian&file=Sistemi%20Operativi%2FTeoria%2F07%20-%20Gestione%20della%20Memoria%20Virtuale');
});
// server/test/app.test.ts
test('host sempre 127.0.0.1, porta di default 5173', () => {
  expect(loadConfig({})).toMatchObject({ host: '127.0.0.1', port: 5173 });
  expect(loadConfig({ SO_HOST: '0.0.0.0', SO_PORT: '6000' })).toMatchObject({ host: '127.0.0.1', port: 6000 });
});
test('GET /api/health', async () => {
  const app = buildApp({ config: loadConfig({ SO_DATA_DIR: tmpDir }) });
  const r = await app.inject('/api/health');
  expect(r.statusCode).toBe(200); expect(r.json()).toEqual({ ok: true });
});
test('il server importa @so/shared sotto type stripping', () => {
  const out = execFileSync('node', ['-e', "import('@so/shared').then(m => console.log(m.CHAPTERS.length))"], { cwd: 'server' }).toString();
  expect(out.trim()).toBe('13');
});
// web/test/App.test.tsx
test('nav con le sezioni', () => {
  render(<App />);
  for (const l of ['Teoria', 'Script', 'C / Thread', 'Monitor', 'Simulazione', 'Numerici', 'Dashboard'])
    expect(screen.getByRole('link', { name: l })).toBeTruthy();
});
```
Titoli dei 13 capitoli (dai nomi file in `Teoria/`): 1 Introduzione ai Sistemi Operativi, 2 Fondamenti di Hardware e Software, 3 Processi, 4 Thread, 5 Gestione e Organizzazione della Memoria, 6 Organizzazione della Memoria Virtuale, 7 Gestione della Memoria Virtuale, 8 Linux, 9 Esecuzione Concorrente Asincrona, 10 Deadlock e Posticipazione Indefinita, 11 Programmazione Concorrente, 12 Linux Scripting, 13 Scheduling del Processo. `note` = `Sistemi Operativi/Teoria/NN - <titolo>.md`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm install && npx vitest run`
Expected: FAIL (moduli `chapters`, `config`, `app`, `App` inesistenti).

- [ ] **Step 3: Implement scaffold**

Root `package.json`: `"workspaces": ["shared","server","web"]`, script `"start": "npm run build -w web && node server/src/main.ts"`, `"dev": "node --watch server/src/main.ts & npm run dev -w web"`, `"test": "vitest run"`, `"typecheck": "tsc -p shared && tsc -p server && tsc -p web"`. `vitest.config.ts`: `test.projects = ['shared','server','web']` (web con `environment: 'jsdom'`). Vite dev server su porta 5174 con proxy `/api` → `http://127.0.0.1:5173`. Router `preact-iso` con rotte `/teoria`, `/script`, `/c`, `/monitor`, `/simulazione`, `/numerici`, `/dashboard` (pagine segnaposto). `main.ts` chiama `buildApp` e `listen({ host: config.host, port: config.port })`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run && npm run typecheck`
Expected: PASS, nessun errore di tipo. Poi `npm start` e `curl -s http://localhost:5173/api/health` → `{"ok":true}`; `ss -ltn | grep 5173` mostra solo `127.0.0.1:5173`.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "scaffold monorepo: shared, server Fastify, web Preact"
```

---

### Task 2: Progressi in SQLite e API dei tentativi

**Files:**
- Create: `server/src/store/db.ts`, `server/src/routes/progress.ts`
- Modify: `server/src/app.ts` (AppDeps.store, registra route), `server/src/main.ts` (apre `data/progress.sqlite`)
- Test: `server/test/store.test.ts`, `server/test/routes/progress.test.ts`

**Interfaces:**
- Consumes: `Attempt`, `ExerciseKind` (Task 1).
- Produces:
  ```ts
  export interface ProgressStore {
    addAttempt(a: Attempt): void;
    listAttempts(filter?: { kind?: ExerciseKind; chapter?: number; since?: string }): Attempt[]; // ordinati per `at` crescente
    close(): void;
  }
  export function openStore(file: string): ProgressStore; // ':memory:' ammesso; crea lo schema se manca
  ```
  Tabella `attempts(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, exercise_id TEXT NOT NULL, chapter INTEGER NOT NULL, outcome TEXT NOT NULL CHECK(outcome IN ('pass','fail','error')), duration_ms INTEGER NOT NULL, at TEXT NOT NULL, simulation_id TEXT)`.
  Route: `POST /api/attempts` body `Attempt` senza `at` (lo mette il server) → 201 `{ ok: true }`; 400 se `outcome` o `chapter` (1–13) non validi.

- [ ] **Step 1: Write the failing tests**

```ts
test('addAttempt/listAttempts con filtri', () => {
  const s = openStore(':memory:');
  s.addAttempt({ kind: 'script', exerciseId: 's01-conteggio-match', chapter: 12, outcome: 'fail', durationMs: 1200, at: '2026-12-17T10:00:00Z', simulationId: null });
  s.addAttempt({ kind: 'theory', exerciseId: 'c07-q001', chapter: 7, outcome: 'pass', durationMs: 0, at: '2026-12-17T11:00:00Z', simulationId: null });
  expect(s.listAttempts()).toHaveLength(2);
  expect(s.listAttempts({ kind: 'theory' })[0].exerciseId).toBe('c07-q001');
  expect(s.listAttempts({ since: '2026-12-17T10:30:00Z' })).toHaveLength(1);
});
test('persistenza su file', () => { /* apri, aggiungi, chiudi, riapri: listAttempts().length === 1 */ });
test('POST /api/attempts valida e salva', async () => {
  const ok = await app.inject({ method: 'POST', url: '/api/attempts', payload: { kind: 'numeric', exerciseId: 'scheduling', chapter: 13, outcome: 'pass', durationMs: 5000, simulationId: null } });
  expect(ok.statusCode).toBe(201);
  const bad = await app.inject({ method: 'POST', url: '/api/attempts', payload: { kind: 'numeric', exerciseId: 'x', chapter: 14, outcome: 'pass', durationMs: 1, simulationId: null } });
  expect(bad.statusCode).toBe(400);
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run server/test/store.test.ts server/test/routes/progress.test.ts` → FAIL (moduli mancanti).
- [ ] **Step 3: Implement `openStore` in `server/src/store/db.ts` e `registerProgressRoutes(app, store)` in `server/src/routes/progress.ts`** (validazione body con zod). `main.ts` crea `dataDir` se manca.
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "progressi: store SQLite e POST /api/attempts"`

---

### Task 3: Runner — esecuzione processi con timeout e troncamento

**Files:**
- Create: `server/src/runner/limits.ts`, `server/src/runner/process.ts`
- Test: `server/test/runner/process.test.ts`

**Interfaces:**
- Produces (`limits.ts`): `SCRIPT_TIMEOUT_MS = 5000`, `JAVA_TIMEOUT_MS = 20000`, `C_RUN_TIMEOUT_MS = 5000`, `COMPILE_TIMEOUT_MS = 20000`, `MAX_OUTPUT_BYTES = 65536`, `KILL_GRACE_MS = 200`.
- Produces (`process.ts`):
  ```ts
  export type RunStatus = 'ok' | 'timeout' | 'spawn-error';
  export interface RunSpec { cmd: string; args: string[]; cwd: string; env: Record<string, string>; stdin?: string; timeoutMs: number; maxOutputBytes: number }
  export interface RunResult { status: RunStatus; exitCode: number | null; signal: string | null; stdout: string; stderr: string; stdoutTruncated: boolean; stderrTruncated: boolean; durationMs: number }
  export function runProcess(spec: RunSpec): Promise<RunResult>;
  export function truncateUtf8(buf: Buffer, max: number): { text: string; truncated: boolean };
  ```
  Comportamento: `spawn(..., { detached: true })`; la promessa si risolve all'evento `exit` del processo principale (non `close`), poi `process.kill(-pid, 'SIGKILL')` sul gruppo per eliminare i discendenti rimasti; al timeout `SIGKILL` al gruppo e `status: 'timeout'`. I byte oltre `maxOutputBytes` vengono scartati in lettura (lo stream continua a essere drenato).

- [ ] **Step 1: Write the failing tests**

```ts
const base = { cwd: tmp, env: { PATH: '/usr/bin:/bin', LANG: 'C.UTF-8' }, timeoutMs: 5000, maxOutputBytes: 65536 };
test('exit code e output', async () => {
  const r = await runProcess({ ...base, cmd: 'bash', args: ['-c', 'echo ciao; echo err >&2; exit 3'] });
  expect(r).toMatchObject({ status: 'ok', exitCode: 3, stdout: 'ciao\n', stderr: 'err\n', stdoutTruncated: false });
});
test('stdin', async () => { expect((await runProcess({ ...base, cmd: 'cat', args: [], stdin: 'a\nb\n' })).stdout).toBe('a\nb\n'); });
test('loop infinito: timeout entro 6500 ms', async () => {
  const t0 = Date.now();
  const r = await runProcess({ ...base, cmd: 'bash', args: ['-c', 'while :; do :; done'] });
  expect(r.status).toBe('timeout'); expect(Date.now() - t0).toBeLessThan(6500);
});
test('figlio in background non blocca e non sopravvive', async () => {
  const t0 = Date.now();
  const r = await runProcess({ ...base, cmd: 'bash', args: ['-c', 'sleep 3001 & echo fatto'] });
  expect(r).toMatchObject({ status: 'ok', exitCode: 0, stdout: 'fatto\n' });
  expect(Date.now() - t0).toBeLessThan(2000);
  await sleep(300);
  expect(spawnSync('pgrep', ['-f', 'sleep 3001']).status).toBe(1);
});
test('troncamento a 64 KB senza spezzare UTF-8', async () => {
  const r = await runProcess({ ...base, cmd: 'bash', args: ['-c', "for i in $(seq 70000); do printf 'è'; done"] });
  expect(r.stdoutTruncated).toBe(true);
  expect(Buffer.byteLength(r.stdout)).toBeLessThanOrEqual(65536);
  expect(r.stdout.endsWith('è')).toBe(true); expect(r.stdout.includes('�')).toBe(false);
});
test('output enorme (yes) non blocca', async () => {
  const r = await runProcess({ ...base, timeoutMs: 1000, cmd: 'yes', args: [] });
  expect(r.status).toBe('timeout'); expect(r.stdout.length).toBe(65536);
});
test('comando inesistente', async () => { expect((await runProcess({ ...base, cmd: '/nope', args: [] })).status).toBe('spawn-error'); });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run server/test/runner/process.test.ts` → FAIL.
- [ ] **Step 3: Implement `runProcess` e `truncateUtf8` in `server/src/runner/process.ts`.** `truncateUtf8` arretra dal limite finché il byte non è l'inizio di un carattere (`(b & 0xC0) !== 0x80`).
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS (7 test).
- [ ] **Step 5: Commit** — `git commit -am "runner: runProcess con timeout, kill del gruppo, troncamento UTF-8"` (aggiungendo i file nuovi).

---

### Task 4: Runner — sandbox, ambiente pulito, directory temporanea

**Files:**
- Create: `server/src/runner/sandbox.ts`, `server/src/runner/workdir.ts`, `server/src/runner/executor.ts`
- Modify: `server/src/main.ts` (rileva e logga la sandbox: `Sandbox: bwrap=sì systemd-run=sì prlimit=sì`), `server/src/app.ts` (`AppDeps.executor?: Executor`)
- Test: `server/test/runner/sandbox.test.ts`, `server/test/runner/executor.test.ts`

**Interfaces:**
- Consumes: `runProcess`, `RunResult`, costanti (Task 3).
- Produces:
  ```ts
  export interface SandboxCaps { bwrap: boolean; systemdRun: boolean; prlimit: boolean }
  export interface SandboxLimits { tasksMax: number; memoryMax: string; fileSizeBytes: number; cpuSeconds: number }
  export const LIMITS: { script: SandboxLimits; c: SandboxLimits; java: SandboxLimits };
  // script/c: { tasksMax: 64, memoryMax: '512M', fileSizeBytes: 1048576, cpuSeconds: 10 }
  // java:     { tasksMax: 512, memoryMax: '1G',  fileSizeBytes: 1048576, cpuSeconds: 60 }
  export function detectSandbox(): Promise<SandboxCaps>; // prova `bwrap --version`, `systemd-run --user --scope --quiet true`, `prlimit --version`
  export function wrapCommand(cmd: string, args: string[], root: string, caps: SandboxCaps, limits: SandboxLimits): { cmd: string; args: string[] };
  export function cleanEnv(root: string, extra?: Record<string, string>): Record<string, string>;
  export function withWorkDir<T>(fixtureDirs: string[], fn: (root: string, work: string) => Promise<T>): Promise<T>; // root=mkdtemp('so-'), work=root/work con copia ricorsiva delle fixture; rm -rf finale anche su eccezione
  export interface ExecOptions { root: string; cwd: string; profile: 'script' | 'c' | 'java'; timeoutMs: number; stdin?: string; env?: Record<string, string> }
  export interface Executor { caps: SandboxCaps; exec(cmd: string, args: string[], o: ExecOptions): Promise<RunResult> }
  export function createExecutor(caps: SandboxCaps): Executor;
  ```
  Ordine di wrapping (ogni strato solo se disponibile): `systemd-run --user --scope --quiet -p TasksMax=<n> -p MemoryMax=<m> --` → `prlimit --fsize=<b> --cpu=<s> --` → `bwrap --ro-bind / / --dev /dev --proc /proc --tmpfs /tmp --bind <root> <root> --chdir <cwd> --unshare-net --unshare-pid --die-with-parent --new-session --` → comando.

- [ ] **Step 1: Write the failing tests**

```ts
test('wrapCommand con tutti gli strati', () => {
  const w = wrapCommand('bash', ['s.sh'], '/tmp/so-x', { bwrap: true, systemdRun: true, prlimit: true }, LIMITS.script);
  expect(w.cmd).toBe('systemd-run');
  expect(w.args).toContain('TasksMax=64'); expect(w.args).toContain('--unshare-net'); expect(w.args).toContain('--fsize=1048576');
  expect(w.args.slice(-2)).toEqual(['bash', 's.sh']);
});
test('wrapCommand senza strati è il comando nudo', () => {
  expect(wrapCommand('bash', ['s.sh'], '/r', { bwrap: false, systemdRun: false, prlimit: false }, LIMITS.script)).toEqual({ cmd: 'bash', args: ['s.sh'] });
});
test('cleanEnv non eredita variabili del server', () => {
  process.env.SEGRETO = 'x';
  const e = cleanEnv('/r');
  expect(e.SEGRETO).toBeUndefined(); expect(e).toMatchObject({ HOME: '/r', LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' });
});
test('withWorkDir copia le fixture e pulisce', async () => {
  let seen = '';
  await withWorkDir([fixtureDir], async (root, work) => { seen = root; expect(readFileSync(join(work, 'a.txt'), 'utf8')).toBe('A\n'); });
  expect(existsSync(seen)).toBe(false);
});
const caps = await detectSandbox();
test.runIf(caps.bwrap)('nessuna rete nella sandbox', async () => {
  const r = await withWorkDir([], (root, work) => createExecutor(caps).exec('bash', ['-c', 'exec 3<>/dev/tcp/1.1.1.1/80 && echo connesso'], { root, cwd: work, profile: 'script', timeoutMs: 5000 }));
  expect(r.stdout).not.toContain('connesso'); expect(r.exitCode).not.toBe(0);
});
test.runIf(caps.bwrap)('scrittura fuori da root negata', async () => { /* `touch $HOME/../x` e `touch /home/bec/so-trainer-probe` → exitCode != 0, il file non esiste */ });
test.runIf(caps.bwrap)('setsid sleep non sopravvive', async () => { /* `setsid sleep 3001 & echo ok` → status ok; dopo 300 ms pgrep -f "sleep 3001" esce con 1 */ });
test.runIf(caps.systemdRun && caps.bwrap)('fork bomb contenuta', async () => {
  const t0 = Date.now();
  const r = await withWorkDir([], (root, work) => createExecutor(caps).exec('bash', ['-c', 'b(){ b|b& }; b', 'sobomb-marker'], { root, cwd: work, profile: 'c', timeoutMs: 5000 }));
  expect(Date.now() - t0).toBeLessThan(6500);
  expect(r.status === 'timeout' || r.exitCode !== 0).toBe(true);
  await sleep(500); expect(spawnSync('pgrep', ['-f', 'sobomb-marker']).status).toBe(1);
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run server/test/runner/` → FAIL sui nuovi test.
- [ ] **Step 3: Implement `sandbox.ts`, `workdir.ts`, `executor.ts`** con le firme sopra. `cleanEnv` aggiunge al `PATH` la directory di `java` trovata con `which java` all'avvio (in questa macchina `~/.local/share/mise/installs/java/latest/bin`).
- [ ] **Step 4: Run to verify pass** — `npx vitest run server/test/runner/` → PASS (su questa macchina bwrap, systemd-run e prlimit ci sono: nessun test saltato).
- [ ] **Step 5: Commit** — `git add -A && git commit -m "runner: sandbox bwrap/systemd-run/prlimit, env pulito, workdir"`

---

### Task 5: Correttore script bash e API esercizi generica

**Files:**
- Create: `server/src/exercises/types.ts`, `server/src/exercises/routes.ts`, `server/src/exercises/content.ts`, `server/src/script/normalize.ts`, `server/src/script/grader.ts`, `server/src/script/module.ts`
- Create (fixture di test): `server/test/fixtures/scripts/t-eco/{exercise.json,trace.md,starter.sh,solution.sh,fixtures/base/a.txt}`
- Modify: `server/src/app.ts` (`AppDeps.modules?: CodeExerciseModule[]`), `server/src/main.ts`
- Test: `server/test/script/normalize.test.ts`, `server/test/script/grader.test.ts`, `server/test/routes/exercises.test.ts`

**Interfaces:**
- Consumes: `Executor`, `withWorkDir`, `SCRIPT_TIMEOUT_MS` (Task 3–4); `ProgressStore` (Task 2); tipi API (Task 1).
- Produces:
  ```ts
  // exercises/types.ts
  export interface CodeExerciseModule {
    kind: CodeKind;
    list(): ExerciseSummary[];
    view(id: string): CodeExerciseView | null;
    grade(id: string, source: string): Promise<GradeReport>;
    solution(id: string): SolutionView | null;
    chapterOf(id: string): number | null;
  }
  // exercises/content.ts — campi comuni di ogni exercise.json
  export const BaseExerciseSchema: z.ZodObject<{ id; title; chapter; family; exam?: string; source: { note; section }; originalTrace; notes: string[]; errata: string[] }>;
  export function loadExerciseDirs<T>(dir: string, schema: z.ZodType<T>): { dir: string; data: T }[]; // ignora cartelle che iniziano con '_'; errore esplicito con percorso se lo schema fallisce
  // script/normalize.ts
  export function normalizeSource(src: string): { source: string; notices: string[] }; // rimuove BOM, CRLF→LF; notice "Rimossi i caratteri di fine riga Windows (CRLF)" / "Rimosso il BOM UTF-8"
  export function normalizeOutput(text: string, ignoreOrder: boolean): string; // CRLF→LF, rstrip di ogni riga, rimuove righe vuote finali, ordina le righe se ignoreOrder
  // script/grader.ts
  export interface ScriptSetup {
    chmod?: Record<string, string>;   // percorso relativo a work/ → modo ottale ("614"); solo file regolari (validato), applicato dopo la copia della fixture
    processes?: string[];             // nomi (≤ 15 caratteri, [A-Za-z0-9_-]) di processi finti avviati nella sandbox prima dello script
  }
  export interface ScriptCase { name: string; args: string[]; fixture: string; stdin?: string; setup?: ScriptSetup; expect: { exit: 0 | 'nonzero'; stdout?: string; message?: true; files?: Record<string, string>; ignoreOrder?: boolean; processes?: { running?: string[]; gone?: string[] } } }
  // expect.stdout e expect.files possono contenere il segnaposto {{pid:<nome>}} (PID del processo finto <nome>, visto dalla sandbox)
  export interface ScriptExercise { id: string; title: string; chapter: number; family: string; exam?: string; source: { note: string; section: string }; originalTrace: string; notes: string[]; errata: string[]; cases: ScriptCase[] }
  export function gradeScript(ex: ScriptExercise, exDir: string, source: string, executor: Executor): Promise<GradeReport>;
  // script/module.ts
  export function createScriptModule(contentDir: string, executor: Executor): CodeExerciseModule; // legge content/scripts/*
  // exercises/routes.ts
  export function registerExerciseRoutes(app: FastifyInstance, modules: CodeExerciseModule[], store: ProgressStore): void;
  ```
  Route: `GET /api/exercises?kind=` → `ExerciseSummary[]`; `GET /api/exercises/:kind/:id` → `CodeExerciseView` (404 se assente); `POST /api/exercises/:kind/:id/grade` body `{ source: string }` (max 200 KB, altrimenti 413) → `GradeReport` e registra un `Attempt` (outcome del report, `durationMs` del report); `GET /api/exercises/:kind/:id/solution` → `SolutionView`.
  Esecuzione di un caso: `<root>/script.sh` (sorgente normalizzato, fuori da `work/`), fixture copiata in `<root>/work`, `bash <root>/script.sh ...args` con `cwd=work`. Controlli per caso, nell'ordine: `"<caso>: codice d'uscita"`, `"<caso>: stdout"` (se `expect.stdout`), `"<caso>: messaggio d'errore"` (se `expect.message`: stdout o stderr non vuoto), `"<caso>: file <nome>"` per ogni file atteso. Timeout → un solo controllo fallito `"<caso>: tempo scaduto (5 s)"`. `outcome`: `'pass'` se nessun controllo `severity:'error'` fallito, altrimenti `'fail'`.
  **Setup dei casi** (per gli script d'esame su permessi e processi):
  - `setup.chmod`: `fs.chmod` lato server dopo la copia della fixture e prima dell'esecuzione (git conserva solo il bit x).
  - `setup.processes`: il grader scrive fuori da `work/` un wrapper `<root>/run.sh` e, per ogni nome, una copia di `sleep` in `<root>/fakebin/<nome>` (così `comm`, `ps -e`, `pgrep -x` e `ps -o args` mostrano tutti `<nome>`; `exec -a` cambierebbe solo `args`). Il wrapper, eseguito al posto di `bash script.sh` **dentro la stessa invocazione bwrap**: avvia `<root>/fakebin/<nome> 30 &` per ogni nome registrando `<nome> <pid>` in `<root>/fake-pids.txt`, esegue `bash <root>/script.sh "$@"` (stdin passato), salva `ps -e -o comm=` in `<root>/procs-after.txt`, esce con il codice dello script. I processi finti muoiono con il pid namespace.
  - Se un caso ha `setup.processes` ed `executor.caps.bwrap` è falso: l'esercizio non viene eseguito, `outcome: 'error'` con un controllo `"sandbox: namespace dei PID"` che spiega che senza bwrap lo script vedrebbe (e potrebbe terminare) i processi reali.
  - Segnaposto `{{pid:<nome>}}` sostituiti con i PID di `fake-pids.txt` prima del confronto; `expect.processes` → controllo `"<caso>: processi"` (ogni `running` presente e ogni `gone` assente in `procs-after.txt`).

- [ ] **Step 1: Write the failing tests**

```ts
test('normalizeSource', () => {
  expect(normalizeSource('﻿echo a\r\necho b\r\n')).toEqual({ source: 'echo a\necho b\n', notices: ['Rimosso il BOM UTF-8', 'Rimossi i caratteri di fine riga Windows (CRLF)'] });
});
test('normalizeOutput', () => {
  expect(normalizeOutput('b  \r\na\n\n\n', false)).toBe('b\na');
  expect(normalizeOutput('b\na\n', true)).toBe('a\nb');
});
// t-eco: "./script.sh FILE" stampa "righe: N" e scrive copia.txt; caso validazione senza argomenti
test('soluzione corretta passa, anche con CRLF', async () => {
  const r = await gradeScript(ex, exDir, solution.replace(/\n/g, '\r\n'), executor);
  expect(r.outcome).toBe('pass'); expect(r.notices).toContain('Rimossi i caratteri di fine riga Windows (CRLF)');
});
test('output sbagliato: controllo stdout con atteso/ottenuto', async () => {
  const r = await gradeScript(ex, exDir, 'echo "righe: 99"; cp "$1" copia.txt', executor);
  const c = r.checks.find(c => c.name === 'ok: stdout')!;
  expect(c).toMatchObject({ passed: false, expected: 'righe: 2', actual: 'righe: 99' });
});
test('validazione: basta exit != 0 e un messaggio qualsiasi', async () => {
  const r = await gradeScript(ex, exDir, '[ $# -eq 1 ] || { echo "manca il file" >&2; exit 7; }; echo "righe: $(wc -l < "$1")"; cp "$1" copia.txt', executor);
  expect(r.outcome).toBe('pass');
});
test('output accentato confrontato correttamente', async () => { /* caso con stdout atteso 'perché è così' */ });
test('loop infinito → controllo "tempo scaduto (5 s)"', async () => {
  const r = await gradeScript(ex, exDir, 'while :; do :; done', executor);
  expect(r.outcome).toBe('fail'); expect(r.checks.some(c => c.name.endsWith('tempo scaduto (5 s)'))).toBe(true);
});
test('API: list, view, grade registra un tentativo, solution', async () => {
  const g = await app.inject({ method: 'POST', url: '/api/exercises/script/t-eco/grade', payload: { source: solution } });
  expect(g.json().outcome).toBe('pass');
  expect(store.listAttempts({ kind: 'script' })[0]).toMatchObject({ exerciseId: 't-eco', outcome: 'pass', chapter: 12 });
  expect((await app.inject('/api/exercises/script/nope')).statusCode).toBe(404);
});
// setup dei casi (esercizio di test costruito in memoria con un solo caso)
test('setup.chmod imposta i permessi prima dello script', async () => {
  const r = await gradeScript(withCase({ setup: { chmod: { 'a.txt': '614' } }, expect: { exit: 0, stdout: '614 a.txt' } }), exDir, 'stat -c "%a %n" a.txt', executor);
  expect(r.outcome).toBe('pass');
});
test.runIf(caps.bwrap)('setup.processes: ps vede solo i processi finti, {{pid:nome}} sostituito', async () => {
  const r = await gradeScript(withCase({ setup: { processes: ['server1', 'backup3'] }, expect: { exit: 0, stdout: '{{pid:server1}}' } }), exDir, 'pgrep -x server1; ps -e -o comm= | grep -E "node|vitest" && exit 9 || true', executor);
  expect(r.outcome).toBe('pass');
});
test.runIf(caps.bwrap)('kill nello script non tocca i processi reali', async () => {
  const outside = spawn('bash', ['-c', 'exec -a so-esterno-3002 sleep 3002'], { detached: true });
  const r = await gradeScript(withCase({ setup: { processes: ['firefox'] }, expect: { exit: 0, processes: { gone: ['firefox'] } } }), exDir, 'pkill sleep; pkill firefox; pkill -f so-esterno-3002; true', executor);
  expect(r.checks.find(c => c.name.endsWith(': processi'))?.passed).toBe(true);
  expect(spawnSync('pgrep', ['-f', 'so-esterno-3002']).status).toBe(0);
  outside.kill('SIGKILL');
});
test('senza bwrap i casi con processi non vengono eseguiti', async () => {
  const noBwrap = { ...executor, caps: { ...executor.caps, bwrap: false }, exec: vi.fn() };
  const r = await gradeScript(withCase({ setup: { processes: ['firefox'] }, expect: { exit: 0 } }), exDir, 'pkill firefox', noBwrap);
  expect(r.outcome).toBe('error'); expect(noBwrap.exec).not.toHaveBeenCalled();
  expect(r.checks[0].name).toBe('sandbox: namespace dei PID');
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run server/test/script server/test/routes/exercises.test.ts` → FAIL.
- [ ] **Step 3: Implement i file elencati** con le firme sopra (`ScriptExerciseSchema` = `BaseExerciseSchema` + `cases`).
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "script: correttore, normalizzazione, API esercizi generica"`

---

### Task 6: Contenuti — esercizi di scripting

**Files:**
- Create: `content/scripts/<id>/{exercise.json,trace.md,starter.sh,solution.sh,fixtures/...}` per ogni riga della tabella; `content/ERRATA.md`
- Test: `server/test/content/scripts.test.ts`

**Interfaces:**
- Consumes: `ScriptExercise`, `gradeScript`, `createScriptModule` (Task 5).
- Produces: esercizi caricabili da `createScriptModule(contentDir, ...)`; `content/ERRATA.md` con formato per voce: `## <id> — <nota vault> § <sezione>` + righe `- **Nelle note:** …` / `- **Corretto in content/:** …` / `- **Motivo:** …`.

Regole per ogni esercizio:
- `trace.md`: traccia riscritta con invocazione esatta, formato d'output esatto (riga per riga), file prodotti, validazioni richieste, convenzioni (`LC_ALL=C.UTF-8`, ordine del glob). `originalTrace` cita la traccia delle note.
- Fixture finte (mai `/etc/passwd` o `ls -l` reali); nomi senza spazi.
- Casi: ≥ 1 caso di successo con fixture non banale (includere un elemento da escludere: sottodirectory, riga commento, file con 0 match) + un caso di validazione per **ogni** controllo d'ingresso richiesto dalla traccia (`expect: { exit: 'nonzero', message: true }`).
- `starter.sh` = shebang + commenti TODO con i controlli richiesti; deve fallire almeno un caso.
- `solution.sh` deriva dalla soluzione delle note; ogni scostamento va in `errata` dell'esercizio e in `content/ERRATA.md`.

| id | Fonte (vault) | Invocazione | Output atteso | Note / errata da verificare |
|---|---|---|---|---|
| s01-conteggio-match | Esercizi - Scripting §1 | `script.sh PATTERN DIR` | per ogni `DIR/*.txt` con conteggio > 0: `DIR/nome.txt: N match(es)` su stdout e identico in `results.txt` (sovrascritto) | le note usano `>>`: accumula tra esecuzioni → errata |
| s02-chiave-valore | Scripting §2 | `script.sh FILE` | `chiave:valore` per righe non vuote, non `#`, valore > 0, spazi attorno a chiave/valore rimossi | `-F '='` lascia gli spazi (`a : 5`) → errata |
| s03-righe-error | Scripting §3 | `script.sh LOG` | `error_count.txt` = righe con ERROR (case-insensitive) + `Totale righe ERROR: N`; N = 0 se nessuna | con 0 righe le note stampano `Totale righe ERROR: ` vuoto → errata |
| s04-file-grandi | Scripting §4 | `script.sh DIR SOGLIA` | `large_files.txt`: `nome: size` dei soli file regolari con size > SOGLIA, ordine `ls` | `ls -l | awk '$5>t'` include le directory → errata; validare intero ≥ 0 |
| s05-join-chiavi | Scripting §5 | `script.sh F1 F2` | per ogni chiave di F1 (ordine di F1) presente in F2: `chiave valore` | — |
| s06-righe-chiocciola | Simulazione Prova Finale Q2 (variante) | `script.sh DIR` | per ogni file regolare di DIR (ordine glob) e ogni riga con `@`: `DIR/nome: N` | sottodirectory ignorate |
| s07-account-shell | grep e awk A1 | `script.sh PASSWD` | nomi utente con shell che termina in `bin/sh`, `bin/bash`, `bin/zsh`, ordine del file | fixture `passwd` finta con nologin, `/usr/bin/fish`, `/bin/dash` |
| s08-csv-filtri | grep e awk A6–A9 | `script.sh MODO file.csv`, MODO ∈ `gt99`, `blu`, `terza-lt100`, `terza-vuota`; MODO ignoto → errore | sul `file.csv` delle note: gt99 → righe 1,3,5,6; blu → 1,3,6; terza-lt100 → `blu`,`gatto`,`100`; terza-vuota → righe 3,7 | valori da confermare eseguendo la regex delle note |
| s09-numeri | grep e awk A10–A12 | `script.sh MODO FILE`, MODO ∈ `lt10`, `gt35`, `lt255` | fixture `0 7 007 10 35 36 099 100 254 255 256 1000 -3` (una per riga): lt10 → `0,7,007,-3`; gt35 → `36,099,100,254,255,256,1000`; lt255 → `0,7,007,10,35,36,099,100,254` | — |
| s10-ip-validi | grep e awk A13 | `script.sh FILE` | righe che sono IPv4 validi | fixture: validi `192.168.1.1`, `255.255.255.255`, `172.16.23.1`, `23.44.124.67`, `0.0.0.0`; non validi `256.1.1.1`, `10.0.0`, `1.2.3.4.5`, `1.2.3.a`; se la regex delle note accetta `0199.1.1.1` → errata |
| s11-media-voti | grep e awk B1 + Teoria 12 "Media dei voti" | `script.sh voti.txt` | `Nome Media`, poi `nome media` (formato numerico di default di awk), poi `Studenti analizzati: N` | — |
| s12-filtro-log | grep e awk B2 | `script.sh access.log` | righe POST con 401 intere; `BLOCKED: IP tried PATH` per 403; `Totale righe segnalate: N` | — |
| s13-inventario | grep e awk B3 | `script.sh inventory.csv` | `item \| category \| total` per riga (salta intestazione), poi `Totale: X` | `print "Totale:", grand` con OFS stampa `Totale: \| X` → errata |
| s14-buste-paga | grep e awk B4 | `script.sh payroll.dat` | `nome<TAB>dept<TAB>lordo` per record; riga vuota; `Totale buste paga: X`; `Totale Engineering: Y` | record vuoto finale (`;\n`) stampato dalle note → errata; record `nome:N:dept:D:ore:H:tariffa:R` |
| s15-colonne-dinamiche | grep e awk B5 | `script.sh sensors.dat` | come le note: riga vuota a ogni intestazione `#`, poi `campo1 col valore` | — |
| s16-pivot | grep e awk B6 | `script.sh sensors2.txt` | `chiave v1,v2,...` per chiave in ordine `sort` | — |
| s17-diagonale | Teoria 12 §12.6 matrice | `script.sh matrix.txt` | diagonale, un valore per riga (`1 5 9`) | — |
| s18-riordina-persone | Teoria 12 §12.6 persone.csv | `script.sh persone.csv` | `Cognome Nome,email` senza spazi iniziali | con `-F ,` i campi hanno lo spazio iniziale; l'output delle note non lo mostra → errata |
| s19-totale-byte | Teoria 12 §12.6 Totale byte | `script.sh ls_l.txt` (output finto di `ls -l`) | `Total used memory N` = somma colonna 5 delle righe non `d` | — |

**Script degli esami reali** (fonte: `Esercizi/Esami/` e la nota `Esercizi/Esami Passati.md`; `exam` = prova d'origine; `source.note` = `Sistemi Operativi/Esercizi/Esami Passati.md`). Ognuno ha i casi di validazione di **tutti** i controlli d'ingresso elencati.

| id | Esame (`exam`) | Invocazione | Output atteso | Determinismo / setup | Note / errata |
|---|---|---|---|---|---|
| s20-media-colonna | Prova finale 11/06/2026 Q2 | `script.sh file.csv C` | `report.txt` = una riga con la media della colonna C, `%.2f`; la prima riga del CSV è un'intestazione e si salta; stdout libero (non confrontato) | fixture con valori negativi e decimali, 5 colonne | soluzione modello = `Soluzioni/esame.sh` dello studente corretta: `$MAX_COLONNE` → `$MAX_COLS` nel messaggio, `report.csv` → `report.txt` (foglio stampato) → errata; validazioni: argc ≠ 2, file inesistente, C non intero positivo, C > numero di colonne |
| s21-conta-parola | Secondo appello 2026 | `script.sh FILE PAROLA` | `report.txt` = numero di occorrenze di PAROLA come parola intera, maiuscole distinte, tutte le occorrenze di ogni riga | fixture con `gatto gatto` sulla stessa riga, `gattone`, `Gatto`, `gatto,` | validazioni: argc ≠ 2, file inesistente |
| s22-estensioni | Terzo appello 2026 Q3 | `script.sh DIR EXT1 EXT2` (estensioni senza punto) | `ppo.csv` = due righe `EXT1 : N1`, `EXT2 : N2` nell'ordine degli argomenti; file regolari cercati ricorsivamente (`find`) | fixture con sottocartella, `a.txt.bak`, cartella `x.txt` (esclusa), `B.TXT` (esclusa: maiuscole distinte), estensione con 0 file | validazioni: argc ≠ 3, DIR non directory |
| s23-pid-processi | Compito completo 26/06/2025 Q3 | `script.sh LETTERA` | PID (uno per riga, ordine libero: `ignoreOrder`) dei processi il cui nome (`comm`) inizia con LETTERA e finisce con una cifra | `setup.processes: ['server1','server22','sx','s3cret','backup3']`; atteso `{{pid:server1}}` e `{{pid:server22}}`; i processi di servizio nel namespace (`bwrap`, `bash`, `ps`, `sleep`, `grep`, `awk`) non finiscono con una cifra; richiede bwrap | validazioni: argc ≠ 1, argomento non una sola lettera |
| s24-termina-programma | Compito completo 10/07/2023 Q2 | `termina.sh NOME` | se un processo di nome esattamente NOME è in esecuzione lo termina (tutte le istanze) e stampa `NOME terminato`; altrimenti stampa `NOME non in esecuzione`; exit 0 in entrambi i casi | caso 1: `setup.processes: ['firefox','firefox-bin']`, `expect.processes: { gone: ['firefox'], running: ['firefox-bin'] }` (un `pkill firefox` senza `-x` fallisce); caso 2: nessun processo; richiede bwrap | validazione: argc ≠ 1 |
| s25-permessi | Compito completo 26/06/2023 Q2 | `script.sh folder` | nomi (basename, ordine del glob) dei file regolari di `folder` con permessi esattamente `rw---xr--` (614), non ricorsivo | `setup.chmod: { 'folder/a.txt': '614', 'folder/b.txt': '714', 'folder/c.txt': '644', 'folder/d.txt': '615', 'folder/e.sh': '614' }` + sottocartella `folder/sub/` (esclusa); atteso `a.txt`, `e.sh` | validazioni: argc ≠ 1, argomento non directory |

Tutti con `chapter: 12`, `family: 'bash'` (s01–s06, s20–s25), `'grep'` (s07–s10), `'awk'` (s11–s19).

- [ ] **Step 1: Write the failing test**

```ts
const mod = createScriptModule(CONTENT, executor);
const all = mod.list();
test('almeno 25 esercizi script, id unici', () => { expect(all.length).toBeGreaterThanOrEqual(25); expect(new Set(all.map(e => e.id)).size).toBe(all.length); });
test('6 script d\'esame con campo exam', () => { expect(all.filter(e => e.exam).length).toBeGreaterThanOrEqual(6); });
const needsBwrap = (id: string) => casesOf(id).some(c => c.setup?.processes);
describe.each(all.map(e => e.id))('%s', id => {
  beforeEach(ctx => { if (needsBwrap(id) && !executor.caps.bwrap) ctx.skip(); });
  test('la soluzione modello passa tutti i casi', async () => { const r = await mod.grade(id, solutionOf(id)); expect(r.checks.filter(c => !c.passed)).toEqual([]); });
  test('lo starter fallisce almeno un caso', async () => { expect((await mod.grade(id, starterOf(id))).outcome).toBe('fail'); });
  test('ha almeno un caso di successo e uno di validazione', () => { const cs = casesOf(id); expect(cs.some(c => c.expect.exit === 0)).toBe(true); expect(cs.some(c => c.expect.exit === 'nonzero' && c.expect.message)).toBe(true); });
  test('ogni errata dell\'esercizio è in content/ERRATA.md', () => { for (const _ of errataOf(id)) expect(ERRATA).toContain(`## ${id} —`); });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run server/test/content/scripts.test.ts` → FAIL (`expected 0 to be >= 25`).
- [ ] **Step 3: Write the content** delle due tabelle. Per ogni esercizio: leggere la sezione della nota (per s20–s25 la traccia originale in `Esercizi/Esami/`), scrivere trace/fixture/casi, eseguire la soluzione delle note (per s20 `Soluzioni/esame.sh`) sulle fixture, confrontare con il formato della traccia riscritta; ogni differenza diventa errata. In `trace.md` di s20–s25 dichiarare le scelte interpretative (es. `report.txt`, parola intera, `comm`, permessi esatti) e, per s23/s24, che i processi sono finti e visibili solo nella sandbox.
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS (su questa macchina bwrap c'è: nessun esercizio saltato).
- [ ] **Step 5: Commit** — `git add content server/test/content && git commit -m "contenuti: 25 esercizi di scripting (6 d'esame) con fixture ed errata"`

---

### Task 7: UI esercizi di codice (editor, correzione, soluzione)

**Files:**
- Create: `web/src/components/CodeEditor.tsx`, `web/src/components/GradeReportView.tsx`, `web/src/components/Markdown.tsx`, `web/src/pages/ExerciseList.tsx`, `web/src/pages/CodeExercisePage.tsx`
- Modify: `web/src/api.ts`, `web/src/App.tsx` (rotte `/script`, `/script/:id`, `/c`, `/c/:id`, `/monitor`, `/monitor/:id`)
- Test: `web/test/CodeExercisePage.test.tsx`, `web/test/GradeReportView.test.tsx`

**Interfaces:**
- Consumes: API di Task 5 (tipi da `@so/shared`).
- Produces:
  ```ts
  // web/src/api.ts
  export const api: {
    listExercises(kind: CodeKind): Promise<ExerciseSummary[]>;
    getExercise(kind: CodeKind, id: string): Promise<CodeExerciseView>;
    grade(kind: CodeKind, id: string, source: string): Promise<GradeReport>;
    solution(kind: CodeKind, id: string): Promise<SolutionView>;
    postAttempt(a: Omit<Attempt, 'at'>): Promise<void>;
  };
  // componenti
  export function CodeEditor(p: { value: string; language: 'bash' | 'c' | 'java'; onChange(v: string): void; readOnly?: boolean }): JSX.Element;
  export function GradeReportView(p: { report: GradeReport }): JSX.Element;
  export function CodeExercisePage(p: { kind: CodeKind; id: string }): JSX.Element;
  export function ExerciseList(p: { kind: CodeKind }): JSX.Element; // raggruppato per family; badge con `exam` (es. "Prova finale 11/06/2026") e "solo thread function" se `variant`
  ```
  `CodeExercisePage`: traccia (markdown) + "Traccia originale" richiudibile + link `source.link` "Ripassa la nota"; editor con bozza in `localStorage` chiave `draft:<kind>:<id>` (fallback `starter`); pulsante "Esegui e correggi" disabilitato durante la richiesta con testo "Correzione in corso…"; dopo il primo esito compare "Mostra soluzione modello" (codice read-only + `notes` + `errata`). `GradeReportView`: badge esito (Superato / Non superato / Errore), notices, compileOutput in `<pre>`, controlli falliti prima con atteso/ottenuto affiancati, warnings, stdout con nota "(output troncato a 64 KB)" se applicabile.

- [ ] **Step 1: Write the failing tests** (CodeMirror sostituito con `vi.mock('../src/components/CodeEditor', ...)` → `<textarea>`; `fetch` mockato)

```tsx
test('carica traccia e starter, corregge e mostra i controlli falliti', async () => {
  render(<CodeExercisePage kind="script" id="s01-conteggio-match" />);
  expect(await screen.findByText(/match\(es\)/)).toBeTruthy();
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe(view.starter);
  fireEvent.click(screen.getByRole('button', { name: 'Esegui e correggi' }));
  expect(await screen.findByText('Non superato')).toBeTruthy();
  expect(screen.getByText('ok: stdout')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Mostra soluzione modello' })).toBeTruthy();
});
test('la bozza sopravvive al ricaricamento', async () => { /* scrive nel textarea, unmount, render di nuovo → stesso valore */ });
test('GradeReportView mostra atteso e ottenuto e la nota di troncamento', () => { /* report con stdout troncato → testo "(output troncato a 64 KB)" */ });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run web/test` → FAIL.
- [ ] **Step 3: Implement i componenti.** `CodeEditor` usa `@codemirror/view` + `basicSetup`, linguaggi: `StreamLanguage.define(shell)` da `@codemirror/legacy-modes/mode/shell`, `cpp()` da `@codemirror/lang-cpp`, `java()` da `@codemirror/lang-java`; tema scuro con `oneDark` se `prefers-color-scheme: dark`.
- [ ] **Step 4: Run to verify pass** — `npx vitest run web/test` → PASS. Verifica manuale: `npm start`, aprire `/script/s01-conteggio-match`, incollare la soluzione, esito "Superato".
- [ ] **Step 5: Commit** — `git add -A && git commit -m "web: pagina esercizi di codice con editor e report"`

---

### Task 8: Correttore programmi C/Java (fork, pipe, pthread)

**Files:**
- Create: `shared/src/rng.ts`, `shared/src/program.ts`, `server/native/reaper.c`, `server/native/fdcheck.c`, `server/src/program/native.ts`, `server/src/program/static.ts`, `server/src/program/grader.ts`, `server/src/program/module.ts`
- Create (fixture di test): `server/test/fixtures/program/t-figlio/{exercise.json,trace.md,starter.c,solution.c,check.ts}`, `server/test/fixtures/program/t-tf/{exercise.json,trace.md,starter.c,solution.c,check.ts,tf.h,harness.c}`, `server/test/fixtures/program/t-rmdir/{exercise.json,trace.md,starter.c,solution.c,check.ts,fixtures/dati/x.txt}`
- Modify: `shared/src/index.ts`, `server/src/main.ts` (registra il modulo `program`, compila gli helper all'avvio)
- Test: `shared/test/rng.test.ts`, `server/test/program/static.test.ts`, `server/test/program/native.test.ts`, `server/test/program/grader.test.ts`

**Interfaces:**
- Consumes: `Executor`, `withWorkDir`, limiti (Task 3–4); `CodeExerciseModule`, `BaseExerciseSchema`, `loadExerciseDirs` (Task 5); `mulberry32` (definito qui in `shared/src/rng.ts`).
- Produces:
  ```ts
  // shared/src/rng.ts
  export function mulberry32(seed: number): () => number; // [0,1)
  export function randInt(rng: () => number, min: number, max: number): number; // estremi inclusi
  export function pick<T>(rng: () => number, xs: readonly T[]): T;
  export function shuffle<T>(rng: () => number, xs: readonly T[]): T[];
  // shared/src/program.ts
  export interface ProgramCase { name: string; args: string[]; stdin?: string }
  export interface ProcEvent { kind: 'start' | 'fork'; pid: number; ppid: number; exe?: string } // da fdcheck.so: 'start' a ogni exec (exe = basename), 'fork' nel figlio dopo fork()
  export interface ProgramRun { status: 'ok' | 'timeout' | 'spawn-error'; exitCode: number | null; stdout: string; stderr: string; procs: ProcEvent[]; work: string }
  // procs: vuoto se checkProcesses è falso; work: percorso assoluto di work/, leggibile solo durante check() (es. verificare che una directory sia stata cancellata)
  export interface ProgramChecker { cases(rng: () => number, count: number): ProgramCase[]; check(c: ProgramCase, run: ProgramRun): CheckResult[] }
  // server/src/program/static.ts
  export function stripCComments(src: string): string; // rimuove commenti e letterali stringa/char
  export function checkRequiredCalls(src: string, calls: string[]): CheckResult[]; // nome "usa <call>()", regex \b<call>\s*\(
  // server/src/program/native.ts
  export interface NativeHelpers { reaper: string; fdcheck: string }
  export function ensureNativeHelpers(dataDir: string): Promise<NativeHelpers>; // gcc -O2 in data/bin, ricompila se cambia lo sha256 del sorgente
  // server/src/program/grader.ts
  export interface ThreadFunctionSpec { name: string; header: string; harness: string } // file `header` e `harness` nella cartella dell'esercizio
  export interface ProgramExercise { id: string; title: string; chapter: 3 | 4; family: 'fork-pipe' | 'pthread' | 'java-thread'; exam?: string; language: 'c' | 'java'; fileName: string; mainClass?: string; requiredCalls: string[]; repeat: number; checkProcesses: boolean; fixture?: string; threadFunction?: ThreadFunctionSpec; source: { note: string; section: string }; originalTrace: string; notes: string[]; errata: string[] }
  // fixture: sottocartella dell'esercizio copiata in work/ prima di ogni esecuzione; threadFunction: solo con family 'pthread' e language 'c' (validato)
  export function checkThreadFunction(src: string, name: string): CheckResult[]; // in static.ts: "nessun main (lo fornisce l'harness)" e "prototipo POSIX void *<name>(void *)"
  export function gradeProgram(ex: ProgramExercise, checker: ProgramChecker, source: string, deps: { executor: Executor; helpers: NativeHelpers; seed: number }): Promise<GradeReport>;
  // server/src/program/module.ts
  export function createProgramModule(contentDir: string, deps: { executor: Executor; helpers: NativeHelpers }): Promise<CodeExerciseModule>; // import() dinamico di content/program/<id>/check.ts (default export ProgramChecker); summary/view con `variant: 'thread-function'` se `threadFunction`
  ```
  Helper nativi:
  - `reaper <prog> [args]`: `prctl(PR_SET_CHILD_SUBREAPER, 1)`, `fork`+`execv` del programma, attende il figlio principale, poi raccoglie con `waitpid(-1)` tutti i discendenti adottati finché `ECHILD`; scrive `reaper.json` = `{"exitCode":n|null,"signal":n|null,"unwaited":k}` nella cwd; esce con il codice del programma.
  - `fdcheck.so` (`LD_PRELOAD`, env `FDCHECK_OUT`): `__attribute__((destructor))` che elenca `/proc/self/fd`, e per ogni fd > 2 il cui `readlink` inizia con `pipe:` appende `<pid> <fd>\n` a `FDCHECK_OUT` (aperto con `O_APPEND`). Inoltre (serve agli esercizi d'esame che stampano o scambiano PID): `__attribute__((constructor))` appende `S <pid> <ppid> <basename exe>` e registra con `pthread_atfork` un handler figlio che appende `F <pid> <ppid>`; le righe `S`/`F` diventano `ProgramRun.procs`, le righe `<pid> <fd>` restano per "pipe chiuse".
  Pipeline `gradeProgram`: (1) `checkRequiredCalls` (severity error); se `threadFunction`: `checkThreadFunction` sul sorgente senza commenti (regex `\bmain\s*\(` e `\bvoid\s*\*\s*<name>\s*\(\s*void\s*\*\s*\w*\s*\)`), e se c'è un `main` ci si ferma con `outcome: 'fail'` prima di compilare; (2) compilazione: C `gcc -Wall -pthread -o prog <fileName>` (con `threadFunction`: header e harness copiati in work, `gcc -Wall -pthread -o prog <harness> <fileName>`), Java `javac <fileName>`, timeout 20 s; errore → `outcome: 'error'`, `compileOutput`; warning di gcc → `warnings`; (3) `repeat` esecuzioni, ciascuna su un caso nuovo da `checker.cases(mulberry32(seed+i), 1)`: C con `reaper ./prog args` e `LD_PRELOAD=<fdcheck>` se `checkProcesses`, Java con `java -cp . <mainClass> args` (profilo `java`, 20 s); (4) per ogni esecuzione: timeout → `"<caso>: tempo scaduto (5 s)"` con messaggio "Il programma non termina: estremità di pipe non chiusa, wait su un figlio bloccato o deadlock?"; poi `checker.check`; se `checkProcesses`: `"processi figli attesi"` (error se `unwaited > 0`: "N processi figli non attesi con wait/waitpid (zombie o orfani)") e `"pipe chiuse"` (severity **warning** se `fdcheck` riporta fd aperti); (5) ci si ferma alla prima esecuzione con un controllo error fallito (report: "fallito alla ripetizione i di N").

- [ ] **Step 1: Write the failing tests**

```ts
test('mulberry32 deterministico, randInt nei limiti', () => {
  const a = mulberry32(1), b = mulberry32(1); expect([a(), a()]).toEqual([b(), b()]);
  const r = mulberry32(9); for (let i = 0; i < 1000; i++) { const x = randInt(r, 2, 5); expect(x >= 2 && x <= 5).toBe(true); }
});
test('stripCComments e requiredCalls', () => {
  const src = '// fork()\n/* pipe() */ int main(){ printf("wait()"); pid_t p = fork (); }';
  expect(checkRequiredCalls(src, ['fork', 'pipe', 'wait']).map(c => c.passed)).toEqual([true, false, false]);
});
test('reaper conta i figli non attesi', async () => {
  // C: fork() due figli che fanno sleep 0.1 e exit; il padre ne attende uno solo
  expect(JSON.parse(readFileSync(join(work, 'reaper.json'), 'utf8'))).toEqual({ exitCode: 0, signal: null, unwaited: 1 });
});
test('fdcheck segnala la pipe lasciata aperta', async () => { /* pipe(); fork; nessuna close → FDCHECK_OUT contiene 2 righe per il padre */ });
test('procs: albero dei processi da fdcheck', async () => {
  // C: il padre stampa getpid(), fa fork di 2 figli che stampano getpid() e uno fa execlp("true")
  // → procs ha 1 'start' del padre, 2 'fork' con ppid = pid del padre, 1 'start' con exe 'true'; i pid coincidono con quelli stampati
});
test('threadFunction: harness fornito, main vietato, prototipo controllato', async () => {
  // fixture t-tf: header tf.h (struct Arg), harness.c con main che crea 2 thread su `conta`
  expect((await gradeProgram(tf, tfChecker, tfSolution, deps)).outcome).toBe('pass');
  const withMain = await gradeProgram(tf, tfChecker, tfSolution + '\nint main(void){return 0;}', deps);
  expect(withMain.outcome).toBe('fail'); expect(withMain.compileOutput).toBeUndefined();
  expect(withMain.checks.find(c => c.name === "nessun main (lo fornisce l'harness)")?.passed).toBe(false);
  const badProto = await gradeProgram(tf, tfChecker, tfSolution.replace('void *conta(void *arg)', 'int conta(int *arg)'), deps);
  expect(badProto.checks.find(c => c.name === 'prototipo POSIX void *conta(void *)')?.passed).toBe(false);
});
test('fixture copiata e work ispezionabile in check()', async () => { /* esercizio con fixture/dati/x.txt; il programma esegue rm -r dati; il checker verifica !existsSync(join(run.work, 'dati')) */ });
// t-figlio: padre manda via pipe gli argomenti al figlio, il figlio stampa "Somma: X"
test('soluzione corretta: pass, 0 figli non attesi', async () => { expect((await gradeProgram(ex, checker, solution, deps)).outcome).toBe('pass'); });
test('senza wait: fail su "processi figli attesi"', async () => {
  const r = await gradeProgram(ex, checker, solution.replace('wait(NULL);', ''), deps);
  expect(r.checks.find(c => c.name === 'processi figli attesi')).toMatchObject({ passed: false });
});
test('estremità di scrittura non chiusa nel figlio lettore → tempo scaduto con suggerimento', async () => { /* variante senza close(fd[1]) nel figlio che legge fino a EOF */ });
test('errore di compilazione → outcome error con compileOutput', async () => { const r = await gradeProgram(ex, checker, 'int main( {', deps); expect(r.outcome).toBe('error'); expect(r.compileOutput).toMatch(/error/); });
test('fork bomb → fail/error entro 6,5 s', async () => { /* source: int main(){ while(1) fork(); } con requiredCalls [] e checkProcesses true */ });
test('output enorme troncato, verdetto fail non crash', async () => { /* while(1) printf("x"); → checks fallite, report.stdout.length <= 65536 */ });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run server/test/program` → FAIL.
- [ ] **Step 3: Implement** i file con le firme sopra.
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "programmi C/Java: compilazione, reaper, fdcheck, controlli a proprietà"`

---

### Task 9: Contenuti — esercizi C (fork/pipe, pthread) e thread Java

**Files:**
- Create: `content/program/<id>/{exercise.json,trace.md,starter.(c|java),solution.(c|java),check.ts}` per ogni riga (+ `fixtures/` per f06–f08, + `<header>.h` e `harness.c` per t07, t09, t10); Modify: `content/ERRATA.md`
- Test: `server/test/content/program.test.ts`

**Interfaces:**
- Consumes: `ProgramExercise`, `ProgramChecker`, `createProgramModule` (Task 8).
- Produces: ≥ 22 esercizi `program` (13 dalle note + 9 dagli esami reali e loro varianti "solo thread function").

Regole: `trace.md` fissa invocazione (argomenti da riga di comando), formato **esatto** della stampa finale, chiamate richieste. Il `check.ts` genera casi casuali dal `rng` (oltre a un caso fisso dalle note) e verifica proprietà, mai l'output esatto dove l'ordine è non deterministico. Lo starter compila e fallisce almeno un controllo. `repeat`: 5 per fork-pipe, 20 per pthread e java-thread.

| id | Fonte | Invocazione / output | requiredCalls | Proprietà verificate |
|---|---|---|---|---|
| f01-ls-wc | Laboratorio §8 + Autoverifica 5 | `prog DIR` → numero di voci di `ls DIR` (stampato da `wc -l`) | fork, pipe, dup2, execlp, waitpid | numero = voci della fixture; 2 figli, entrambi attesi (le note fanno `exec` di `wc` nel padre senza attendere `ls` → errata) |
| f02-somma-figlio | Laboratorio §3, §8 (nuovo) | `prog n1 n2 ...` → figlio: `Somma: X`; padre: `Figlio terminato con stato 0` | fork, pipe, wait | somma esatta; ordine delle due righe: figlio prima del padre |
| f03-pari-dispari-processi | Thread in C e Java Es.1 riscritto con processi | `prog n1 ...` → `Pari: X, Dispari: Y` (posizioni 0,2,…/1,3,…) | fork, pipe, waitpid | somme esatte; una pipe per figlio; 2 figli attesi |
| f04-exit-status | Laboratorio §5 (nuovo) | `prog N` → per i = 1..N: `Figlio i terminato con stato i` in ordine di creazione | fork, waitpid, exit | N righe in ordine; `WEXITSTATUS` corretto |
| f05-ridirezione | Laboratorio §7–8 (nuovo) | `prog OUT cmd [args]` → esegue `cmd args > OUT`; padre stampa `Stato: S` | fork, open, dup2, execvp, waitpid | contenuto di OUT = output del comando (es. `echo ciao`); S = exit status |
| t01-somme-pari-dispari | Thread in C e Java Es.1 (C) | `prog n1 ...` → `Pari: X, Dispari: Y` | pthread_create, pthread_join | somme esatte su 20 array casuali (lunghezza 1–50, valori −100..100) |
| t02-stringa-alternata | Es.2 (C) | `prog N` → una riga di N caratteri | pthread_create, pthread_join, pthread_mutex_lock, pthread_cond_wait | lunghezza N; posizioni pari cifre `[0-9]`, dispari lettere `[a-z]`; N casuale 1–200 |
| t03-sarrus | Es.3 (C) | `prog a b c d e f g h i` → `Determinante: D` | pthread_create, pthread_join | D = det di Sarrus; caso fisso `1..9` → `Determinante: 0` |
| t04-somme-parziali | nuovo (design §2.5 "somme parziali") | `prog T N` → `Somma: S` con S = N(N+1)/2 (long long), T thread su blocchi | pthread_create, pthread_join, pthread_mutex_lock | S esatta con T ∈ 2..8, N ∈ 10^5..10^6 (una soluzione senza mutex deve fallire in ≥ 1 di 20 ripetizioni: test dedicato) |
| t05-produttore-consumatore | Teoria 9.1.1 (schema produttore/consumatore), nuovo in C | `prog N` → `Consumato: 1` … `Consumato: N`, buffer di 4 | pthread_cond_wait, pthread_cond_signal, pthread_mutex_lock | esattamente N righe in ordine 1..N; termina |
| j01-somma-posizioni | Es.1 (Java), classe `SommaPosizioni` | come t01 | Thread, start, join | come t01 |
| j02-stringa-alternata | Es.2 (Java), `StringaAlternata` | come t02 | synchronized, wait, notifyAll | come t02 |
| j03-determinante | Es.3 (Java), `Determinante` | come t03 | Thread, join | come t03 |

**Esercizi C degli esami reali** (`exam` = prova d'origine; `source.note` = `Sistemi Operativi/Esercizi/Esami Passati.md`; `checkProcesses: true` per i fork-pipe, quindi `run.procs` disponibile). Le tracce riscritte fissano ciò che l'originale lascia libero (formato delle stampe, struttura dell'argomento della thread function, valore di ritorno). Regola comune ai fork-pipe: il padre attende **tutti** i figli (la traccia riscritta lo dice esplicitamente anche dove l'originale nomina un solo figlio, perché la correzione segnala gli zombie).

| id | Esame | Invocazione / output | requiredCalls | Proprietà verificate |
|---|---|---|---|---|
| f06-itinere-f2-f1-exec | Prova in itinere 29/04/2026 Q1 | `fixture`: `saluta` (script eseguibile che stampa `ciao da $$`); stdin `./saluta\n` → F2 legge il path da tastiera e lo manda a F1 via pipe; F1 lo esegue (famiglia `exec`); P attende F2, stampa `PID di F2: N`, poi attende F1 | fork, pipe, waitpid | una riga `ciao da X` e una `PID di F2: N` con X e N figli distinti di P (eventi `fork` in `run.procs`); nessun figlio non atteso; riferimento di partenza: `Soluzioni/processo.c` dello studente (flusso diverso, `exit` mancante dopo `execl` fallita, `read` senza controllo d'errore, `<wait.h>` → `<sys/wait.h>`: errata se usata) |
| f07-f1-p-f2 | Terzo appello 2026 Q4 | `fixture`: `saluta.sh`; stdin `saluta.sh\n` → P legge il nome e lo manda a F2 (pipe 1); F2 lo manda a F1 (pipe 2); F1 esegue `bash <nome>`; P attende F1 e poi F2 | fork, pipe, waitpid | output dello script presente e prodotto da un figlio di P (`ciao da X`, X ∈ figli di P); nessun figlio non atteso; nessun avviso "pipe chiuse" nella soluzione |
| f08-mydirectory | Compito completo 26/06/2025 Q2 | `fixture`: `mydirectory/{a.txt,sub/b.txt}` e `altro.txt`; F1 scrive `mydirectory` nella pipe; P legge, attende F1 ed esegue il comando di sistema che cancella la directory e il contenuto (`rm -r` via `exec*` o `system`) | fork, pipe | dopo l'esecuzione `run.work/mydirectory` non esiste e `run.work/altro.txt` sì; F1 attesa |
| f09-scambio-pid | Compito completo 26/06/2023 Q3 | `prog` → figlio: `Figlio: PID del padre = X`; padre: `Padre: PID del figlio = Y` (due pipe, una per verso; ordine delle righe libero) | fork, pipe, wait | X = pid dell'evento `start` del programma, Y = pid dell'evento `fork` suo figlio |
| t06-maiuscole-minuscole | Secondo appello 2026 | `prog STRINGA` → una riga: STRINGA con `a`–`l` → maiuscole e `M`–`Z` → minuscole; 2 thread, uno per trasformazione, sullo stesso array | pthread_create, pthread_join | output esatto (le due trasformazioni toccano insiemi disgiunti: deterministico); stringhe casuali con lettere, cifre e simboli |
| t07-tf-multipli | Prova in itinere 29/04/2026 Q2 | **solo thread function** `void *modifica(void *arg)`; `multipli.h`: `typedef struct { int *v; int n; int divisore; } ArgMultipli;` (divisore 15 → `-1` ai multipli di 15; divisore 3 → `1` ai multipli di 3 non di 15; 0 conta come multiplo di 15); ritorna un `int *` allocato con `malloc` = valori modificati; l'harness (`prog n1 n2 …`) avvia i 2 thread in concorrenza, li attende, stampa `Array: …`, `Modificati (15): A`, `Modificati (3): B` e libera i risultati | — | array finale e conteggi esatti su 20 array casuali (−100..100, lunghezza 1–60) |
| t08-lettere-numeri | Compito completo 10/07/2023 Q3 | `prog STRINGA` (alfanumerica, senza spazi) → `Lettere: X, Numeri: Y`; due thread, uno per le lettere e uno per le cifre | pthread_create, pthread_join | conteggi esatti |
| t09-tf-maiuscole | variante "solo thread function" di t06 | `void *trasforma(void *arg)`; `trasforma.h`: `typedef struct { char *s; int modo; } ArgTrasforma;` (0: `a`–`l` → maiuscole; 1: `M`–`Z` → minuscole); ritorna `int *` = caratteri cambiati; l'harness stampa la stringa e i due conteggi | — | stringa e conteggi esatti |
| t10-tf-lettere-numeri | variante "solo thread function" di t08 | `void *conta(void *arg)`; `conta.h`: `typedef struct { const char *s; int cosa; } ArgConta;` (0 lettere, 1 cifre); ritorna `int *`; l'harness stampa `Lettere: X, Numeri: Y` | — | conteggi esatti |

Per gli esercizi `threadFunction`: `fileName` = `<nome>.c`, lo starter contiene `#include "<header>"` e la firma con corpo `// TODO` (che restituisce `NULL`: l'harness lo segnala come controllo fallito, non come crash); `trace.md` riporta l'header per intero e spiega che il `main` è fornito; `harness.c` controlla `NULL` prima di dereferenziare il risultato.

`chapter`: 3 per f*, 4 per t* e j*. Per i Java `requiredCalls` sono cercati con la stessa regex (es. `\bjoin\s*\(`), `checkProcesses: false`. `notes` di ogni esercizio: punti tipici (chiudere le estremità inutilizzate, `while` attorno a `pthread_cond_wait`, `pthread_join` prima della stampa; per le thread function: cast dell'argomento, risultato su heap e non su stack).

- [ ] **Step 1: Write the failing test**

```ts
test('≥ 9 fork-pipe, ≥ 10 pthread (≥ 3 thread function), ≥ 3 java-thread, ≥ 7 d\'esame', () => {
  const all = mod.list(), by = groupBy(all, e => e.family);
  expect(by['fork-pipe'].length).toBeGreaterThanOrEqual(9); expect(by['pthread'].length).toBeGreaterThanOrEqual(10); expect(by['java-thread'].length).toBeGreaterThanOrEqual(3);
  expect(all.filter(e => e.variant === 'thread-function').length).toBeGreaterThanOrEqual(3);
  expect(all.filter(e => e.exam).length).toBeGreaterThanOrEqual(7);
});
describe.each(tfIds)('%s (solo thread function)', id => {
  test('la soluzione con un main aggiunto fallisce prima della compilazione', async () => { const r = await mod.grade(id, solutionOf(id) + '\nint main(void){return 0;}'); expect(r.outcome).toBe('fail'); expect(r.compileOutput).toBeUndefined(); });
});
describe.each(ids)('%s', id => {
  test('soluzione modello: pass (3 seed diversi)', async () => { for (const seed of [1, 2, 3]) expect((await gradeWithSeed(id, solutionOf(id), seed)).checks.filter(c => !c.passed && c.severity === 'error')).toEqual([]); });
  test('soluzione modello: nessun avviso "pipe chiuse"', async () => { /* solo family fork-pipe */ });
  test('starter compila e fallisce', async () => { const r = await mod.grade(id, starterOf(id)); expect(r.outcome).toBe('fail'); });
});
test('t04 senza mutex fallisce entro 20 ripetizioni', async () => { expect((await mod.grade('t04-somme-parziali', solutionOf('t04-somme-parziali').replace(/pthread_mutex_(un)?lock\([^)]*\);/g, ''))).outcome).toBe('fail'); });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run server/test/content/program.test.ts` → FAIL.
- [ ] **Step 3: Write the content**; ogni scostamento dalle soluzioni delle note → `errata` + `content/ERRATA.md`.
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS. Verifica manuale della pagina `/c/f01-ls-wc` (la UI è quella del Task 7).
- [ ] **Step 5: Commit** — `git add content server/test/content && git commit -m "contenuti: 22 esercizi C fork/pipe, pthread (anche solo thread function) e thread Java"`

---

### Task 10: Libreria harness Java per i monitor

**Files:**
- Create: `content/monitor/_lib/Traccia.java`, `content/monitor/_lib/Harness.java`
- Create (fixture di test): `server/test/fixtures/monitor/t-mutex/{exercise.json,trace.md,Mutex.java,solution/Mutex.java,broken/capacita/Mutex.java,MutexTest.java}`
- Test: `server/test/monitor/lib.test.ts` (compila ed esegue la fixture con `javac`/`java` tramite `Executor`)

**Interfaces:**
- Produces (Java, package di default):
  ```java
  public final class Traccia {
    public record Evento(long seq, long nanos, String thread, String tipo, int id, int[] dati) {}
    public static void evento(String tipo, int id, int... dati);   // synchronized; chiamato dagli scheletri DENTRO i metodi synchronized
    public static List<Evento> eventi();                           // copia
    public static void reset();
  }
  public abstract class Harness {
    protected abstract String nome();
    protected abstract void stress(Random rnd, Attori attori) throws Exception;           // crea il monitor e avvia i thread via attori.avvia(...)
    protected abstract List<String> verificaInvarianti(List<Traccia.Evento> eventi);     // violazioni (stringhe), vuota se ok
    protected List<Scenario> scenari() { return List.of(); }
    protected List<String> avvisi(List<Traccia.Evento> eventi) { return List.of(); }     // es. starvation
    public final void esegui(String[] args);  // args: seed, round (default 5); scrive harness-result.json
    public interface Scenario { String nome(); void esegui(Attori a) throws Exception; }
    public static final class Attori {
      public Thread avvia(String nome, Runnable r);
      public void attendiBloccato(Thread t, long timeoutMs);   // poll di getState() ∈ {WAITING, BLOCKED, TIMED_WAITING}; fallisce lo scenario se scade
      public void attendiTerminati(long timeoutMs);            // deadlock se nessun nuovo evento per 2000 ms e thread vivi
      public static void pausa(Random rnd, int maxMs);
      public void verifica(boolean cond, String messaggio);    // fallimento dello scenario
    }
  }
  ```
  `harness-result.json`: `{"esito":"pass"|"fail"|"deadlock"|"error","checks":[{"name":string,"passed":boolean,"message":string}],"avvisi":[string],"eventi":[string],"dump":string}` — `eventi` = ultimi 40 eventi prima della prima violazione (formato `#seq thread TIPO id dati`); `dump` = stato e stack (primi 6 frame) dei thread bloccati, solo per deadlock.
  Regole: `esegui` sostituisce `System.out`/`System.err` con stream limitati a 64 KB che scartano il resto (il risultato non passa da stdout); 5 round di stress con seed `seed+i`; poi ogni scenario; `Thread.setDefaultUncaughtExceptionHandler` → esito `error` con stack. Se un evento richiesto dallo scheletro non compare mai (chiamata `Traccia.evento` rimossa), `verificaInvarianti` dell'esercizio deve produrre la violazione "chiamata a Traccia.evento(\"X\") rimossa dallo scheletro".

- [ ] **Step 1: Write the failing tests** (fixture `Mutex`: capacità 2, `entra(id)`/`esci(id)`, eventi `ENTRA`/`ESCE`)

```ts
test('soluzione corretta → pass', async () => { expect((await runHarness('t-mutex', 'solution')).esito).toBe('pass'); });
test('capacità violata → fail con eventi', async () => { const r = await runHarness('t-mutex', 'broken/capacita'); expect(r.esito).toBe('fail'); expect(r.eventi.length).toBeGreaterThan(0); });
test('notify perso / if invece di while non necessario: deadlock rilevato', async () => { /* variante che non chiama mai notifyAll → esito 'deadlock', dump contiene 'Mutex.entra' */ });
test('monitor rumoroso (println 1 MB per chiamata) → verdetto corretto', async () => {
  const r = await runHarness('t-mutex', 'noisy'); // soluzione corretta + System.out.println("x".repeat(1<<20)) in entra
  expect(r.esito).toBe('pass');
});
test('eccezione nel monitor → error con stack', async () => { /* entra lancia RuntimeException */ });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run server/test/monitor/lib.test.ts` → FAIL.
- [ ] **Step 3: Implement `Traccia.java` e `Harness.java`** con le API sopra.
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS (≤ 20 s per esecuzione).
- [ ] **Step 5: Commit** — `git add -A && git commit -m "monitor: libreria harness Java (traccia, stress, scenari, deadlock)"`

---

### Task 11: Correttore monitor e modulo server

**Files:**
- Create: `server/src/monitor/grader.ts`, `server/src/monitor/module.ts`, `scripts/verify-monitors.ts`
- Modify: `server/src/main.ts`, `package.json` (`"verify:monitors": "node scripts/verify-monitors.ts"`)
- Test: `server/test/monitor/grader.test.ts`

**Interfaces:**
- Consumes: Task 10 (lib e fixture `t-mutex`), `Executor` (Task 4), `CodeExerciseModule` (Task 5).
- Produces:
  ```ts
  export interface MonitorExercise { id: string; title: string; chapter: 11; family: 'monitor'; exam?: string; className: string; testClass: string; requiredEvents: string[]; source: { note: string; section: string }; originalTrace: string; notes: string[]; errata: string[] }
  export interface HarnessResult { esito: 'pass' | 'fail' | 'deadlock' | 'error'; checks: { name: string; passed: boolean; message: string }[]; avvisi: string[]; eventi: string[]; dump: string }
  export function gradeMonitor(ex: MonitorExercise, exDir: string, source: string, deps: { executor: Executor; seed: number }): Promise<GradeReport>;
  export function harnessToReport(ex: MonitorExercise, h: HarnessResult | null, run: RunResult): GradeReport;
  export function createMonitorModule(contentDir: string, executor: Executor): CodeExerciseModule;
  ```
  Esecuzione: copia `_lib/*.java`, `<testClass>.java` e il sorgente utente come `<className>.java` in `work/`; `javac -encoding UTF-8 *.java` (20 s) → errori in `compileOutput`, `outcome: 'error'`; se il sorgente contiene `package ` → notice "Rimuovi la dichiarazione package". `java -cp . <testClass> <seed> 5` con profilo `java`, timeout 20 s. Mappatura: `pass` → outcome pass; `fail`/`deadlock` → fail (deadlock: un controllo `"deadlock"` con `message` = dump); `error` → error; file assente + timeout → fail con controllo "tempo scaduto (20 s)"; file assente senza timeout → error con stderr. `avvisi` → `warnings`; `eventi` → in `message` del controllo fallito.
  `scripts/verify-monitors.ts [--runs N]` (default 100): per ogni esercizio monitor esegue la soluzione e `alt/` N volte con seed diversi, stampa `id: passati/N` ed esce con 1 se qualcuno < N.

- [ ] **Step 1: Write the failing tests**

```ts
test('soluzione t-mutex → pass', async () => { expect((await gradeMonitor(ex, dir, sol, deps)).outcome).toBe('pass'); });
test('deadlock → fail con controllo "deadlock" e dump', async () => { const r = await gradeMonitor(ex, dir, noNotify, deps); expect(r.checks.find(c => c.name === 'deadlock')?.message).toMatch(/entra/); });
test('errore di compilazione → error', async () => { expect((await gradeMonitor(ex, dir, 'class Mutex {', deps)).outcome).toBe('error'); });
test('dichiarazione package → notice', async () => { /* 'package x;\n' + sol */ });
test('monitor rumoroso: pass e stdout troncato', async () => { const r = await gradeMonitor(ex, dir, noisy, deps); expect(r.outcome).toBe('pass'); });
test('scenario su macchina lenta: niente falsi negativi', async () => {
  // fixture con priorità + soluzione corretta che fa Thread.sleep(50) dentro ogni metodo synchronized
  for (const seed of [1, 2, 3]) expect((await gradeMonitor(prio, prioDir, slowCorrect, { ...deps, seed })).outcome).toBe('pass');
});
test('harnessToReport senza file e con timeout', () => { expect(harnessToReport(ex, null, { ...run, status: 'timeout' }).checks[0].name).toBe('tempo scaduto (20 s)'); });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run server/test/monitor/grader.test.ts` → FAIL.
- [ ] **Step 3: Implement** con le firme sopra.
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "monitor: correttore server e verify:monitors"`

---

### Task 12: Contenuti — 13 esercizi monitor (7 dalle note, 6 dagli esami)

**Files:**
- Create: `content/monitor/<id>/{exercise.json,trace.md,<Classe>.java,solution/<Classe>.java,alt/<Classe>.java,broken/<nome>/<Classe>.java,<Classe>Test.java}`; Modify: `content/ERRATA.md`
- Test: `server/test/content/monitor.test.ts`

**Interfaces:**
- Consumes: Task 10–11.
- Produces: 13 esercizi `monitor`, `chapter: 11` (m08–m13 con `exam`).

Regole per ogni esercizio:
- Lo **scheletro** contiene nome classe, costruttore e firme esatte (tabella), corpi vuoti con `// TODO`, e le chiamate `Traccia.evento(...)` già al loro posto con commento `// non rimuovere: serve alla correzione`. Le chiamate stanno dentro i metodi `synchronized`, nel punto in cui avviene il passaggio di stato (al posto delle `println` delle note).
- Il test (`<Classe>Test extends Harness`) verifica gli invarianti **solo dagli eventi** (stato ricostruito evento per evento) e le priorità/FIFO **solo in scenari** costruiti con `attendiBloccato` (mai `sleep` come sincronizzazione). Stress: 24 thread, 3 operazioni ciascuno, pause casuali 0–3 ms, permanenza in risorsa 0–3 ms.
- `avvisi`: "possibile starvation di <tipo> <id>" se un thread ha atteso > 5 s mentre sono avvenute ≥ 50 entrate di altri.
- `solution/` = soluzione delle note corretta quanto serve (errata); `alt/` = una soluzione corretta strutturalmente diversa (es. code FIFO esplicite o contatori diversi); `broken/` = ≥ 2 varianti con un errore **deterministico** (che lo scenario o l'invariante rilevano sempre). `notes`: punti tipici (`while` vs `if`, `notifyAll`, starvation, non tenere una risorsa mentre se ne attende un'altra).

| id / Classe | Fonte | Firme fissate | Eventi (tipo, id, dati) | Invarianti e scenari | Errata attese |
|---|---|---|---|---|---|
| m01-aeroporto / `Aeroporto` | Esercizi - Monitor §1 | `Aeroporto(int piste, int posti)`, `void atterraggio(int id)`, `void fineAtterraggio()`, `void decollo(int id)`, `void fineDecollo()` | `RICHIESTA_ATT id`, `ATTERRA id`, `FINE_ATT`, `RICHIESTA_DEC id`, `DECOLLA id`, `FINE_DEC` | piste in uso ≤ piste; aerei a terra (ATTERRA − DECOLLA) ≤ posti; scenario: piste piene, 1 aereo bloccato in decollo e 1 in atterraggio con posto a terra libero → dopo `fineAtterraggio()` il primo evento è `ATTERRA`; scenario: terra piena → il decollo procede | condizione `(attesaDecollo > 0 && postiTerra == 0)` ridondante |
| m02-barbiere / `Negozio` | §2 | `Negozio(int posti, int barbieri)`, `void entra(int id)`, `void attendiTaglio(int id)`, `int prossimoCliente(int barbiere)`, `void fineTaglio(int barbiere, int id)`, `void paga(int id)`, `void finePagamento(int id)` | `ARRIVA id`, `SIEDE id`, `TAGLIO id barbiere`, `FINE_TAGLIO id`, `PAGA id`, `FINE_PAGA id` | seduti ≤ posti; tagli in corso ≤ barbieri; cassa ≤ 1; scenario (1 barbiere): ordine SIEDE = ordine ARRIVA, ordine TAGLIO = ordine SIEDE | soluzione delle note senza barbieri né FIFO |
| m03-chiuse / `Chiusa` | §3 | `Chiusa(int capacita, int[] livelloCanale, int livelloIniziale)`, `void entra(int canale, int id)`, `void esci(int canaleDestinazione, int id)` | `ARRIVA id canale`, `ENTRA id canale livello`, `ESCE id dest livello` | occupati ≤ capacità; a ogni `ENTRA` livello = livelloCanale[canale]; FIFO per canale; regola riscritta: se la chiusa è vuota, la barca in testa all'ordine globale d'arrivo porta il livello al proprio canale; `esci` imposta il livello al canale di destinazione; scenario: chiusa vuota a livello diverso da tutte le barche in attesa → nessun deadlock | nelle note il livello cambia solo in uscita → deadlock a chiusa vuota |
| m04-biblioteca / `Biblioteca` | §4 | `Biblioteca(Map<String,Integer> copie, int tavoli, int stanze)`, `boolean prendiLibro(String libro, int id)`, `void restituisciLibro(String libro, int id)`, `boolean prendiPostazione(int id)` (true = stanza), `void liberaPostazione(boolean stanza, int id)` | `LIBRO id k`, `NO_LIBRO id k`, `RESTITUISCE id k`, `STANZA id`, `TAVOLO id`, `LIBERA id s` (k = indice del libro in ordine alfabetico) | prestiti per libro ≤ copie; `NO_LIBRO` solo se prestiti = copie; stanze ≤ stanze, tavoli ≤ tavoli; `TAVOLO` solo se nessuna stanza libera in quel momento | `prendiPostazione` delle note non dice quale postazione ha dato |
| m05-pizzeria / `Pizzeria` | §5 | `Pizzeria(int forni, int postazioni)`, `void ordina(int id)`, `void ritira(int id)`, `int stendi()`, `int condisci()`, `void inforna(int id)`, `void sforna(int id)` | `ORDINE id`, `STESA id p`, `CONDITA id p`, `INFORNATA id f`, `SFORNATA id f`, `RITIRATA id` | postazioni ≤ 5, forni ≤ 3 (costruttore 3,5); per ogni pizza l'ordine ORDINE<STESA<CONDITA<INFORNATA<SFORNATA<RITIRATA; la postazione si libera a INFORNATA; ogni cliente ritira la propria pizza; 2 thread operatore (op1: stendi; op2: condisci/inforna/sforna) | codice delle note incompleto (`postazioneLibera()` usato come booleano e come indice) |
| m06-cinema / `Cinema` | §6 | `Cinema(int postiPerZona, int maxCoda)`, `boolean entraInCoda(int zona, int id)`, `int compra(int zona, int quanti, int id)` | `CODA id zona`, `RIFIUTATO id zona`, `COMPRA id zona quanti acquistati` | in coda per zona ≤ maxCoda; `RIFIUTATO` solo a coda piena; acquistati = min(quanti, rimasti); venduti ≤ posti; acquisti FIFO per zona (scenario); quanti ∈ {1, 4} | `compra` delle note non attende il turno (niente FIFO) |
| m07-checkin / `CheckIn` | Simulazione Prova Finale Q1 | `CheckIn(int n)`, `void richiediAssistito(boolean gruppo, boolean grande, int id)`, `void richiediSelfDrop(int id)`, `void rilasciaAssistito()`, `void rilasciaSelfDrop()` | `RICHIESTA id tipo` (0 gruppo, 1 grande, 2 ordinario-assistito, 3 self-drop), `ASSISTITO id tipo`, `SELFDROP id`, `RILASCIO_A`, `RILASCIO_S` | assistite in uso ≤ n/2, self-drop ≤ n − n/2; gruppi e grandi mai al self-drop; scenario: assistite piene, in attesa un ordinario poi un gruppo → al rilascio entra il gruppo; scenario: grande vs ordinario → entra il grande | — (verificare) |

**Monitor degli esami reali** (`exam` = prova d'origine; `source.note` = `Sistemi Operativi/Esercizi/Esami Passati.md`). Regole aggiuntive, oltre a quelle sopra:
- **Anti-starvation ammessa.** La traccia chiede anche di evitare la posticipazione indefinita, quindi una soluzione può derogare alle priorità dopo un certo numero di servizi consecutivi (aging). Gli invarianti verificati su tutta la traccia sono solo capacità, compatibilità (chi può usare cosa) e FIFO **all'interno della stessa classe**; le priorità **tra classi** si verificano solo negli scenari, che partono sempre con le risorse occupate da thread della classe **meno** prioritaria (così ogni contatore anti-starvation ragionevole è azzerato e la priorità stretta è l'unico esito corretto) e con al più un thread in attesa per classe e due classi in gioco per scenario (scenari "a coppie"). `alt/` è una soluzione con priorità stretta + aging diverso da `solution/`; tra le `broken/` almeno una ignora la priorità tra classi.
- **Domande di coda**: le 2–3 domande su deadlock e posticipazione indefinita per ciascun monitor (tutti i 13, non solo questi) si scrivono nel Task 14 (`cap10.json`, campo `monitor`).

| id / Classe | Esame | Firme fissate | Eventi (tipo, id, dati) | Invarianti e scenari | Errata attese |
|---|---|---|---|---|---|
| m08-piscina / `Piscina` | Prova finale 11/06/2026 Q1 | firme della soluzione dello studente: `Piscina(int M, int N, int C1, int C2)`, `int entra(int clienteId, boolean abbonato, boolean preferisceVeloce)` (ritorna la corsia codificata: `0..M−1` standard, `M..M+N−1` veloci), `void esci(int clienteId, int corsiaCodificata)` | `RICHIESTA id abbonato veloce` (0/1), `ENTRA id corsia`, `ESCE id corsia` | occupanti per corsia ≤ C1 (standard) / C2 (veloci); un occasionale entra solo nel tipo scelto; un abbonato entra nell'altro tipo solo se in quel momento il tipo scelto non ha posto; FIFO tra gli occasionali dello stesso tipo e tra gli abbonati; scenari (M=N=1, C1=C2=1, corsie occupate da occasionali): (1) in attesa un occasionale standard e poi un abbonato standard, esce lo standard → entra l'abbonato; (2) standard piena e veloce libera → l'abbonato che preferisce standard entra subito in veloce, l'occasionale standard attende; (3) due occasionali standard → entrano in ordine d'arrivo | **soluzione di riferimento = `Soluzioni/Piscina.java` dello studente** con i soli adattamenti meccanici (le `println`/`System.err` diventano `Traccia.evento`, rimossi `main` e la classe `Nuotatore`: i thread li crea l'harness); se non passa l'harness si corregge il minimo e ogni correzione di logica va in errata. Da verificare: `possoPassare` è calcolata e mai usata (l'anti-starvation vale solo a favore degli occasionali); confronti `Integer`/`int` su `peek()` |
| m09-ospedale / `Ospedale` | Secondo appello 2026 | `Ospedale(int medici)`, `void visitaUrgente(int id)`, `void visitaProgrammata(int numero, int id)`, `void visitaNonUrgente(int id)`, `void fineVisita(int id)` | `ARRIVA id tipo numero` (tipo 0 urgente, 1 programmato, 2 non urgente; numero −1 se non programmato), `VISITA id tipo`, `FINE id` | visite in corso ≤ medici; urgenti FIFO, non urgenti FIFO, programmati in ordine di numero crescente fra quelli in attesa (non si aspetta un numero assente); scenari (1 medico occupato da un non urgente): (1) in attesa un non urgente poi un urgente → visita prima l'urgente; (1b) in attesa un non urgente poi un programmato → prima il programmato; (1c) un programmato poi un urgente → prima l'urgente; (2) programmati con numeri 7, 3, 5 arrivati in quest'ordine → visite 3, 5, 7 | — (traccia ricostruita a memoria: fissare i dettagli in `trace.md`) |
| m10-ponte / `Ponte` | Terzo appello 2026 Q1 | `Ponte(int P)`, `void entra(int senso, boolean speciale, int id)` (senso 0/1), `void esci(int senso, int id)` | `ARRIVA id senso speciale`, `ENTRA id senso`, `ESCE id senso`, `CAMBIO senso` (nuovo senso) | sul ponte ≤ P veicoli e tutti nello stesso senso (mai `ENTRA` in un senso con veicoli dell'altro sul ponte); `CAMBIO` solo a ponte vuoto; FIFO tra i normali dello stesso senso e tra gli speciali dello stesso senso; il vigile è una regola del monitor (nessun thread vigile): si cambia senso quando la coda del senso corrente è vuota, oppure dopo P ingressi consecutivi nel senso corrente se l'altro senso ha veicoli in attesa; scenari (P=2): (1) senso 0, in attesa nel senso 0 un normale poi uno speciale → entra prima lo speciale; (2) 2 ingressi nel senso 0 con un veicolo in attesa nel senso 1 e altri nel senso 0 → il prossimo `ENTRA` dopo lo svuotamento è nel senso 1; (3) coda del senso 0 vuota e veicolo in attesa nel senso 1 → `CAMBIO` appena il ponte si svuota | — |
| m11-autonoleggio / `Autonoleggio` | Compito completo 26/06/2025 Q1 | `Autonoleggio(int sportelli, int mA, int mB)`, `char noleggia(int id, boolean premium, int passeggeri)` (ritorna `'A'` o `'B'` quando il cliente ha sportello e veicolo), `void lasciaSportello(int id)`, `void riconsegna(int id, char categoria)` (periodica, senza sportello) | `RICHIESTA id premium passeggeri`, `NOLEGGIO id cat` (sportello e veicolo presi insieme), `LASCIA id`, `RICONSEGNA id cat` | sportelli in uso ≤ sportelli; veicoli A fuori ≤ mA, B ≤ mB; gruppi da 5–6 solo A; uno standard da 1–4 riceve solo B; un premium da 1–4 riceve A se disponibile, altrimenti B; FIFO tra gli standard della stessa categoria; nessuno tiene uno sportello mentre attende un veicolo (`NOLEGGIO` atomico); scenari (veicoli tutti fuori a clienti standard): (1) in attesa uno standard da 3 poi un premium da 3, riconsegna di un B → lo prende il premium; (2) riconsegna di un A con in attesa un premium da 2 → il premium riceve A | — |
| m12-autonoleggio-riconsegna / `AutonoleggioRiconsegna` | Compito completo 10/07/2023 Q1 | come m11, ma `void riconsegna(int id, char categoria)` richiede uno sportello (lo prende e lo lascia da sé) | come m11 + `RICHIESTA_RICONSEGNA id cat`, `RICONSEGNA id cat` (con sportello) | come m11 + chi riconsegna ha precedenza sugli sportelli rispetto a chi deve noleggiare; scenari: (1) sportelli tutti occupati, in attesa un noleggio e una riconsegna → al primo `LASCIA` entra la riconsegna; (2) "deadlock da sportelli": tutti gli sportelli occupati da clienti che attendono un veicolo sarebbe un deadlock → la soluzione corretta non lo permette (scenario con 1 sportello, 0 veicoli liberi, un noleggio in attesa e una riconsegna → la riconsegna avviene) | — |
| m13-scambio / `Scambio` | Compito completo 26/06/2023 Q1 | `Scambio()`, `void entra(int direzione, int binario, char categoria, int id)` (direzione 0 SUD, 1 NORD; binario 1/2; categoria `'A'` resta sul binario, `'B'` lo cambia), `void esci(int id)` | `ARRIVA id direzione binario cat`, `ENTRA id`, `ESCE id` | al più un treno sul tratto condiviso; FIFO tra treni con la stessa (direzione, binario, categoria); scenari a coppie (tratto occupato da un NORD/2/B, poi due treni in attesa arrivati nell'ordine indicato, il primo ad entrare dopo `esci` è quello prioritario): (1) NORD/1/A poi SUD/1/A → SUD; (2) SUD/2/A poi SUD/1/A → binario 1; (3) SUD/1/B poi SUD/1/A → A (regole nell'ordine: SUD > NORD, binario 1 > 2, A > B); (4) NORD/1/A poi SUD/2/B → SUD (la direzione prevale sul binario) | — |

- [ ] **Step 1: Write the failing test**

```ts
const ids = mod.list().map(e => e.id);
test('13 monitor, 6 d\'esame', () => { expect(ids).toHaveLength(13); expect(mod.list().filter(e => e.exam)).toHaveLength(6); });
describe.each(ids)('%s', id => {
  test('soluzione e alt: pass su 3 seed', async () => { for (const v of ['solution', 'alt']) for (const seed of [11, 22, 33]) expect((await grade(id, v, seed)).outcome).toBe('pass'); });
  test('scheletro compila e fallisce', async () => { expect((await mod.grade(id, skeletonOf(id))).outcome).toBe('fail'); });
  test('ogni variante broken fallisce su 3 seed', async () => { for (const b of brokenOf(id)) for (const seed of [11, 22, 33]) expect((await grade(id, b, seed)).outcome).toBe('fail'); });
  test('scheletro senza una chiamata Traccia.evento → fail con messaggio dedicato', async () => { /* rimuove la prima riga Traccia.evento dalla soluzione */ });
});
test.runIf(process.env.SO_SLOW)('100 esecuzioni senza falsi negativi', () => { expect(spawnSync('node', ['scripts/verify-monitors.ts', '--runs', '100']).status).toBe(0); }, 3_600_000);
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run server/test/content/monitor.test.ts` → FAIL.
- [ ] **Step 3: Write the content** delle due tabelle, una cartella alla volta (eseguire il test dopo ognuna). Per m08 partire da `Soluzioni/Piscina.java` (sola lettura nel vault: copiarla e adattarla in `solution/`), eseguire il test e solo se fallisce correggerla, registrando ogni correzione di logica in `errata` e `content/ERRATA.md` (voce `## m08-piscina — Esercizi/Esami/Soluzioni/Piscina.java`).
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS; poi `SO_SLOW=1 npx vitest run server/test/content/monitor.test.ts` → PASS (stampa `id: 100/100` per ogni soluzione e alt).
- [ ] **Step 5: Commit** — `git add content server/test/content && git commit -m "contenuti: 13 monitor Java (6 d'esame) con harness, soluzioni ed errata"`

---

### Task 13: Quiz di teoria (banca, Leitner, API, UI, segnalazioni)

**Files:**
- Create: `shared/src/exam.ts`, `scripts/theory-sections.ts`, `server/src/theory/bank.ts`, `server/src/theory/leitner.ts`, `server/src/routes/theory.ts`, `scripts/list-flags.ts`, `web/src/components/QuestionCard.tsx`, `web/src/components/MonitorFollowUp.tsx`, `web/src/pages/TheoryPage.tsx`, `content/theory/cap07.json` (solo 3 domande di prova, completato nel Task 14)
- Modify: `server/src/store/db.ts` (tabelle `leitner`, `flags`), `server/src/app.ts`, `server/src/main.ts`, `web/src/api.ts`, `web/src/App.tsx`, `web/src/pages/CodeExercisePage.tsx` (per `kind === 'monitor'`, dopo il primo esito mostra `MonitorFollowUp`), `shared/src/api.ts`, `shared/src/index.ts`
- Test: `shared/test/exam.test.ts`, `server/test/theory/sections.test.ts`, `server/test/theory/leitner.test.ts`, `server/test/routes/theory.test.ts`, `web/test/TheoryPage.test.tsx`

**Interfaces:**
- Formato `content/theory/capNN.json` (schema zod `TheoryFileSchema`, esatto):
  ```json
  {
    "chapter": 7,
    "title": "Gestione della Memoria Virtuale",
    "note": "Sistemi Operativi/Teoria/07 - Gestione della Memoria Virtuale.md",
    "questions": [
      {
        "id": "c07-q001",
        "type": "mcq",
        "sezione": "7.5.3",
        "origine": "autoverifica",
        "stem": "Che cosa afferma l'anomalia di Belady?",
        "options": ["…", "…", "…", "…"],
        "correct": [1],
        "spiegazione": "…"
      }
    ]
  }
  ```
  Vincoli: `id` = `cNN-qNNN` unico (`xNN-qNNN` nell'insieme extra); `type` ∈ `mcq` | `tf`; `mcq` → 4 opzioni distinte, `correct` 1–3 indici distinti in 0..3; `tf` → `options` = `["Vero","Falso"]`, `correct` = `[0]` o `[1]`; `origine` ∈ `sezione` | `autoverifica` | `simulazione` | `esame`; `sezione` = numero di una sezione numerata della nota (es. `7.5.3`) oppure `approfondimenti` (oppure `extra` nell'insieme extra); `spiegazione` ≥ 20 caratteri.
  Campi opzionali per domanda: `topic` ∈ id di `EXAM_TOPICS` (argomento d'esame; deve avere lo stesso `chapter` del file); `monitor` = id di un esercizio monitor (domanda di coda su deadlock/posticipazione indefinita, solo in `cap10.json`, sempre `type: 'mcq'`). Campo opzionale di file: `extra: true` (insieme "Extra (non nel PDF)", file `content/theory/extra.json`: `chapter` = capitolo a cui si attribuiscono i progressi, `title` libero, `note` = nota più vicina per il link, tutte le domande con `sezione: 'extra'`, `topic` obbligatorio e con `extra: true` in `EXAM_TOPICS`).
- Produces:
  ```ts
  // shared/src/api.ts (aggiunte)
  export interface TheoryQuestionView { id: string; chapter: number; type: 'mcq' | 'tf'; sezione: string; stem: string; options: string[]; multiple: boolean; extra: boolean; topic?: ExamTopicId; monitor?: string }
  export interface TheoryAnswerResult { questionId: string; correct: boolean; correctIndices: number[]; spiegazione: string; sezione: string; link: string; box: number }
  // shared/src/exam.ts
  export type ExamTopicId = 'lamport-peterson' | 'deadlock' | 'posticipazione' | 'interrupt' | 'posix' | 'primitive-me' | 'modelli-thread' | 'stati-thread' | 'frammentazione' | 'scheduler' | 'linking' | 'hard-soft-link' | 'inode';
  export interface ExamTopic { id: ExamTopicId; label: string; chapter: number; extra: boolean }
  export const EXAM_TOPICS: readonly ExamTopic[];
  // capitoli: lamport-peterson 9, deadlock 10, posticipazione 10, interrupt 2, posix 4, primitive-me 9 (proprietà delle primitive di ME e disabilitazione degli interrupt),
  // modelli-thread 4, stati-thread 4, frammentazione 5, scheduler 13 (obiettivi + algoritmi preemptive), linking 2, hard-soft-link 8 (extra), inode 8 (extra)
  // scripts/theory-sections.ts
  export interface NoteSection { sezione: string; title: string; text: string }
  export function extractSections(markdown: string): NoteSection[];     // heading "## 7.5" / "### 7.5.3 Titolo"; "Approfondimenti (non nel PDF)" → sezione "approfondimenti"
  export function extractAutoverifica(markdown: string): string[];      // voci numerate sotto "## Autoverifica"
  // server/src/theory/bank.ts
  export interface TheoryQuestion extends Omit<TheoryQuestionView, 'chapter' | 'multiple'> { origine: 'sezione' | 'autoverifica' | 'simulazione' | 'esame'; correct: number[]; spiegazione: string }
  export interface TheoryBank {
    chapters(): { chapter: number; title: string; count: number }[];   // solo file non extra; count esclude le domande di coda dei monitor
    byChapter(n: number): TheoryQuestion[];                            // esclude extra e domande di coda dei monitor
    extraSets(): { key: string; chapter: number; title: string; count: number }[]; // key = nome del file senza .json (es. 'extra')
    byExtra(key: string): TheoryQuestion[];
    byTopic(topic: ExamTopicId): (TheoryQuestion & { chapter: number })[];   // anche extra; mai domande di coda
    byMonitor(monitorId: string): (TheoryQuestion & { chapter: number })[];
    get(id: string): (TheoryQuestion & { chapter: number; note: string }) | null;
  }
  export function loadTheoryBank(dir: string): TheoryBank;
  // server/src/theory/leitner.ts
  export interface LeitnerState { box: 1 | 2 | 3 | 4 | 5; lastReview: string }
  export const INTERVAL_DAYS = [0, 1, 3, 7, 14] as const;               // box 1..5
  export function nextState(prev: LeitnerState | null, correct: boolean, now: string): LeitnerState; // corretto: min(5, box+1) (nuova → 2); errato: 1
  export function isDue(s: LeitnerState, now: string): boolean;
  export function selectQuiz(ids: string[], states: Map<string, LeitnerState>, now: string, size: number): string[];
  // store (aggiunte a ProgressStore)
  getBox(questionId: string): LeitnerState | null; setBox(questionId: string, s: LeitnerState): void; allBoxes(): Map<string, LeitnerState>;
  addFlag(questionId: string, reason: string): void; listFlags(): { questionId: string; reason: string; at: string }[];
  ```
  `selectQuiz` ordina: (1) dovute in box 1 per `lastReview` crescente; (2) mai viste, nell'ordine del file; (3) altre dovute per box crescente; (4) non dovute per scadenza più vicina; prende le prime `size`.
  Route: `GET /api/theory/chapters` → `{ chapters, extraSets }`; `GET /api/theory/quiz?chapter=N&size=10` oppure `?set=<key>` oppure `?monitor=<id>` (tutte le domande di coda, senza `selectQuiz`) → `TheoryQuestionView[]`; `POST /api/theory/answer` `{ questionId, selected: number[] }` → `TheoryAnswerResult` (corretta se l'insieme selezionato = `correct`), aggiorna Leitner e registra `Attempt { kind: 'theory', exerciseId: questionId, chapter }`; `POST /api/theory/flag` `{ questionId, reason }` (reason 1–500 caratteri) → 201.
  UI `TheoryPage`: elenco capitoli con numero di domande e % corrette, poi gli insiemi extra con badge "Extra (non nel PDF)"; quiz una domanda alla volta (`QuestionCard`: checkbox se `multiple`, radio altrimenti), "Conferma" → esito, spiegazione, "Sezione 7.5.3" con link alla nota (per le extra: "Extra (non nel PDF)"), pulsante "Segnala" (campo motivo) e "Avanti". `MonitorFollowUp({ monitorId })`: titolo "Deadlock e posticipazione indefinita", le domande di `?monitor=<id>` con `QuestionCard`.

- [ ] **Step 1: Write the failing tests**

```ts
test('extractSections sulla nota 13', () => {
  const s = extractSections(readFileSync(VAULT + '/Teoria/13 - Scheduling del Processo.md', 'utf8')).map(x => x.sezione);
  expect(s).toContain('13.5.2'); expect(s).toContain('13.5.6'); expect(s).toContain('approfondimenti');
});
test('extractAutoverifica conta 12 voci nella nota 12', () => { expect(extractAutoverifica(note12)).toHaveLength(12); });
test('nextState', () => {
  expect(nextState(null, true, NOW)).toEqual({ box: 2, lastReview: NOW });
  expect(nextState({ box: 5, lastReview: OLD }, true, NOW).box).toBe(5);
  expect(nextState({ box: 4, lastReview: OLD }, false, NOW).box).toBe(1);
});
test('isDue: box 3 dovuta dopo 3 giorni', () => {
  expect(isDue({ box: 3, lastReview: '2026-12-14T09:00:00Z' }, '2026-12-17T09:00:00Z')).toBe(true);
  expect(isDue({ box: 3, lastReview: '2026-12-15T09:00:00Z' }, '2026-12-17T09:00:00Z')).toBe(false);
});
test('selectQuiz: prima gli errori, poi le nuove, poi le dovute', () => {
  const st = new Map([['a', { box: 1, lastReview: '2026-12-16T00:00:00Z' }], ['b', { box: 1, lastReview: '2026-12-15T00:00:00Z' }], ['c', { box: 2, lastReview: '2026-12-10T00:00:00Z' }], ['d', { box: 5, lastReview: '2026-12-16T00:00:00Z' }]]);
  expect(selectQuiz(['a', 'b', 'c', 'd', 'e'], st, '2026-12-17T00:00:00Z', 4)).toEqual(['b', 'a', 'e', 'c']);
});
test('POST /api/theory/answer: insieme esatto, aggiorna box e tentativi', async () => {
  const r = await answer('c07-q001', [1]); expect(r).toMatchObject({ correct: true, box: 2, sezione: '7.5.3' });
  expect((await answer('c07-q001', [1, 2])).correct).toBe(false);
  expect(store.listAttempts({ kind: 'theory' })).toHaveLength(2);
});
test('la vista quiz non contiene correct né spiegazione', async () => { const q = (await quiz(7))[0]; expect(q).not.toHaveProperty('correct'); expect(q).not.toHaveProperty('spiegazione'); });
test('flag salvato', async () => { await flag('c07-q001', 'opzione B ambigua'); expect(store.listFlags()[0].reason).toBe('opzione B ambigua'); });
test('EXAM_TOPICS: 13 argomenti, id unici, capitoli validi, 2 extra', () => {
  expect(EXAM_TOPICS).toHaveLength(13); expect(new Set(EXAM_TOPICS.map(t => t.id)).size).toBe(13);
  expect(EXAM_TOPICS.filter(t => t.extra).map(t => t.id).sort()).toEqual(['hard-soft-link', 'inode']);
});
// banca di test: cap07.json + cap10 con 1 domanda topic 'deadlock' e 2 di coda per 'm01-aeroporto' + extra.json con 1 domanda
test('domande di coda: escluse dal capitolo, servite per monitor', async () => {
  expect(bank.byChapter(10).some(q => q.monitor)).toBe(false);
  expect((await quizMonitor('m01-aeroporto')).map(q => q.monitor)).toEqual(['m01-aeroporto', 'm01-aeroporto']);
});
test('insieme extra: separato, attribuito al suo capitolo, marcato extra', async () => {
  expect(bank.extraSets()).toEqual([{ key: 'extra', chapter: 8, title: expect.any(String), count: 1 }]);
  expect((await quizSet('extra'))[0].extra).toBe(true);
  expect(bank.byTopic('inode')).toHaveLength(1);
});
test('schema: topic di un altro capitolo → errore con percorso del file', () => { /* cap07 con topic 'deadlock' → loadTheoryBank lancia, messaggio contiene cap07.json */ });
// web
test('TheoryPage: risponde, vede la spiegazione, segnala', async () => { /* fetch mockato; click opzione, "Conferma", testo spiegazione, "Segnala" → POST /api/theory/flag */ });
test('CodeExercisePage monitor: dopo la correzione compaiono le domande di coda', async () => { /* fetch mockato; "Esegui e correggi" → testo "Deadlock e posticipazione indefinita" e le opzioni */ });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run shared/test/exam.test.ts server/test/theory server/test/routes/theory.test.ts web/test/TheoryPage.test.tsx web/test/CodeExercisePage.test.tsx` → FAIL.
- [ ] **Step 3: Implement** con le firme sopra; `scripts/list-flags.ts` stampa `questionId<TAB>at<TAB>reason` da `data/progress.sqlite`.
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "teoria: banca domande, Leitner a 5 scatole, quiz e segnalazioni"`

---

### Task 14: Contenuti — domande di teoria (13 capitoli, argomenti d'esame, extra, domande di coda dei monitor)

**Files:**
- Create/Modify: `content/theory/cap01.json` … `content/theory/cap13.json`, `content/theory/extra.json`
- Test: `server/test/content/theory.test.ts`

**Interfaces:**
- Consumes: `TheoryFileSchema`, `loadTheoryBank` (Task 13), `extractSections`, `extractAutoverifica`, `EXAM_TOPICS` (Task 13); id dei monitor da `createMonitorModule(...).list()` (Task 11–12).

Procedura (in sessione, senza API key): per ogni capitolo un subagent legge per intero `Teoria/NN - <titolo>.md` (e, per il cap. 13, anche il Quesito 3 di `Esercizi/Simulazione Prova Finale.md`; per il cap. 3 anche `Laboratorio/Programmazione dei Processi in C.md` §11 Autoverifica) e scrive `capNN.json`:
- ≥ 15 domande per capitolo; ≤ 30% `tf`; ≥ 6 con `origine: "autoverifica"` (conversione delle voci di Autoverifica in scelta multipla con distrattori plausibili tratti da concetti vicini della stessa nota, es. FIFO vs LRU, `wait` vs `waitpid`); cap. 13: ≥ 3 con `origine: "simulazione"` (preemption sì/no, code multilivello).
- Ogni domanda copre una sezione diversa finché ce ne sono (copertura: ≥ 70% delle sezioni numerate della nota hanno almeno una domanda).
- Nessun contenuto non presente nella nota: la `spiegazione` parafrasa la nota e cita la sezione; se la nota è errata o ambigua, la domanda non si scrive e il punto va in `content/ERRATA.md` (voce `## teoria capNN — § <sezione>`).
- Il revisore del task rilegge a campione 3 domande per capitolo contro la nota.

**Peso degli argomenti d'esame.** Per ogni argomento non extra di `EXAM_TOPICS` almeno **8 `mcq`** con `topic` = id, nel file del suo capitolo, ancorate alle sezioni della nota che trattano l'argomento (trovarle con `grep` nella nota: es. Lamport e Peterson e la disabilitazione degli interrupt sono nella 09, frammentazione esterna nella 05, linking e interrupt nella 02, POSIX e stati/modelli dei thread nella 04). Le tracce d'esame (`Esercizi/Esami/`, nota `Esercizi/Esami Passati.md`) suggeriscono il taglio delle domande (es. "quali limiti di Peterson supera Lamport", "4 condizioni + banchiere", "vantaggi dei thread a livello kernel", "come limitare la frammentazione esterna senza allocazione non contigua", "almeno 2 algoritmi preemptive"); queste hanno `origine: "esame"`, ma il contenuto resta quello della nota. Le domande d'argomento contano nei ≥ 15 del capitolo.

**Domande di coda dei monitor.** In `cap10.json`, per **ognuno dei 13 monitor** 2–3 `mcq` con `monitor` = id e `origine: "esame"`, ambientate nello scenario del monitor (es. Piscina: "un abbonato in attesa e corsie piene di occasionali: quale politica porta a posticipazione indefinita degli occasionali?"; Autonoleggio con riconsegna: "clienti che tengono lo sportello mentre attendono un veicolo: quale condizione di Coffman si verifica?"), con `sezione` del cap. 10 (definizioni di deadlock e posticipazione indefinita, condizioni necessarie, prevenzione, aging). Non contano nei ≥ 15 del capitolo né nella copertura.

**Insieme "Extra (non nel PDF)"** — `content/theory/extra.json`: `{ "chapter": 8, "title": "Extra (non nel PDF): link e i-node", "note": "Sistemi Operativi/Teoria/08 - Linux.md", "extra": true, "questions": [...] }`, ≥ 8 `mcq` con `topic: "hard-soft-link"` (motivazioni dei link, differenze hard/soft, link a directory e tra file system, link pendenti, conteggio dei link) e ≥ 8 con `topic: "inode"` (struttura, metadati contenuti e non contenuti — il nome no —, puntatori diretti/indiretti, rapporto con le directory e con gli hard link). Contenuto non presente nelle note: unica eccezione dichiarata dal design; ogni `spiegazione` inizia con "Extra (non nel PDF)." e cita la fonte (`ln(1)` installata; `inode(7)`, `symlink(7)`, `link(2)`, `stat(2)` del progetto man-pages); id `x08-qNNN`, `sezione: "extra"`, `origine: "esame"`. Il revisore verifica tutte le domande extra contro le fonti citate.

- [ ] **Step 1: Write the failing test**

```ts
describe.each(range(1, 13))('capitolo %i', n => {
  const f = TheoryFileSchema.parse(readJson(`content/theory/cap${pad(n)}.json`));
  const note = readFileSync(join(VAULT, f.note.replace('Sistemi Operativi/', '')), 'utf8');
  const sezioni = new Set(extractSections(note).map(s => s.sezione));
  const proprie = f.questions.filter(q => !q.monitor); // le domande di coda dei monitor non contano
  test('≥ 15 domande, ≤ 30% vero/falso', () => { expect(proprie.length).toBeGreaterThanOrEqual(15); expect(proprie.filter(q => q.type === 'tf').length / proprie.length).toBeLessThanOrEqual(0.3); });
  test('sezioni esistenti nella nota', () => { for (const q of f.questions) expect(sezioni.has(q.sezione)).toBe(true); });
  test('≥ 6 da Autoverifica', () => { expect(f.questions.filter(q => q.origine === 'autoverifica').length).toBeGreaterThanOrEqual(6); });
  test('copertura ≥ 70% delle sezioni numerate', () => { /* sezioni numerate con ≥ 1 domanda / sezioni numerate ≥ 0.7 */ });
  test('chapter, title e note coerenti con CHAPTERS', () => { expect(f).toMatchObject({ chapter: n, title: chapterTitle(n) }); });
});
test('id unici in tutta la banca', () => { /* ... */ });
test.each(EXAM_TOPICS.filter(t => !t.extra).map(t => t.id))('argomento d\'esame %s: ≥ 8 mcq nel suo capitolo', id => {
  const t = EXAM_TOPICS.find(x => x.id === id)!;
  expect(bank.byTopic(id).filter(q => q.type === 'mcq' && q.chapter === t.chapter).length).toBeGreaterThanOrEqual(8);
});
test('domande di coda: 2–3 mcq per ognuno dei 13 monitor, solo nel cap. 10', () => {
  for (const m of monitorIds) { const qs = bank.byMonitor(m); expect(qs.length).toBeGreaterThanOrEqual(2); expect(qs.length).toBeLessThanOrEqual(3); expect(qs.every(q => q.chapter === 10 && q.type === 'mcq')).toBe(true); }
});
test('extra: ≥ 8 mcq per hard-soft-link e per inode, tutte marcate', () => {
  const xs = bank.byExtra('extra');
  for (const t of ['hard-soft-link', 'inode']) expect(xs.filter(q => q.topic === t && q.type === 'mcq').length).toBeGreaterThanOrEqual(8);
  for (const q of xs) { expect(q.extra).toBe(true); expect(q.sezione).toBe('extra'); expect(q.spiegazione.startsWith('Extra (non nel PDF).')).toBe(true); }
});
test('cap13 ha ≥ 3 domande dalla simulazione', () => { /* ... */ });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run server/test/content/theory.test.ts` → FAIL (file mancanti).
- [ ] **Step 3: Generate i 13 file e `extra.json`** con la procedura sopra (un subagent per capitolo, uno per l'insieme extra e uno per le domande di coda dei monitor, che legge le 13 tracce in `content/monitor/*/trace.md`; si può procedere in parallelo, cap. 10 e domande di coda nello stesso file: unire alla fine).
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS (≥ 195 domande di capitolo, ≥ 26 di coda, ≥ 16 extra).
- [ ] **Step 5: Commit** — `git add content/theory content/ERRATA.md server/test/content && git commit -m "contenuti: domande di teoria per i 13 capitoli, argomenti d'esame, extra e domande di coda dei monitor"`

---

### Task 15: Simulazione d'esame (tre modalità: itinere, finale, completo)

**Files:**
- Create: `server/src/simulation/compose.ts`, `server/src/simulation/report.ts`, `server/src/routes/simulation.ts`, `web/src/pages/SimulationPage.tsx`
- Modify: `shared/src/exam.ts` (`ExamMode`, `EXAM_MODES`), `server/src/store/db.ts` (tabella `simulations(id TEXT PRIMARY KEY, spec_json TEXT NOT NULL, submitted_at TEXT, report_json TEXT)`), `shared/src/api.ts`, `server/src/app.ts`, `web/src/api.ts`, `web/src/App.tsx`
- Test: `shared/test/exam.test.ts`, `server/test/simulation/compose.test.ts`, `server/test/simulation/report.test.ts`, `server/test/routes/simulation.test.ts`, `web/test/SimulationPage.test.tsx`

**Interfaces:**
- Consumes: moduli `script`/`program`/`monitor` (`CodeExerciseModule`, `ExerciseSummary.family`/`variant`), `TheoryBank` (`byTopic`, `byMonitor`), `EXAM_TOPICS` (Task 13), `ProgressStore`, `mulberry32`/`pick`/`shuffle` (Task 8), `QuestionCard` (Task 13), `GradeReportView` (Task 7).
- Produces:
  ```ts
  // shared/src/exam.ts (aggiunte)
  export type ExamMode = 'itinere' | 'finale' | 'completo';
  export type ProgramSlot = 'fork-pipe' | 'pthread-tf' | 'c-any';   // c-any = family 'fork-pipe' o 'pthread' (mai 'java-thread')
  export interface ExamModeSpec { mode: ExamMode; label: string; durationMin: number; script: boolean; monitor: boolean; programs: ProgramSlot[]; theoryBlocks: number; maxTopicChapter: number }
  export const THEORY_BLOCK_SIZE = 4;
  export const EXAM_MODES: Record<ExamMode, ExamModeSpec>;
  // itinere:  { label: 'Prova in itinere',  durationMin: 80,  script: false, monitor: false, programs: ['fork-pipe', 'pthread-tf'], theoryBlocks: 1, maxTopicChapter: 5 }
  // finale:   { label: 'Prova finale',      durationMin: 120, script: true,  monitor: true,  programs: [],                          theoryBlocks: 2, maxTopicChapter: 13 } (withC → + 'fork-pipe')
  // completo: { label: 'Compito completo',  durationMin: 150, script: true,  monitor: true,  programs: ['c-any'],                   theoryBlocks: 2, maxTopicChapter: 13 }
  // shared/src/api.ts
  export interface TheoryBlock { topic: ExamTopicId; questions: string[] }               // THEORY_BLOCK_SIZE id
  export interface SimulationSpec { id: string; seed: number; mode: ExamMode; startedAt: string; deadline: string; durationMin: number; script: string | null; programs: string[]; monitor: string | null; monitorFollowUp: string[]; theoryBlocks: TheoryBlock[] }
  export interface SimulationView { spec: SimulationSpec; script: CodeExerciseView | null; programs: CodeExerciseView[]; monitor: CodeExerciseView | null; monitorFollowUp: TheoryQuestionView[]; theory: { topic: ExamTopicId; label: string; questions: TheoryQuestionView[] }[] }
  export interface SimulationSubmission { code: { script?: string; programs: Record<string, string>; monitor?: string }; theory: Record<string, number[]> } // theory: blocchi + domande di coda
  export interface ChapterScore { chapter: number; title: string; passed: number; total: number }
  export interface SimulationReport { id: string; mode: ExamMode; late: boolean; code: { script: GradeReport | null; programs: GradeReport[]; monitor: GradeReport | null }; theory: TheoryAnswerResult[]; byChapter: ChapterScore[]; byKind: { kind: ExerciseKind; passed: number; total: number }[]; weak: { chapter: number; title: string; ratio: number; link: string }[] }
  // server
  export interface SimulationPool { scripts: ExerciseSummary[]; programs: ExerciseSummary[]; monitors: ExerciseSummary[]; theory: { id: string; chapter: number; topic?: ExamTopicId; monitor?: string }[] }
  export interface ComposeOptions { durationMin?: number; withC?: boolean }
  export function composeSimulation(seed: number, now: string, mode: ExamMode, pool: SimulationPool, opts?: ComposeOptions): SimulationSpec;
  export function buildReport(spec: SimulationSpec, code: SimulationReport['code'], theory: TheoryAnswerResult[], chapterOf: (kind: CodeKind, id: string) => number, theoryChapter: (qid: string) => number, submittedAt: string): SimulationReport;
  ```
  Composizione (tutto da `mulberry32(seed)` con `pick`/`shuffle`, nell'ordine: script, programmi, monitor, blocchi): script qualsiasi se `script`; per ogni slot di `programs` un esercizio distinto (`fork-pipe` → family `fork-pipe`; `pthread-tf` → family `pthread` con `variant: 'thread-function'`; `c-any` → family `fork-pipe` o `pthread`); monitor qualsiasi se `monitor`, con `monitorFollowUp` = tutte le domande del pool con `monitor` = quel monitor, in ordine di file; `theoryBlocks` argomenti **distinti** tra quelli di `EXAM_TOPICS` con `chapter ≤ maxTopicChapter` e almeno `THEORY_BLOCK_SIZE` domande non di coda nel pool, e per ciascuno `THEORY_BLOCK_SIZE` domande prese con `shuffle`. Pool insufficiente → `Error` con il motivo. `id` = `sim-<mode>-<seed>-<startedAt compatto>`. `durationMin` default `EXAM_MODES[mode].durationMin`, ammesso 10–240.
  Report: `late` = `submittedAt > deadline + 30 s`; `byChapter` include i capitoli delle domande (blocchi e di coda) e degli esercizi di codice presenti (un esercizio conta 1 su 1); `weak` = capitoli con `passed/total < 0.6`, ordinati per rapporto crescente, poi numero di capitolo.
  Route: `POST /api/simulations` `{ mode, durationMin?, seed?, withC? }` → `SimulationView` (spec salvata); 400 se `mode` manca o non è valido, se `durationMin` è fuori 10–240, se `withC` è dato con `mode !== 'finale'`. `GET /api/simulations/:id` → `SimulationView` o, se consegnata, `{ report }`; `POST /api/simulations/:id/submit` `SimulationSubmission` → `SimulationReport` (corregge i codici presenti in sequenza e tutte le domande, registra ogni tentativo con `simulationId`, NON aggiorna le scatole Leitner; codice mancante = sorgente vuoto; seconda consegna → 409).
  UI: schermata d'avvio con tre schede (etichetta, durata, composizione letta da `EXAM_MODES`), durata modificabile (precompilata con quella ufficiale), per "Prova finale" la casella "Includi un esercizio C fork/pipe (come al terzo appello 2026)"; timer `mm:ss` sempre visibile; schede solo per le parti presenti: Script / una per programma ("C — processi", "C — thread function", "C") / Monitor (editor e, sotto, "Deadlock e posticipazione indefinita" con le domande di coda in `QuestionCard` senza esito) / Teoria (un riquadro per blocco: "Domanda N — <label dell'argomento>" e le 4 domande); nessun esito durante la prova; codice e risposte salvati in `sessionStorage` chiave `sim:<id>`; consegna manuale (conferma) o automatica allo scadere; durante la correzione "Correzione in corso (fino a ~1 minuto)…"; report con tabelle per capitolo/tipo, `GradeReportView` per ogni codice, domande con spiegazione, "Da ripassare" con link alle note.

- [ ] **Step 1: Write the failing tests**

```ts
// pool di test: 3 script, fork-pipe ×3, pthread ×3 (di cui 2 thread-function), java-thread ×1, 2 monitor (2 domande di coda ciascuno), ≥ 4 domande per ogni argomento d'esame
test('EXAM_MODES: durate e composizioni ufficiali', () => {
  expect(Object.values(EXAM_MODES).map(m => [m.mode, m.durationMin])).toEqual([['itinere', 80], ['finale', 120], ['completo', 150]]);
});
test.each(['itinere', 'finale', 'completo'] as const)('%s: deterministica e con la durata ufficiale', mode => {
  const a = composeSimulation(42, NOW, mode, pool), b = composeSimulation(42, NOW, mode, pool);
  expect(a).toEqual(b);
  expect(Date.parse(a.deadline) - Date.parse(a.startedAt)).toBe(EXAM_MODES[mode].durationMin * 60_000);
  expect(new Set(a.theoryBlocks.map(b => b.topic)).size).toBe(EXAM_MODES[mode].theoryBlocks);
  for (const b of a.theoryBlocks) { expect(b.questions).toHaveLength(4); expect(b.questions.every(q => topicOf(q) === b.topic)).toBe(true); }
});
test('itinere: 1 fork-pipe + 1 thread function, argomenti dei capitoli 1–5, niente monitor né script', () => {
  const s = composeSimulation(7, NOW, 'itinere', pool);
  expect(s.programs.map(familyAndVariant)).toEqual(['fork-pipe', 'pthread/thread-function']);
  expect(s.monitor).toBeNull(); expect(s.script).toBeNull(); expect(s.monitorFollowUp).toEqual([]);
  expect(EXAM_TOPICS.find(t => t.id === s.theoryBlocks[0].topic)!.chapter).toBeLessThanOrEqual(5);
});
test('finale: monitor con le sue domande di coda + script; withC aggiunge un fork-pipe', () => {
  const s = composeSimulation(7, NOW, 'finale', pool);
  expect(s.programs).toEqual([]); expect(s.monitorFollowUp).toEqual(followUpsOf(s.monitor!));
  expect(composeSimulation(7, NOW, 'finale', pool, { withC: true }).programs.map(familyOf)).toEqual(['fork-pipe']);
});
test('completo: 1 programma C, mai java-thread, su 50 seed', () => {
  for (let seed = 0; seed < 50; seed++) { const s = composeSimulation(seed, NOW, 'completo', pool); expect(s.programs).toHaveLength(1); expect(familyOf(s.programs[0])).not.toBe('java-thread'); }
});
test('durata personalizzata', () => { const s = composeSimulation(1, NOW, 'finale', pool, { durationMin: 30 }); expect(s.durationMin).toBe(30); });
test('report: weak sotto 0.6 ordinati', () => {
  const r = buildReport(spec, { script: pass, programs: [fail], monitor: pass }, [ans('c07-q001', false), ans('c07-q002', false), ans('c03-q001', true)], chapterOf, thCh, spec.startedAt);
  expect(r.weak.map(w => w.chapter)).toEqual([7, 3]); // cap.7: 0/2, cap.3: 1/2 (domanda ok + program fallito)
  expect(r.late).toBe(false);
});
test('late se oltre deadline + 30 s', () => { expect(buildReport(spec, code, [], chapterOf, thCh, plusSeconds(spec.deadline, 31)).late).toBe(true); });
test('API completo: avvio, vista senza soluzioni, consegna, seconda consegna 409', async () => {
  const v = (await post('/api/simulations', { mode: 'completo', seed: 7 })).json();
  expect(v.theory.flatMap(b => b.questions)).toHaveLength(8); expect(v.monitorFollowUp).toHaveLength(2);
  expect(JSON.stringify(v)).not.toContain('"correct"'); expect(JSON.stringify(v)).not.toContain('"spiegazione"');
  const rep = (await post(`/api/simulations/${v.spec.id}/submit`, emptySubmission)).json();
  expect(rep.code.script.outcome).toBe('fail');
  expect(store.listAttempts().filter(a => a.simulationId === v.spec.id)).toHaveLength(13); // script + programma + monitor + 8 domande + 2 di coda
  expect((await post(`/api/simulations/${v.spec.id}/submit`, emptySubmission)).statusCode).toBe(409);
});
test('API itinere: 2 programmi, 4 domande, 6 tentativi', async () => { /* stesso schema: programs.length 2, script e monitor null, 6 tentativi */ });
test('400: mode mancante, durata fuori intervallo, withC fuori dalla prova finale', async () => {
  expect((await post('/api/simulations', {})).statusCode).toBe(400);
  expect((await post('/api/simulations', { mode: 'finale', durationMin: 5 })).statusCode).toBe(400);
  expect((await post('/api/simulations', { mode: 'itinere', withC: true })).statusCode).toBe(400);
});
// web (fake timers)
test('avvio: tre modalità con 80, 120, 150 minuti; itinere mostra le schede C e Teoria, non Monitor né Script', async () => { /* click "Prova in itinere" → tab "C — processi", "C — thread function", "Teoria"; nessuna tab "Monitor" */ });
test('allo scadere consegna automaticamente e mostra il report', async () => { /* vi.advanceTimersByTime(durata) → POST submit chiamato una volta; testo "Da ripassare" */ });
test('nessun esito visibile prima della consegna, nemmeno per le domande di coda', async () => { /* nessun testo "Superato"/"Non superato"/"Corretto" */ });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run shared/test/exam.test.ts server/test/simulation server/test/routes/simulation.test.ts web/test/SimulationPage.test.tsx` → FAIL.
- [ ] **Step 3: Implement** con le firme sopra.
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "simulazione d'esame: prova in itinere, prova finale, compito completo; timer, correzione alla consegna, report"`

---

### Task 16: Dashboard dei progressi

**Files:**
- Create: `server/src/progress/summary.ts`, `web/src/pages/DashboardPage.tsx`
- Modify: `server/src/routes/progress.ts` (`GET /api/progress/summary`), `shared/src/api.ts`, `web/src/api.ts`, `web/src/App.tsx` (home = dashboard)
- Test: `server/test/progress/summary.test.ts`, `web/test/DashboardPage.test.tsx`

**Interfaces:**
- Consumes: `ProgressStore.listAttempts`, `allBoxes` (Task 2, 13); `TheoryBank`; moduli esercizi (titoli); `CHAPTERS`, `obsidianLink`.
- Produces:
  ```ts
  export interface ProgressSummary {
    byChapter: { chapter: number; title: string; attempts: number; passed: number; passRate: number | null }[];          // 13 righe
    byKind: { kind: ExerciseKind; attempts: number; passed: number }[];
    mostFailed: { kind: CodeKind | 'numeric'; exerciseId: string; title: string; fails: number; attempts: number }[];      // max 5
    today: { chapter: number; title: string; priority: number; reason: string; link: string }[];                         // max 3
  }
  export function computeSummary(attempts: Attempt[], dueByChapter: Map<number, number>, titles: (kind: string, id: string) => string): ProgressSummary;
  ```
  Regole: `passRate = passed/attempts` (null se 0). `mostFailed`: esclusi i tentativi `theory`; raggruppati per (kind, id); solo `fails ≥ 1`; ordinati per `fails` desc, poi `fails/attempts` desc, poi id. `today`: per capitolo `priority = (attempts === 0 ? 0.5 : 1 − passRate degli ultimi 20 tentativi del capitolo) + min(0.5, 0.05 × domandeDovute)`, arrotondata a 2 decimali; si tengono `priority > 0`, ordine priority desc poi capitolo asc, prime 3; `reason` = `"Mai esercitato"` | `"Superato il X% degli ultimi tentativi"` + (se dovute > 0) `" · N domande da ripassare"`.

- [ ] **Step 1: Write the failing tests**

```ts
test('byChapter e mostFailed', () => {
  const at = [a('script', 's01', 12, 'fail'), a('script', 's01', 12, 'fail'), a('script', 's01', 12, 'pass'), a('monitor', 'm01-aeroporto', 11, 'fail'), a('theory', 'c07-q001', 7, 'fail')];
  const s = computeSummary(at, new Map(), title);
  expect(s.byChapter.find(c => c.chapter === 12)).toMatchObject({ attempts: 3, passed: 1, passRate: 1 / 3 });
  expect(s.mostFailed.map(m => [m.exerciseId, m.fails])).toEqual([['s01', 2], ['m01-aeroporto', 1]]);
});
test('today: priorità e motivazione', () => {
  const at = [a('theory', 'c07-q001', 7, 'fail'), a('theory', 'c07-q002', 7, 'pass'), ...allPassFor(3)];
  const s = computeSummary(at, new Map([[7, 4]]), title);
  expect(s.today[0]).toMatchObject({ chapter: 7, priority: 0.7, reason: 'Superato il 50% degli ultimi tentativi · 4 domande da ripassare' });
  expect(s.today[1]).toMatchObject({ chapter: 1, priority: 0.5, reason: 'Mai esercitato' });
  expect(s.today).toHaveLength(3);
});
test('GET /api/progress/summary', async () => { expect((await app.inject('/api/progress/summary')).json().byChapter).toHaveLength(13); });
// web
test('DashboardPage mostra percentuali e link "cosa ripassare oggi"', async () => { /* summary mockato → testo "33%" e link href obsidian://... */ });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run server/test/progress web/test/DashboardPage.test.tsx` → FAIL.
- [ ] **Step 3: Implement `computeSummary` e la route**; la pagina mostra una barra percentuale per capitolo (colori sobri, accessibili in chiaro/scuro), la tabella "Più sbagliati" con link all'esercizio, "Cosa ripassare oggi" con link `obsidian://`.
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "dashboard: progressi per capitolo, più sbagliati, cosa ripassare oggi"`

---

### Task 17: Numerici — scheduling

**Files:**
- Create: `shared/src/numeric/types.ts`, `shared/src/numeric/scheduling.ts`
- Test: `shared/test/scheduling.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // types.ts
  export type Difficulty = 1 | 2 | 3;
  export interface Step { text: string; table?: string[][] }
  export interface FieldResult { field: string; expected: string; actual: string; ok: boolean }
  export interface NumericModule<I, S, A> { id: 'scheduling' | 'paging' | 'banker' | 'placement' | 'translation'; chapter: number; generate(seed: number, d: Difficulty): I; solve(i: I): S & { steps: Step[] }; grade(i: I, answer: A): FieldResult[]; convention(i: I): string[] }
  // scheduling.ts
  export type SchedAlgo = 'FIFO' | 'RR' | 'SPF' | 'HRRN' | 'SRT' | 'MLFQ';
  export interface Proc { id: string; arrival: number; burst: number }
  export interface SchedInstance { algo: SchedAlgo; procs: Proc[]; quantum?: number; mlfqQuanta?: number[] }
  export interface ProcStats { completion: number; turnaround: number; waiting: number; response: number }
  export interface SchedSolution { timeline: (string | null)[]; perProc: Record<string, ProcStats>; avg: { turnaround: number; waiting: number; response: number } }
  export interface SchedAnswer { timeline: (string | null)[]; perProc: Record<string, Partial<ProcStats>>; avg: Partial<SchedSolution['avg']> }
  export function solveScheduling(i: SchedInstance): SchedSolution & { steps: Step[] };
  export const scheduling: NumericModule<SchedInstance, SchedSolution, SchedAnswer>;
  ```
  `timeline[t]` = id in esecuzione nell'unità `[t, t+1)`, `null` se CPU inattiva. Medie arrotondate a 2 decimali; `grade` confronta ogni cella (`timeline[t]`), ogni campo di ogni processo e le medie (tolleranza 0,01). `field` ha forma `timeline[3]`, `P2.waiting`, `avg.turnaround`.
  Convenzioni (restituite da `convention()` e mostrate nella traccia): RR — all'istante t i nuovi arrivi entrano in coda prima del processo interrotto in t; pareggi per arrivo poi per id; risposta = primo istante in CPU − arrivo; context switch a costo zero. MLFQ — n livelli con `mlfqQuanta[k]`; livelli 1..n−1 FIFO, ultimo livello RR con il suo quanto; nuovo processo nel livello 1; quanto esaurito → livello inferiore (nell'ultimo resta); priorità stretta; un arrivo in un livello superiore interrompe subito il processo in esecuzione, che torna in coda al **proprio** livello (senza declassamento) e al turno successivo riceve un quanto intero. HRRN: rapporto = (attesa + burst)/burst calcolato al momento della scelta.
  Generatore: d=1 → 3 processi, burst 1–5, arrivi 0–4; d=2 → 4 processi, burst 1–8, arrivi 0–8; d=3 → 5 processi, burst 1–10, arrivi 0–12; `quantum` 1–4; `mlfqQuanta` = `[1,2,4]` o `[2,4,8]`; id `P1..Pn` ordinati per arrivo; algoritmo scelto con `pick` se l'istanza lo richiede (parametro opzionale nel componente UI).

- [ ] **Step 1: Write the failing tests** (esempi risolti a mano; E1 = P1(0,5), P2(1,3), P3(2,1))

```ts
const tl = (s: string) => s.split('').map(c => c === '-' ? null : 'P' + c);
test('FIFO E1', () => { const s = solveScheduling({ algo: 'FIFO', procs: E1 });
  expect(s.timeline).toEqual(tl('111112223'));
  expect(s.perProc.P3).toEqual({ completion: 9, turnaround: 7, waiting: 6, response: 6 });
  expect(s.avg).toEqual({ turnaround: 6.33, waiting: 3.33, response: 3.33 }); });
test('RR q=2 E1: arrivo in t=2 entra prima del preempted', () => { const s = solveScheduling({ algo: 'RR', procs: E1, quantum: 2 });
  expect(s.timeline).toEqual(tl('112231121'));
  expect(s.perProc.P1).toEqual({ completion: 9, turnaround: 9, waiting: 4, response: 0 });
  expect(s.perProc.P2).toEqual({ completion: 8, turnaround: 7, waiting: 4, response: 1 });
  expect(s.perProc.P3).toEqual({ completion: 5, turnaround: 3, waiting: 2, response: 2 }); });
test('SPF E1', () => { expect(solveScheduling({ algo: 'SPF', procs: E1 }).timeline).toEqual(tl('111113222')); });
test('SRT E1', () => { const s = solveScheduling({ algo: 'SRT', procs: E1 });
  expect(s.timeline).toEqual(tl('123221111'));
  expect(s.perProc.P1).toEqual({ completion: 9, turnaround: 9, waiting: 4, response: 0 }); });
test('HRRN diverso da SPF: P1(0,8) P2(1,4) P3(7,2)', () => {
  const procs = [{ id: 'P1', arrival: 0, burst: 8 }, { id: 'P2', arrival: 1, burst: 4 }, { id: 'P3', arrival: 7, burst: 2 }];
  expect(solveScheduling({ algo: 'HRRN', procs }).timeline).toEqual(tl('11111111222233'));
  expect(solveScheduling({ algo: 'SPF', procs }).timeline).toEqual(tl('11111111332222')); });
test('MLFQ [1,2,4] E1', () => { const s = solveScheduling({ algo: 'MLFQ', procs: E1, mlfqQuanta: [1, 2, 4] });
  expect(s.timeline).toEqual(tl('123112211'));
  expect(s.perProc.P2).toEqual({ completion: 7, turnaround: 6, waiting: 3, response: 0 }); });
test('MLFQ: arrivo in livello alto interrompe senza declassare', () => {
  const s = solveScheduling({ algo: 'MLFQ', procs: [{ id: 'P1', arrival: 0, burst: 6 }, { id: 'P2', arrival: 3, burst: 1 }], mlfqQuanta: [2, 4] });
  expect(s.timeline).toEqual(tl('1112111')); expect(s.perProc.P1.completion).toBe(7); });
test('CPU inattiva', () => { expect(solveScheduling({ algo: 'FIFO', procs: [{ id: 'P1', arrival: 2, burst: 1 }] }).timeline).toEqual([null, null, 'P1']); });
test('grade campo per campo', () => {
  const i = { algo: 'FIFO', procs: E1 } as const, s = solveScheduling(i);
  const r = scheduling.grade(i, { ...s, timeline: tl('111112233') });
  expect(r.filter(f => !f.ok).map(f => f.field)).toEqual(['timeline[7]']);
});
test('generate deterministico e nei limiti; invarianti del risolutore su 200 seed', () => {
  expect(scheduling.generate(5, 2)).toEqual(scheduling.generate(5, 2));
  for (let seed = 0; seed < 200; seed++) for (const algo of ALGOS) {
    const i = { ...scheduling.generate(seed, 3), algo }, s = solveScheduling(i);
    for (const p of i.procs) expect(s.timeline.filter(x => x === p.id).length).toBe(p.burst);
    for (const p of i.procs) expect(s.timeline.slice(0, p.arrival)).not.toContain(p.id);
    if (['FIFO', 'SPF', 'HRRN'].includes(algo)) for (const p of i.procs) expect(isContiguous(s.timeline, p.id)).toBe(true);
  }
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run shared/test/scheduling.test.ts` → FAIL.
- [ ] **Step 3: Implement `solveScheduling` e il modulo `scheduling`** (simulazione a passi di 1 unità; `steps` = una riga per evento: arrivi, scelta, preemption, completamento, con lo stato delle code).
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "numerici: scheduling FIFO/RR/SPF/HRRN/SRT/MLFQ"`

---

### Task 18: Numerici — sostituzione delle pagine e Belady

**Files:**
- Create: `shared/src/numeric/paging.ts`
- Test: `shared/test/paging.test.ts`

**Interfaces:**
- Consumes: `NumericModule`, `Step`, `FieldResult` (Task 17); rng (Task 8).
- Produces:
  ```ts
  export type PagingAlgo = 'FIFO' | 'LRU' | 'LFU' | 'NUR' | 'SECOND_CHANCE' | 'CLOCK' | 'OPT';
  export interface PageRef { page: string; write?: boolean }
  export interface PagingInstance { algo: PagingAlgo; frames: number; refs: PageRef[]; nurResetEvery?: number }
  export interface PagingRow { ref: string; fault: boolean; evicted: string | null; frames: (string | null)[] }
  export interface PagingSolution { rows: PagingRow[]; faults: number }
  export interface PagingAnswer { rows: { fault?: boolean; frames?: (string | null)[] }[]; faults?: number }
  export function solvePaging(i: PagingInstance): PagingSolution & { steps: Step[] };
  export const paging: NumericModule<PagingInstance, PagingSolution, PagingAnswer>;
  export interface BeladyInstance { refs: string[]; small: number; large: number }
  export function generateBelady(seed: number): BeladyInstance; // cerca sequenze FIFO con fault(large) > fault(small), max 10000 tentativi, poi fallback alla sequenza classica
  export function gradeBelady(i: BeladyInstance, a: { faultsSmall: number; faultsLarge: number; anomaly: boolean }): FieldResult[];
  ```
  Convenzioni: `frames` per **slot fisso** (la pagina caricata va nello slot liberato; all'inizio slot 0,1,2…); pareggi (LFU, OPT, NUR) → si sceglie la pagina caricata da più tempo; LFU conta i riferimenti dal caricamento (azzerato all'espulsione); seconda chance e clock: bit di riferimento = 1 al caricamento e a ogni accesso; NUR: classi (R,M) in ordine (0,0) < (0,1) < (1,0) < (1,1), bit R azzerati dopo ogni `nurResetEvery` riferimenti; OPT: espelle la pagina usata più lontano nel futuro (mai più usata = infinito).

- [ ] **Step 1: Write the failing tests**

```ts
const R = (s: string) => s.split(' ').map(page => ({ page }));
const B = R('1 2 3 4 1 2 5 1 2 3 4 5');
test('FIFO esempio delle note (7.5.2): A B C A D A, 3 frame', () => {
  const s = solvePaging({ algo: 'FIFO', frames: 3, refs: R('A B C A D A') });
  expect(s.rows.map(r => r.fault)).toEqual([true, true, true, false, true, true]);
  expect(s.rows.map(r => r.evicted)).toEqual([null, null, null, null, 'A', 'B']); expect(s.faults).toBe(5);
});
test('Belady FIFO: 9 con 3 frame, 10 con 4 (7.5.3)', () => {
  expect(solvePaging({ algo: 'FIFO', frames: 3, refs: B }).faults).toBe(9);
  expect(solvePaging({ algo: 'FIFO', frames: 4, refs: B }).faults).toBe(10);
});
test('LRU 3 frame su B: 10', () => { expect(solvePaging({ algo: 'LRU', frames: 3, refs: B }).faults).toBe(10); });
test('OPT 3 frame su B: 7, espulsioni', () => { const s = solvePaging({ algo: 'OPT', frames: 3, refs: B }); expect(s.faults).toBe(7); expect(s.rows.filter(r => r.evicted).map(r => r.evicted)).toEqual(['3', '4', '1', '2']); });
test('seconda chance e clock 3 frame su B: 9', () => { expect(solvePaging({ algo: 'SECOND_CHANCE', frames: 3, refs: B }).faults).toBe(9); expect(solvePaging({ algo: 'CLOCK', frames: 3, refs: B }).faults).toBe(9); });
test('LFU A B C A D A: espelle B', () => { const s = solvePaging({ algo: 'LFU', frames: 3, refs: R('A B C A D A') }); expect(s.rows[4].evicted).toBe('B'); expect(s.faults).toBe(4); });
test('NUR con e senza reset', () => {
  const refs = [{ page: 'A' }, { page: 'B', write: true }, { page: 'C' }, { page: 'A' }, { page: 'D' }];
  expect(solvePaging({ algo: 'NUR', frames: 3, refs }).rows[4].evicted).toBe('A');
  expect(solvePaging({ algo: 'NUR', frames: 3, refs, nurResetEvery: 3 }).rows[4].evicted).toBe('C');
});
test('slot fissi', () => { expect(solvePaging({ algo: 'FIFO', frames: 3, refs: R('A B C D') }).rows[3].frames).toEqual(['D', 'B', 'C']); });
test('Belady: generatore trova un\'anomalia vera', () => { for (let s = 0; s < 20; s++) { const i = generateBelady(s); expect(fifo(i.refs, i.large)).toBeGreaterThan(fifo(i.refs, i.small)); } });
test('grade: una cella sbagliata', () => { /* rows[2].frames con uno slot errato → solo 'rows[2].frames[1]' non ok */ });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run shared/test/paging.test.ts` → FAIL.
- [ ] **Step 3: Implement** con le firme sopra (generatore: d=1 → 3 frame, 10 riferimenti su 5 pagine; d=2 → 3–4 frame, 14 su 6; d=3 → 4 frame, 18 su 7; `write` casuale solo per NUR).
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "numerici: sostituzione delle pagine e anomalia di Belady"`

---

### Task 19: Numerici — banchiere

**Files:**
- Create: `shared/src/numeric/banker.ts`
- Test: `shared/test/banker.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface BankerSingle { mode: 'single'; t: number; procs: { id: string; max: number; loan: number }[]; request?: { proc: string; amount: number } }
  export interface BankerMulti { mode: 'multi'; available: number[]; max: number[][]; allocation: number[][]; request?: { proc: number; vector: number[] } }
  export type BankerInstance = BankerSingle | BankerMulti;
  export interface BankerSolution { available: number | number[]; claims: number[] | number[][]; safe: boolean; sequence: string[] | null; requestGranted?: boolean }
  export interface BankerAnswer { available?: number | number[]; claims?: number[] | number[][]; safe?: boolean; sequence?: string[]; requestGranted?: boolean }
  export function solveBanker(i: BankerInstance): BankerSolution & { steps: Step[] };
  export function isSafeSequence(i: BankerInstance, seq: string[]): boolean;
  export const banker: NumericModule<BankerInstance, BankerSolution, BankerAnswer>;
  ```
  `sequence` di riferimento = a ogni passo il processo idoneo con indice minore; `grade` accetta **qualunque** sequenza per cui `isSafeSequence` è vera. Richiesta: concessa solo se `amount ≤ claim`, `amount ≤ a` e lo stato risultante è safe. Multi: nomi processo `P0..Pn-1`. d=1,2 → single; d=3 → multi.

- [ ] **Step 1: Write the failing tests**

```ts
const SAFE: BankerSingle = { mode: 'single', t: 12, procs: [{ id: 'P1', max: 4, loan: 1 }, { id: 'P2', max: 6, loan: 4 }, { id: 'P3', max: 8, loan: 5 }] };
test('10.6.1 safe, a=2, sequenza P2,P1,P3', () => { expect(solveBanker(SAFE)).toMatchObject({ available: 2, claims: [3, 2, 3], safe: true, sequence: ['P2', 'P1', 'P3'] }); });
test('10.6.2 unsafe', () => { expect(solveBanker({ mode: 'single', t: 12, procs: [{ id: 'P1', max: 10, loan: 8 }, { id: 'P2', max: 5, loan: 2 }, { id: 'P3', max: 3, loan: 1 }] })).toMatchObject({ available: 1, safe: false, sequence: null }); });
test('10.6.3 la richiesta di 1 da P3 va negata', () => { expect(solveBanker({ ...SAFE, request: { proc: 'P3', amount: 1 } }).requestGranted).toBe(false); });
const M: BankerMulti = { mode: 'multi', available: [3, 3, 2], max: [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]], allocation: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]] };
test('multi-risorsa: safe con sequenza P1,P3,P0,P2,P4', () => { expect(solveBanker(M).sequence).toEqual(['P1', 'P3', 'P0', 'P2', 'P4']); });
test('qualunque sequenza sicura è accettata', () => {
  expect(isSafeSequence(M, ['P1', 'P3', 'P4', 'P2', 'P0'])).toBe(true);
  expect(isSafeSequence(M, ['P0', 'P1', 'P2', 'P3', 'P4'])).toBe(false);
  expect(banker.grade(M, { sequence: ['P1', 'P3', 'P4', 'P2', 'P0'], safe: true }).every(f => f.ok)).toBe(true);
});
test('richiesta multi: P1 chiede [1,0,2] → concessa', () => { expect(solveBanker({ ...M, request: { proc: 1, vector: [1, 0, 2] } }).requestGranted).toBe(true); });
test('generatore: istanze valide (loan ≤ max ≤ t)', () => { /* 100 seed */ });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run shared/test/banker.test.ts` → FAIL.
- [ ] **Step 3: Implement** con le firme sopra.
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "numerici: algoritmo del banchiere"`

---

### Task 20: Numerici — posizionamento in memoria e traduzione degli indirizzi

**Files:**
- Create: `shared/src/numeric/placement.ts`, `shared/src/numeric/translation.ts`
- Test: `shared/test/placement.test.ts`, `shared/test/translation.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // placement.ts
  export type Fit = 'first' | 'best' | 'worst' | 'next';
  export interface PlacementInstance { strategy: Fit; holes: number[]; requests: number[] }
  export interface PlacementSolution { assignments: (number | null)[]; holesAfter: number[] }
  export function solvePlacement(i: PlacementInstance): PlacementSolution & { steps: Step[] };
  export const placement: NumericModule<PlacementInstance, PlacementSolution, Partial<PlacementSolution>>;
  // translation.ts
  export type TranslationInstance =
    | { kind: 'paging'; pageSize: number; addressBits: number; pageTable: (number | null)[]; address: number }
    | { kind: 'segmentation'; segments: { base: number; limit: number }[]; s: number; d: number }
    | { kind: 'segpaging'; pageSize: number; segments: { pageTable: (number | null)[] }[]; s: number; p: number; d: number };
  export interface TranslationSolution { offsetBits?: number; pageBits?: number; p?: number; d?: number; frame?: number | null; real: number | 'page fault' | 'violazione' }
  export function solveTranslation(i: TranslationInstance): TranslationSolution & { steps: Step[] };
  export const translation: NumericModule<TranslationInstance, TranslationSolution, Partial<TranslationSolution>>;
  ```
  Convenzioni: le partizioni restano nello stesso indice dopo l'allocazione (dimensione residua, anche 0); pareggi best/worst → indice minore; next-fit riparte dal buco dell'ultima allocazione (incluso) e fa il giro; richiesta che non entra → `null` e non sposta il puntatore. Segmentazione: `d ≥ limit` → `'violazione'`. Pagina con `null` → `'page fault'`.

- [ ] **Step 1: Write the failing tests**

```ts
const H = [100, 500, 200, 300, 600], Q = [212, 417, 112, 426];
test.each([
  ['first', [1, 4, 1, null]], ['best', [3, 1, 2, 4]], ['worst', [4, 1, 4, null]], ['next', [1, 4, 4, null]],
] as const)('%s-fit', (strategy, exp) => { expect(solvePlacement({ strategy, holes: H, requests: Q }).assignments).toEqual(exp); });
test('holesAfter best-fit', () => { expect(solvePlacement({ strategy: 'best', holes: H, requests: Q }).holesAfter).toEqual([100, 83, 88, 88, 174]); });
test('paginazione: 1024 B, 16 bit, v=5000', () => {
  const pt = Array(64).fill(null); pt[4] = 7;
  expect(solveTranslation({ kind: 'paging', pageSize: 1024, addressBits: 16, pageTable: pt, address: 5000 })).toMatchObject({ offsetBits: 10, pageBits: 6, p: 4, d: 904, frame: 7, real: 8072 });
});
test('paginazione: page fault', () => { /* pageTable[4] = null → real 'page fault' */ });
test('segmentazione: somma base + d, violazione oltre il limite', () => {
  const segments = [{ base: 0, limit: 100 }, { base: 2000, limit: 500 }];
  expect(solveTranslation({ kind: 'segmentation', segments, s: 1, d: 120 }).real).toBe(2120);
  expect(solveTranslation({ kind: 'segmentation', segments, s: 1, d: 600 }).real).toBe('violazione');
});
test('segmentazione+paginazione: (0,1,10) con pagine da 256', () => { expect(solveTranslation({ kind: 'segpaging', pageSize: 256, segments: [{ pageTable: [3, 9] }], s: 0, p: 1, d: 10 }).real).toBe(2314); });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run shared/test/placement.test.ts shared/test/translation.test.ts` → FAIL.
- [ ] **Step 3: Implement** con le firme sopra (generatori: pageSize potenza di 2 tra 256 e 4096; addressBits 12–20; 4–6 buchi e 3–5 richieste).
- [ ] **Step 4: Run to verify pass** — stesso comando → PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "numerici: posizionamento in memoria e traduzione degli indirizzi"`

---

### Task 21: UI numerici e scheduling nella simulazione

**Files:**
- Create: `web/src/pages/numeric/NumericPage.tsx`, `web/src/pages/numeric/SchedulingForm.tsx`, `web/src/pages/numeric/PagingForm.tsx`, `web/src/pages/numeric/BankerForm.tsx`, `web/src/pages/numeric/PlacementForm.tsx`, `web/src/pages/numeric/TranslationForm.tsx`, `web/src/pages/numeric/StepsView.tsx`
- Modify: `web/src/App.tsx` (rotte `/numerici`, `/numerici/:modulo`), `shared/src/api.ts`, `server/src/simulation/compose.ts`, `server/src/simulation/report.ts`, `server/src/routes/simulation.ts`, `web/src/pages/SimulationPage.tsx`
- Test: `web/test/numeric.test.tsx`, `server/test/simulation/compose.test.ts`, `server/test/simulation/report.test.ts`, `server/test/routes/simulation.test.ts`

**Interfaces:**
- Consumes: i 5 `NumericModule` (Task 17–20); `api.postAttempt` (Task 7); simulazione (Task 15).
- Produces:
  ```ts
  export interface NumericFormProps<I, A> { instance: I; onSubmit(a: A): void; results: FieldResult[] | null }
  export function NumericPage(p: { module: 'scheduling' | 'paging' | 'banker' | 'placement' | 'translation' }): JSX.Element;
  // shared/src/api.ts (aggiunte opzionali, retrocompatibili)
  SimulationSpec.scheduling?: { seed: number; algo: SchedAlgo };
  SimulationSubmission.scheduling?: SchedAnswer;
  SimulationReport.scheduling?: FieldResult[];
  ComposeOptions.withScheduling?: boolean;   // ammesso solo per 'finale' e 'completo' (route: 400 con 'itinere')
  ```
  Lo scheduling numerico non compare negli esami reali: è presente **solo** con `withScheduling: true`. I test API del Task 15 (13 tentativi in `completo`, 6 in `itinere`) restano invariati; con `withScheduling` i tentativi sono uno in più (lo scheduling viene registrato come tentativo `numeric` anche con risposta vuota).
  `NumericPage`: seed visibile e modificabile, difficoltà 1–3, selettore dell'algoritmo/variante, "Nuovo esercizio", convenzioni in evidenza sopra il form, "Correggi" colora ogni campo (ok/errato con atteso al passaggio del mouse), "Soluzione passo passo" (`StepsView`, tabelle). A ogni correzione `postAttempt({ kind: 'numeric', exerciseId: '<modulo>:<algo>', chapter: module.chapter, outcome: tutti ok ? 'pass' : 'fail', durationMs, simulationId: null })`. Capitoli: scheduling 13, paging 7, banker 10, placement 5, translation 6. Il Gantt è una griglia di celle (una per unità di tempo) con un `<select>` per cella (id processo o "–").
  Simulazione: con `opts.withScheduling`, `composeSimulation` aggiunge — dopo tutte le estrazioni del Task 15, così le altre parti non cambiano a parità di seed — `scheduling: { seed: <da rng>, algo: pick(['FIFO','RR','SPF','HRRN','SRT','MLFQ']) }` (difficoltà 2); `buildReport` conta lo scheduling come 1 punto del capitolo 13 (`pass` se tutti i campi ok) e in `byKind` come `numeric`; la UI d'avvio aggiunge per "Prova finale" e "Compito completo" la casella "Aggiungi un esercizio di scheduling (non presente negli esami reali)" e, se scelto, la scheda "Scheduling" con `SchedulingForm` senza esiti fino alla consegna.

- [ ] **Step 1: Write the failing tests**

```tsx
test('scheduling: compilando la soluzione esatta tutti i campi sono ok e parte postAttempt', async () => {
  render(<NumericPage module="scheduling" />);
  fillWith(solveScheduling(currentInstance()));        // helper che compila i <select> e gli input
  fireEvent.click(screen.getByRole('button', { name: 'Correggi' }));
  expect(screen.queryAllByTestId('field-wrong')).toHaveLength(0);
  expect(fetchMock).toHaveBeenCalledWith('/api/attempts', expect.objectContaining({ method: 'POST' }));
});
test('una cella sbagliata è evidenziata', async () => { /* cambia timeline[0] → 1 elemento field-wrong */ });
test('le convenzioni RR sono mostrate', () => { /* testo "il nuovo arrivato entra in coda prima del processo appena interrotto" */ });
test.each(['paging', 'banker', 'placement', 'translation'])('%s: rendering e correzione', async m => { /* soluzione esatta → 0 field-wrong */ });
// server
test('scheduling solo su richiesta, deterministico, senza alterare il resto', () => {
  expect(composeSimulation(42, NOW, 'completo', pool).scheduling).toBeUndefined();
  const a = composeSimulation(42, NOW, 'completo', pool, { withScheduling: true });
  expect(a.scheduling).toEqual(composeSimulation(42, NOW, 'completo', pool, { withScheduling: true }).scheduling);
  expect({ ...a, scheduling: undefined }).toEqual({ ...composeSimulation(42, NOW, 'completo', pool), scheduling: undefined });
});
test('withScheduling con itinere → 400', async () => { expect((await post('/api/simulations', { mode: 'itinere', withScheduling: true })).statusCode).toBe(400); });
test('con withScheduling i tentativi della simulazione completo sono 14', async () => { /* come il test API del Task 15 */ });
test('report: scheduling sbagliato pesa sul capitolo 13', () => { /* byChapter cap.13 passed 0 total 1 */ });
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run web/test/numeric.test.tsx server/test/simulation` → FAIL.
- [ ] **Step 3: Implement** i componenti e le modifiche alla simulazione con le firme sopra.
- [ ] **Step 4: Run to verify pass** — `npx vitest run && npm run typecheck` → tutta la suite PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "numerici: UI con correzione campo per campo; scheduling nella simulazione"`

---

### Task 22: Suggerimenti graduali, promemoria di sintassi, soluzione vista

**Ordine di esecuzione:** dopo il Task 16 e prima del Task 17.

**Files:**
- Create: `content/promemoria/{bash,grep-awk,c-processi,c-pthread,java-monitor}.md`, `web/src/components/HintPanel.tsx`, `web/src/components/CheatSheet.tsx`, `server/src/routes/promemoria.ts`
- Modify: tutti gli `content/{scripts,program,monitor}/*/exercise.json` (campo `hints`), gli schemi/moduli server dei tre tipi, `shared/src/api.ts`, `server/src/store/db.ts`, le route degli esercizi, `server/src/app.ts`, `web/src/api.ts`, `web/src/pages/CodeExercisePage.tsx`
- Test: `server/test/content/hints.test.ts`, `server/test/routes/hints.test.ts`, `web/test/HintPanel.test.tsx`, `web/test/CodeExercisePage.test.tsx`

**Interfaces:**
- `exercise.json`: `hints: [string, string, string]` = (1) idea risolutiva, (2) struttura/passi, (3) costrutto chiave con un frammento di al più 3 righe; mai la soluzione intera.
- `CodeExerciseView.hintCount: number` (mai i testi). `GET /api/exercises/:kind/:id/hints/:n` (n = 1..3) → `{ n, text }`; 404 fuori intervallo.
- Store: tabella `help(kind TEXT, exercise_id TEXT, what TEXT CHECK(what IN ('hint','solution')), at TEXT)`; `addHelp(kind, id, what, at)`, `listHelp(): { kind: CodeKind; exerciseId: string; what: 'hint' | 'solution'; at: string }[]`. La route della soluzione registra `solution`, quella dei suggerimenti `hint`.
- `Attempt` e la tabella `attempts` NON cambiano: "risolto da solo" si deriva confrontando le date (Task 23).
- `GET /api/promemoria/:key` → `{ title, markdown }`; chiave non in elenco → 404 (mai un path dal client).
- UI: "Suggerimento 1 di 3" → il successivo compare solo dopo il precedente; pannello "Promemoria" richiudibile, scelto dal tipo (script → bash + grep-awk; c → c-processi o c-pthread per `family`; java → java-monitor); pulsante "Ricomincia da capo" (ripristina lo scheletro, con conferma). Nella simulazione niente suggerimenti, promemoria o soluzioni.
- I promemoria sono schede di sintassi d'esame (firme, opzioni, scheletri minimi, errori tipici), basate sulle note del vault, con la sezione citata.

- [ ] Test: ogni esercizio ha 3 hint distinti di 15–400 caratteri, nessuno contiene più di 3 righe non vuote consecutive della soluzione; route (testo, 404, registrazione in `help`); la vista non contiene i testi; UI: un hint per volta, reset con conferma, promemoria giusto per tipo.
- [ ] FAIL → implementa → PASS → commit `studio: suggerimenti graduali e promemoria di sintassi`.

---

### Task 23: Piano di studio con data dell'esame e ripasso degli esercizi di codice

**Files:**
- Create: `shared/src/study.ts`, `server/src/progress/plan.ts`, `server/src/routes/plan.ts`, `web/src/components/TodayPlan.tsx`
- Modify: `server/src/store/db.ts` (tabella `settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)`, `getSetting`, `setSetting`), `shared/src/api.ts`, `shared/src/index.ts`, `server/src/app.ts`, `web/src/api.ts`, `web/src/pages/DashboardPage.tsx`
- Test: `server/test/progress/plan.test.ts`, `server/test/routes/plan.test.ts`, `web/test/TodayPlan.test.tsx`

**Interfaces:**
```ts
export type Mastery = 'nuovo' | 'da-rifare' | 'con-aiuto' | 'padroneggiato';
export interface StudySettings { examDate: string | null; mode: ExamMode; minutesPerDay: number }   // YYYY-MM-DD; default null, 'finale', 90; minuti 15–480
export type PlanItem =
  | { type: 'theory'; count: number; minutes: number; reason: string }
  | { type: 'lesson'; chapter: number; sezione: string; title: string; minutes: number; reason: string }
  | { type: 'code'; kind: CodeKind; exerciseId: string; title: string; minutes: number; reason: string; exam?: string }
  | { type: 'simulation'; mode: ExamMode; minutes: number; reason: string };
export interface StudyPlan { settings: StudySettings; daysLeft: number | null; items: PlanItem[]; readiness: { area: 'script' | 'c' | 'monitor' | 'theory'; done: number; total: number }[] }
export function masteryOf(attempts: Attempt[], help: HelpEvent[]): Mastery;
export function buildPlan(input: PlanInput, now: string): StudyPlan;   // pura e deterministica
```
- `masteryOf` (un esercizio): nessun tentativo → `nuovo`; ultimo tentativo non `pass` → `da-rifare`; ultimo `pass` preceduto da un aiuto `solution` nelle 24 h prima → `da-rifare`; preceduto da `hint` nelle 24 h prima → `con-aiuto`; altrimenti `padroneggiato`. Un aiuto successivo al `pass` non lo degrada.
- Ripasso: `con-aiuto` torna dovuto dopo 2 giorni, `padroneggiato` dopo 7; `da-rifare` è dovuto subito, dal giorno dopo se l'aiuto era la soluzione.
- `buildPlan` considera solo le aree della modalità scelta (itinere: C + teoria cap. 1–5; finale: monitor + script + C fork/pipe + teoria; completo: tutto). Riempie `minutesPerDay` in quest'ordine: (1) teoria dovuta, max 25% del tempo, 1 min a domanda; (2) `da-rifare`; (3) `con-aiuto`/`padroneggiato` dovuti; (4) nuovo materiale, alternando le aree dalla meno pronta: per un esercizio nuovo (prima quelli con `exam`) precedono le lezioni del suo campo `study` non ancora fatte (Task 25), così la teoria arriva insieme alla pratica che la usa; per l'area teoria, le lezioni dei capitoli con argomenti d'esame prima delle altre. Tempi: script 15, C 25, monitor 35. Almeno una voce, se esiste qualcosa da fare, anche con pochi minuti.
- Simulazione: se mancano ≤ 14 giorni e l'ultima simulazione consegnata è di ≥ 3 giorni fa (o non c'è), la prima voce è una simulazione della modalità, anche se supera i minuti, ed è l'unica voce oltre alla teoria. Il giorno prima dell'esame e il giorno stesso: solo ripasso (punti 1–3), niente simulazione né nuovi. Data passata → `daysLeft` negativo e avviso "aggiorna la data".
- I giorni sono giorni di calendario Europe/Rome, non multipli di 24 h.
- Route: `GET /api/plan`, `PUT /api/settings` (zod; 400 su data inesistente).
- UI in cima alla home: data, modalità, minuti; "Mancano N giorni"; elenco di oggi con link diretti; barre di preparazione per area (done = `padroneggiato`; teoria = domande in box ≥ 3).

- [ ] Test: ogni riga di `masteryOf`; ordine e budget; ≤ 14 giorni; vigilia; data passata; cambio d'ora legale; determinismo; UI con salvataggio e link.
- [ ] FAIL → implementa → PASS → commit `studio: piano giornaliero con data dell'esame e ripasso del codice`.

---

### Task 24: Esami veri e ripasso degli errori

**Files:**
- Create: `shared/src/past-exams.ts`, `web/src/pages/ReviewPage.tsx`
- Modify: `server/src/simulation/compose.ts`, `server/src/routes/simulation.ts`, `server/src/routes/theory.ts`, `shared/src/api.ts`, `web/src/api.ts`, `web/src/App.tsx`, `web/src/pages/SimulationPage.tsx`, `web/src/components/QuestionCard.tsx`
- Test: `server/test/simulation/past-exams.test.ts`, `server/test/routes/simulation.test.ts`, `web/test/ReviewPage.test.tsx`, `web/test/QuestionCard.test.tsx`

**Interfaces:**
- `PAST_EXAMS: { key: string; label: string; mode: ExamMode; script: string | null; programs: string[]; monitor: string | null; topics: ExamTopicId[] }[]`, compilato da `Esercizi/Esami Passati.md` e dal campo `exam` degli esercizi. Una parte mancante nella fonte resta `null` e la UI la dichiara; mai inventata.
- `POST /api/simulations` accetta `{ pastExam: key }` al posto di `mode`: esercizi esatti della prova, blocchi di teoria sugli argomenti usciti, durata ufficiale.
- `GET /api/simulations` → elenco delle consegnate (id, label, data, superati/totale), dalla più recente.
- Report: "Ripassa gli errori" → `/ripasso/:simulationId`: le domande sbagliate, riproposte senza risposta e poi spiegate, e i link agli esercizi non superati. La risposta data qui aggiorna Leitner.
- `QuestionCard` mostra le opzioni in ordine mescolato (seed = id domanda + numero di presentazione) per non far memorizzare la posizione; gli indici inviati e ricevuti restano quelli originali. I vero/falso non si mescolano.

- [ ] Test: ogni id di `PAST_EXAMS` esiste nei contenuti e ha lo stesso `exam`; composizione esatta; storico; ripasso con solo gli errori; mescolamento con indici corretti.
- [ ] FAIL → implementa → PASS → commit `studio: esami veri e ripasso degli errori`.

---

### Task 25: Studia — percorso interattivo sulle note

**Ordine di esecuzione:** dopo il Task 14 e prima del Task 15. È il centro dell'app: studiare e mettersi alla prova sono la stessa attività, non due momenti separati.

**Files:**
- Create: `shared/src/lesson.ts`, `server/src/study/lessons.ts`, `server/src/routes/study.ts`, `web/src/pages/StudyIndexPage.tsx`, `web/src/pages/LessonPage.tsx`, `web/src/components/NoteText.tsx`
- Modify: gli `exercise.json` di `content/{scripts,program,monitor}` (campo `study`), i loro schemi e moduli, `shared/src/api.ts`, `shared/src/index.ts`, `server/src/store/db.ts` (tabella `lessons(chapter INTEGER, sezione TEXT, status TEXT, at TEXT, PRIMARY KEY(chapter, sezione))`), `server/src/app.ts`, `server/src/main.ts`, `web/src/api.ts`, `web/src/App.tsx`, `web/src/pages/CodeExercisePage.tsx`
- Test: `server/test/study/lessons.test.ts`, `server/test/routes/study.test.ts`, `server/test/content/study-links.test.ts`, `web/test/LessonPage.test.tsx`, `web/test/NoteText.test.tsx`

**Come funziona una sezione (4 passi, 3–8 minuti):**
1. **Prova prima**: una domanda della sezione, prima di leggere. Sbagliare è normale e la UI lo dice; l'esito non tocca Leitner né i tentativi, e la risposta giusta non viene mostrata: "Cercala nel testo".
2. **Leggi**: il testo della sezione, preso dalla nota del vault. I termini in grassetto sono coperti, si scoprono con un clic o da tastiera, uno alla volta o tutti insieme; un interruttore ricordato in locale disattiva la copertura.
3. **Verifica**: di nuovo la domanda iniziale, poi le altre della sezione (max 4, prima le mai viste). Queste contano: Leitner e tentativi come nel quiz. Errore → spiegazione e "Rileggi il passaggio", poi la domanda torna in fondo alla sezione, una volta sola e senza un nuovo tentativo.
4. **Metti in pratica**: gli esercizi di codice legati alla sezione, prima i non ancora superati, con "Fai ora" / "Più tardi". Senza esercizi il passo non compare.

**Interfaces:**
```ts
export interface LessonStep { chapter: number; sezione: string; title: string; markdown: string; minutes: number; link: string }
export type LessonStatus = 'da-fare' | 'iniziata' | 'fatta';
export interface LessonView extends LessonStep { status: LessonStatus; pretest: TheoryQuestionView | null; check: TheoryQuestionView[]; practice: ExerciseSummary[]; prev: string | null; next: string | null }
export interface ChapterPath { chapter: number; title: string; steps: { sezione: string; title: string; minutes: number; status: LessonStatus; questions: number; practice: number }[] }
export function buildSteps(note: string, chapter: number): Omit<LessonStep, 'link'>[];   // pura
```
- `buildSteps`: una tappa per sezione numerata con testo proprio; una sezione con meno di 40 parole proprie si unisce alla successiva dello stesso ramo, e la tappa dichiara tutte le sezioni che copre (le loro domande confluiscono lì). Il testo prima della prima sezione è la tappa `intro`. Escluse "Riepilogo per l'esame" e "Autoverifica"; "Approfondimenti (non nel PDF)" è l'ultima tappa, facoltativa. Minuti = max(2, parole/180 + 0,5 per domanda), arrotondati per eccesso.
- Le note si leggono dal vault a ogni richiesta (cache per mtime), sola lettura. Vault assente o sezione rinominata → messaggio chiaro in italiano, mai un 500.
- `study: string[]` in `exercise.json`: sezioni (`"11.1.1"`) che servono per risolverlo, 1–4, tutte esistenti nelle note. Nella pagina dell'esercizio: "Ti serve: §11.1.1 Variabile condition", con link alla lezione dentro l'app. Quando un esercizio fallisce gli stessi link compaiono sotto l'esito.
- Nelle domande sbagliate il link "Ripassa" apre la lezione nell'app; `obsidian://` resta come link secondario.
- Route: `GET /api/study` → `ChapterPath[]`; `GET /api/study/:chapter/:sezione` → `LessonView`; `POST /api/study/:chapter/:sezione/pretest` `{ questionId, selected }` → `{ correct }`, senza effetti; `POST /api/study/:chapter/:sezione/status` `{ status }`.
- `fatta` = verifica completata, anche con errori: gli errori tornano con Leitner. Una lezione fatta si può rifare.
- `NoteText`: markdown con tabelle, codice, wikilink (nota di teoria → lezione nell'app; altre → `obsidian://`), matematica (KaTeX) e diagrammi Mermaid, tutto da dipendenze npm locali, niente CDN; un diagramma o una formula non valida mostra il sorgente, non rompe la pagina. Dentro codice, tabelle, formule e titoli niente viene coperto.
- UI: `/studia` elenca i 13 capitoli con avanzamento e "Riprendi da dove eri"; Invio e frecce per avanzare. La home offre "Studia" come prima azione.

- [ ] Test: `buildSteps` su tutte le 13 note reali (nessun testo perso, ogni domanda della banca raggiungibile da una tappa); pretest senza effetti su store; ripetizione dell'errore senza doppio tentativo; ogni `study` esiste; vault assente; coperture solo su grassetto nel testo; tastiera.
- [ ] FAIL → implementa → PASS → prova nel browser di 3 lezioni vere (§6 con formule, §10 con tabelle e Mermaid, §12 con codice) → commit `studia: percorso interattivo sulle note`.

---

## Auto-revisione

**Copertura del design**
- §1 formato d'esame e composizione reale (bash, pthread, fork/pipe, monitor, teoria MCQ) → Task 5–14.
- §2.1 quiz per capitolo con Leitner → Task 13–14. §2.2 numerici (scheduling incl. code multilivello, pagine incl. Belady, banchiere, posizionamento, traduzione) → Task 17–21. §2.3 script eseguiti su fixture con stdout/file/exit → Task 5–6. §2.4 monitor con deadlock, invarianti, starvation, soluzione modello → Task 10–12. §2.5 C fork/pipe/exec/wait con zombie/orfani/fd e pthread con ripetizioni → Task 8–9. §2.6 simulazione in tre modalità (itinere 80, finale 120, completo 150) + report → Task 15 (scheduling solo opzionale in Task 21). §2.7 progressi e dashboard → Task 2, 16.
- §1 struttura reale delle prove: esercizi d'esame (script s20–s25 Task 6, C f06–f09/t06–t10 Task 9, monitor m08–m13 Task 12), domanda fissa deadlock/posticipazione indefinita → domande di coda (Task 13 API/UI, Task 14 contenuti, Task 15 simulazione); argomenti di teoria pesati → `EXAM_TOPICS` (Task 13) e ≥ 8 mcq per argomento (Task 14); hard/soft link e i-node → insieme extra (Task 13–14); script su processi/permessi → `setup` del correttore (Task 5); "solo thread function" → `threadFunction` (Task 8) e slot `pthread-tf` dell'itinere (Task 15).
- §3 link `obsidian://` → `obsidianLink` (Task 1), usato in esercizi, teoria, dashboard, report. §4 anti-obiettivi: test su esempi delle note (Task 17–20), convenzioni esplicite (`convention()`), limiti di esecuzione (Task 3–4), sezioni verificate contro le note (Task 14).
- §6.1 architettura e `npm start` su 127.0.0.1:5173 → Task 1. §6.3 runner (timeout 5/20 s, 64 KB, env pulito, rete, bwrap) → Task 3–4. §6.5 tabella tentativi → Task 2. §6.6 UI → Task 7, 13, 15, 16, 21.
- §7bis: tracce riscritte e originale citata (`originalTrace`), validazione per exit code + messaggio (Task 5), soluzioni verificate + ERRATA (Task 6, 9, 12, 14), proprietà per thread (Task 9), banchiere singolo + multi (Task 19), domande generate da subagent + "segnala" (Task 13–14), convenzioni numerici (Task 17).

**Coerenza di nomi e tipi:** `CodeKind` = `'script' | 'program' | 'monitor'` ovunque (route `/api/exercises/program/...`, tab UI "C / Thread" su `/c`); `GradeReport`, `CheckResult.severity`, `Attempt.simulationId` definiti in Task 1 e usati invariati; `Executor.exec(cmd, args, ExecOptions)` (Task 4) usato in Task 5, 8, 11; `mulberry32`/`pick`/`shuffle` definiti in Task 8 e usati in Task 15, 17–21; `TheoryAnswerResult` (Task 13) usato nel report (Task 15); `NumericModule`/`FieldResult`/`Step` (Task 17) usati in Task 18–21. `ExerciseSummary.exam`/`variant` (Task 1) valorizzati da `BaseExerciseSchema.exam` (Task 5) e da `ProgramExercise.threadFunction` (Task 8), usati da `ExerciseList` (Task 7) e da `composeSimulation` (slot `pthread-tf`, Task 15); `ScriptCase.setup`/`expect.processes` (Task 5) usati in Task 6; `ProgramRun.procs`/`work` e `ProgramExercise.fixture`/`threadFunction` (Task 8) usati in Task 9; `ExamTopicId`/`EXAM_TOPICS` (Task 13, `shared/src/exam.ts`) usati in Task 14–15; `ExamMode`/`EXAM_MODES`/`ComposeOptions`/`SimulationSpec.programs`/`theoryBlocks`/`monitorFollowUp` (Task 15) usati e estesi (`withScheduling`, `scheduling?`) in Task 21; `TheoryBank.byMonitor`/`byTopic`/`byExtra` (Task 13) usati in Task 14–15.

**Review Focus coperta:** (1) loop infinito/figli in background → Task 3 e 4; (2) output enorme → Task 3, Task 8, Task 10–11 (monitor rumoroso); (3) fork bomb → Task 4 e Task 8; (4) CRLF/BOM/UTF-8 → Task 3 e Task 5; (5) falsi negativi harness → eventi sotto lock e `attendiBloccato` (Task 10), scenario lento (Task 11), `alt/` + 100 esecuzioni (Task 12), scenari di priorità "a coppie" che partono dalla classe meno prioritaria per non bocciare soluzioni con anti-starvation (Task 12); (6) script su processi reali → pid namespace obbligatorio, processo esterno che sopravvive, `error` senza bwrap (Task 5), s23/s24 (Task 6).
