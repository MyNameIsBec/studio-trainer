# 13 - Scheduling del Processo

[[Sistemi Operativi/Teoria/12 - Linux Scripting|← 12 - Linux Scripting]] | [[Sistemi Operativi/Indice|Indice]]

**Capitolo PDF:** 13 (pp. 55–60)
**Argomenti:** politiche di scheduling, preemptive vs non-preemptive, priorità statiche e dinamiche, obiettivi e criteri, algoritmi (FIFO, Round-Robin, Selfish RR, SPF, HRRN, SRT, code multilivello a retroazione, Fair Share), scheduling a deadline, real-time (RM, EDF, minimum-laxity-first), scheduling dei thread in Java.

Per esercitarsi: [[Sistemi Operativi/Esercizi/Simulazione Prova Finale|Simulazione prova finale]].

---

Quando si può scegliere quale processo eseguire in un certo istante, occorre adottare una strategia, detta **politica di scheduling** o **modalità di scheduling**. Una politica di scheduling deve tentare di raggiungere determinati obiettivi:

- massimizzare il **throughput** (numero di processi completati per unità di tempo);
- massimizzare l'**utilizzo del processore**;
- minimizzare il **tempo di attesa** (latenza);
- prevenire la **posticipazione indefinita** (starvation).

Lo **scheduler** è il componente che decide quale processo pronto usa la CPU.

## 13.1 Scheduling preemptive e non-preemptive

Le tecniche di scheduling possono essere **preemptive** o **non-preemptive**.

- Una politica è **non-preemptive** (cooperativa) se, una volta assegnato un processore a un processo, il sistema **non può rimuoverlo**: ogni processo prosegue fino al **completamento**, o finché **non rilascia volontariamente** il processore (ad es. si blocca).
- Una politica è **preemptive** se il sistema **può togliere il processore** al processo in esecuzione (quanto scaduto, arrivo di un processo più prioritario): il processore esegue una porzione di codice di un processo e poi effettua un **context switch**.
- Lo scheduling preemptive è utile nei sistemi con processi **ad alta priorità** che richiedono **risposte rapide**; migliora la reattività ma introduce **overhead di context switch** e problemi di consistenza sui dati condivisi.

## 13.2 Priorità

Per decidere come ordinare e assegnare i processi gli scheduler usano spesso la **priorità**: la CPU va al processo pronto con priorità più alta.

- **Priorità statiche**: restano **fisse**; i meccanismi basati su di esse sono relativamente **facili da implementare**, ma **non reagiscono ai cambiamenti** d'ambiente, nemmeno a quelli che potrebbero aumentare il throughput o diminuire la latenza.
- **Priorità dinamiche**: **reattive ai cambiamenti**; hanno un **carico aggiuntivo** maggiore rispetto a quelle fisse. Possono essere modificate per migliorare il servizio ai processi.
- **Aging** (invecchiamento): aumentare gradualmente la priorità dei processi in attesa per evitare la **starvation**.

## 13.3 Obiettivi di scheduling

A seconda del sistema, l'utente e il progettista si aspettano dallo scheduler il seguente comportamento:

- massimizzare il **throughput**;
- massimizzare il numero di **processi interattivi** che ricevono tempi di risposta accettabili;
- massimizzare l'**uso delle risorse**;
- evitare **posticipazioni indefinite**;
- garantire le **priorità**;
- minimizzare il **sovraccarico** (overhead);
- garantire la **predicibilità**.

Molti obiettivi sono **in conflitto**, il che rende lo scheduling un problema complesso. Nonostante le differenze, molte modalità di scheduling presentano proprietà simili:

- **Equità**: una politica è equa se tutti i processi simili sono trattati allo stesso modo.
- **Predicibilità**: in condizioni di carico simili, un certo processo dovrebbe essere eseguito sempre più o meno nello stesso tempo.
- **Scalabilità**: in condizioni di carico gravoso le prestazioni devono **degradare gradualmente**.

Metriche usate per valutare le politiche:

- **Throughput**: processi completati per unità di tempo.
- **Tempo di turnaround**: tempo totale dalla sottomissione alla terminazione.
- **Tempo di attesa**: tempo trascorso nella coda dei processi pronti (ready).
- **Tempo di risposta**: tempo dalla richiesta alla prima risposta (importante per l'interattività).
- **Utilizzo della CPU**: percentuale di tempo in cui la CPU esegue processi utili.

## 13.4 Criteri di scheduling

Per realizzare gli obiettivi, lo scheduler deve considerare il **comportamento dei processi**:

- Un processo **processor-bound** (CPU-bound) tende a usare tutto il tempo di processore che gli viene allocato.
- Un processo **I/O-bound** usa il processore per poco tempo prima di rilasciarlo dopo aver generato una richiesta di I/O; trascorre la maggior parte del tempo **in attesa di risorse**.
- Un processo **batch** fornisce carico al sistema **senza interagire con l'utente**; può sopportare **ritardi ragionevoli**.
- Un processo **interattivo** interroga frequentemente l'utente per ottenere dati; il sistema deve fornirgli **tempi di risposta accettabili**.

## 13.5 Algoritmi di scheduling

Gli algoritmi di scheduling determinano, durante l'esecuzione delle applicazioni, **quale sarà il processo successivo**: decidono **quando** e **quanto a lungo** va eseguito ogni processo.

### 13.5.1 Scheduling First-In-First-Out (FIFO)

- L'algoritmo più semplice: i processi sono assegnati secondo il loro **tempo di arrivo** nella coda dei processi pronti.
- È **non-preemptive**.
- Criterio un po' **scorretto**: i processi lunghi fanno attendere quelli brevi (**effetto convoglio**); tempo di attesa medio elevato e variabile.

```mermaid
flowchart LR
    subgraph Ready queue
    P3 --> P2 --> P1
    end
    P1 --> CPU[Processor] --> C[Completion]
```

### 13.5.2 Scheduling Round-Robin (RR)

- I processi sono attivati in modalità **FIFO**, ma a ciascuno viene assegnato un tempo di processore detto **quanto** o **time slice**.
- Se un processo non si completa prima che il suo quanto sia esaurito, il sistema lo **interrompe** (preemption), lascia il processore al successivo e **inserisce il processo interrotto in fondo alla coda** dei pronti.
- È **preemptive**.

```mermaid
flowchart LR
    subgraph Ready queue
    P1b[P1] --> P3 --> P2 --> P1
    end
    P1 --> CPU[Processor] --> C[Completion]
    CPU -- "Preemption (quanto scaduto)" --> P1b
```

**Selfish Round-Robin (SRR).** Variante di RR che usa l'**invecchiamento delle priorità** per farle crescere gradualmente nel tempo:

- ogni processo entrato nel sistema resta inizialmente in una **coda d'attesa** (holding queue), dove "invecchia" finché la sua priorità non raggiunge il livello di quelli nella **coda dei processi attivi**;
- la priorità cresce a velocità **a** mentre il processo sta nella coda d'attesa e a velocità **b**, con $b \le a$, nella coda degli attivi;
- se $b < a$: i processi in attesa invecchiano più in fretta degli attivi, quindi possono entrare nella coda degli attivi e contendersi il processore;
- se $b \ll a$: i processi restano in coda d'attesa per brevissimo tempo, e SRR si trasforma in **round-robin**;
- se $b = a$: tutti invecchiano allo stesso modo e SRR diventa analogo a **FIFO**.

**Dimensione del quanto.** La scelta del quanto $q$ è **critica** per un calcolatore con scheduling preemptive:

- al **crescere** del quanto, i processi ricevono un tempo pari a quello necessario al completamento: RR si trasforma in **FIFO**;
- al **decrescere** del quanto, il **carico dovuto al cambio di contesto** diventa dominante (molti context switch, buona reattività ma bassa efficienza);
- valori tipici: $q$ = 10–200 ms.

### 13.5.3 Scheduling Shortest-Process-First (SPF)

- Politica **non-preemptive** che seleziona il processo in attesa con il **più breve tempo di esecuzione stimato**.
- Rispetto a FIFO **riduce il tempo medio di attesa**; tuttavia il tempo di attesa ha notevole **varianza**, quindi è **meno predicibile** che in FIFO.
- Essendo non-preemptive, i processi interattivi in arrivo **non ricevono un servizio immediato**: non è adatto ai sistemi interattivi.
- Problema chiave: richiede una **stima precisa** del tempo di esecuzione (difficile, può essere falsata).
- Può causare **starvation** dei processi lunghi.

### 13.5.4 Scheduling Highest-Response-Ratio-Next (HRRN)

- Politica **non-preemptive** in cui la priorità di ogni processo dipende non solo dal suo tempo di servizio ma anche dal **tempo speso in attesa**. Priorità **dinamica**:

$$\text{priorità} = \frac{\text{tempo atteso} + \text{tempo d'esecuzione}}{\text{tempo d'esecuzione}}$$

- Poiché il denominatore è il tempo di esecuzione, i processi **più brevi sono privilegiati**; i **processi lunghi in attesa** ricevono anch'essi un trattamento di favore (riduce la starvation rispetto a SPF).
- Richiede comunque stime del tempo di esecuzione.

### 13.5.5 Scheduling Shortest-Remaining-Time (SRT)

- Controparte **preemptive** di SPF: tenta di far crescere il **throughput** servendo i piccoli processi in arrivo.
- Un nuovo processo con tempo di esecuzione stimato (residuo) **più breve** può **interrompere** quello in corso con tempo maggiore.
- **Variabilità molto elevata** dei tempi di risposta: i processi lunghi attendono ancora più a lungo rispetto a SPF.
- Il sovraccarico dovuto al cambio di contesto può diventare **significativo**; richiede stime.
- Ottimo tempo di attesa medio.

### 13.5.6 Code multilivello a retroazione

Algoritmo progettato per ottimizzare le prestazioni **analizzando e adattandosi dinamicamente** al comportamento dei processi. Obiettivo: bilanciare la **reattività** dei programmi interattivi con l'**efficienza** dei calcoli intensivi. Il SO gestisce due macro-categorie di processi con esigenze contrapposte:

- **Processi I/O-bound (interattivi)**: computazioni brevi e frequenti operazioni di I/O (interazione con l'utente, lettura di file, comunicazioni di rete).
- **Processi CPU-bound (computazionali)**: uso intensivo e prolungato del processore per calcoli complessi; non avendo requisiti di interattività immediata, la loro esecuzione può essere **posticipata** e inserita negli intervalli di inattività dei processi I/O-bound.

Lo scheduler **non può conoscere a priori** la natura e il comportamento futuro di un processo al suo arrivo: adotta quindi un approccio **predittivo ed empirico**, monitorando il processo durante il ciclo di vita e modificandone la **priorità dinamicamente** (feedback: il comportamento passato determina la coda futura).

Meccanismo operativo:

1. **Inizializzazione (politica ottimistica)**: un nuovo processo è inserito nella **coda a priorità massima**; lo scheduler assume "in buona fede" che sia interattivo (I/O-bound), garantendogli accesso immediato alla CPU.
2. **Gestione interna delle code**: ogni livello è gestito con politica **FIFO**, tranne l'**ultima coda**, che è **Round Robin**. Ogni processo ha a disposizione un **quantum** predefinito.
3. **Transizione di priorità (feedback)**:
   - **Rilascio volontario** (comportamento I/O-bound): se il processo si blocca prima dello scadere del quantum (es. per attendere I/O), lo status viene preservato e, al risveglio, si reinserisce in una **coda ad alta priorità**.
   - **Preemption per scadenza del tempo** (comportamento CPU-bound): se consuma tutto il quantum senza bloccarsi, subisce preemption e viene **declassato** nella coda di livello **immediatamente inferiore**. Più un processo continua a saturare la CPU, più **scende** verso le code inferiori.
4. **Criterio di selezione (strict priority)**: priorità assoluta; **non si seleziona mai** un processo da una coda inferiore finché ci sono processi **ready** nelle code più alte.

I processi brevi e interattivi completano rapidamente rimanendo nei livelli alti; i processi lunghi (CPU-bound) vengono progressivamente relegati ai livelli inferiori, dove eseguono solo quando le code superiori sono vuote.

```mermaid
flowchart TB
    L1["Livello 1 (FIFO)"] -->|Use a processor| C1[Completion]
    L1 -- Preemption --> L2["Livello 2 (FIFO)"]
    L2 -->|Use a processor| C2[Completion]
    L2 -- Preemption --> L3["Livello 3 (FIFO)"]
    L3 -->|Use a processor| C3[Completion]
    L3 -- Preemption --> Ln["Livello n (Round-robin)"]
    Ln -->|Use a processor| Cn[Completion]
    Ln -- "Preemption (rientra nella stessa coda)" --> Ln
```

### 13.5.7 Scheduling Fair Share

- I sistemi supportano vari tipi di processo tra loro correlati; UNIX e altri sistemi multiutente raggruppano per esempio i processi appartenenti a uno stesso **utente**.
- Lo **scheduling Fair Share (FSS)** opera su questi **insiemi di processi**: garantisce l'**equità sui gruppi**, restringendo ogni gruppo a un certo sottoinsieme di risorse. I gruppi **non possono monopolizzare** le risorse.
- Le prestazioni di un processo sono influenzate **solo dalla popolazione del suo gruppo** di processi, non dalla popolazione di utenti nel suo complesso.
- Esempio della figura: le risorse di sistema (100%) sono divise dal fair share scheduler tra tre gruppi, con i relativi process scheduler:

| Gruppo | Utenti | Quota di risorse |
|---|---|---|
| G1 | U1, U2 | 50% |
| G2 | U3, U4 | 25% |
| G3 | ... , Un | 25% |

```mermaid
flowchart TB
    R["System resources"] -->|100%| F["Fair share scheduler"]
    F -->|50%| S1["Process scheduler (G1: U1, U2)"]
    F -->|25%| S2["Process scheduler (G2: U3, U4)"]
    F -->|25%| S3["Process scheduler (G3: ... Un)"]
```

## 13.6 Scheduling a deadline

- Alcuni processi sono selezionati in base al loro **tempo di completamento predeterminato** (**deadline**). Questi processi possono avere **alto valore** se terminati in tempo o essere **inutili** altrimenti.
- È **piuttosto complicato**: richiede la **pianificazione anticipata** delle risorse necessarie.
- L'intensa gestione di risorse richiesta può generare un **sostanziale carico aggiuntivo**; il sistema deve eseguire questi processi **senza compromettere il servizio agli altri utenti**.

## 13.7 Scheduling real-time

Lo scheduling real-time soddisfa i processi che devono produrre un **risultato corretto entro un certo istante**, cioè che hanno **vincoli temporali** (timing constraint). Altri processi possono eseguire comandi periodicamente. Le politiche si classificano in base alla **precisione** con cui rispettano le deadline:

- **Soft real-time**: garantisce che i processi real-time siano allocati **prima degli altri** processi del sistema.
- **Hard real-time**: garantisce **sempre** il rispetto dei vincoli temporali.

**Algoritmi real-time statici** (la priorità non cambia nel tempo):

- **Rate Monotonic (RM)**: algoritmo round robin **preemptive** basato su priorità che incrementano linearmente (in modo monotono). Favorisce i processi **periodici** eseguiti **più frequentemente** (priorità fissa inversamente proporzionale al periodo; ottimale per task periodici a priorità statica, con la condizione di schedulabilità di Liu & Layland).

**Algoritmi real-time dinamici** (la priorità si adatta durante l'esecuzione, con **carico aggiuntivo** significativo):

- **Earliest-Deadline-First (EDF)**: algoritmo **preemptive** che assegna il processore al processo con la **scadenza più prossima**. Se arriva un processo con deadline più stringente di quello in esecuzione, il sistema interrompe quest'ultimo. È ottimale per sistemi preemptive con deadline.
- **Minimum-laxity-first**: simile a EDF, ma le priorità dipendono dal **tempo necessario al processo per completarsi**. La **laxity** (lasco) misura l'importanza di un processo in base al tempo che precede la scadenza e al tempo di esecuzione necessario a completare i compiti (che possono essere periodici): $\text{laxity} = \text{tempo alla deadline} - \text{tempo di esecuzione residuo}$. Se la laxity è **0**, il processo deve **partire immediatamente**, altrimenti non rispetterà la scadenza.

## 13.8 Scheduling dei thread in Java

La **JVM** usa un algoritmo di pianificazione **preemptive basato sulla priorità**:

- Tutti i thread Java hanno una **priorità**; la JVM esegue il thread **Runnable** con la priorità più alta. A parità di priorità si segue l'ordinamento **FIFO/RR**.
- Viene avviato un thread diverso se:
  1. il thread in esecuzione **esce dallo stato "Eseguibile"** (si blocca o termina);
  2. un thread con **priorità più alta** entra nello stato "Eseguibile": il thread a priorità inferiore viene interrotto e quello a priorità più alta viene pianificato.
- A seconda della piattaforma, Java implementa i thread nello **spazio utente** o nello **spazio kernel**:
  - con thread in **spazio utente** il runtime Java si basa sul **timeslicing (RR)** per la preemption tra thread di pari priorità;
  - **senza timeslicing**, ogni thread di un insieme a priorità uguale esegue **fino al completamento**, a meno che non passi in stato waiting, sleeping o blocked, o sia interrotto da un thread a priorità più alta.
- Un thread può **cedere volontariamente** il controllo con **`yield`**, dando la possibilità di eseguire ai thread con la **stessa priorità**. Un thread **non può cedere** il controllo a uno con priorità più alta (il SO lo interrompe comunque appena questo è pronto); `yield` fa eseguire sempre il thread pronto a priorità più alta, quindi se tutti i thread pronti hanno priorità **inferiore**, il thread che chiama `yield` continua l'esecuzione.
- Priorità tra **1 e 10**:

| Costante | Valore |
|---|---|
| `Thread.MIN_PRIORITY` | 1 |
| `Thread.NORM_PRIORITY` | 5 |
| `Thread.MAX_PRIORITY` | 10 |

- Ogni nuovo thread **eredita la priorità del thread che lo ha creato**; si può modificare con **`setPriority`**.

Figura del PDF (thread pronti per livello di priorità; all'interno di ogni livello i thread sono in coda circolare):

| Priorità | Thread pronti |
|---|---|
| 10 | A, B |
| 9 | C |
| 8 | (nessuno) |
| 7 | D, E, F |
| 6 | G |
| 5 | H, I |
| 4 | (nessuno) |
| 3 | (nessuno) |
| 2 | J, K |
| 1 | (nessuno) |

La JVM sceglie un thread tra quelli di priorità 10 (A, B in alternanza se c'è time slicing); gli altri eseguono solo quando i livelli superiori non hanno thread pronti.

## Approfondimenti (non nel PDF)

Confronto rapido tra gli algoritmi:

| Algoritmo | Preemptive | Criterio | Punti deboli |
|---|---|---|---|
| FIFO | no | ordine di arrivo | effetto convoglio |
| RR | sì | turni con quanto | quantum da calibrare |
| SPF | no | tempo di esecuzione minore | stime, starvation |
| SRT | sì | tempo residuo minore | molte preemption |
| HRRN | no | rapporto di risposta | stime |
| Multilivello a retroazione | sì | priorità + feedback | parametri complessi |
| EDF | sì | deadline più vicina | overhead, overload |

Nota: né il PDF né gli appunti precedenti contengono esempi numerici o diagrammi di Gantt per questo capitolo.

## Riepilogo per l'esame

- Metriche: throughput, turnaround, attesa, risposta, utilizzo CPU.
- Preemptive vs non-preemptive; priorità statica/dinamica; aging contro la starvation.
- **FIFO** (non-prem., convoglio), **RR** (quanto: grande = FIFO, piccolo = overhead; SRR con $a$ e $b$), **SPF** (non-prem., stima), **HRRN** ($\frac{\text{attesa}+\text{servizio}}{\text{servizio}}$), **SRT** (SPF preemptive), **code multilivello a retroazione** (nuovo processo in coda alta, quanto esaurito = declassamento, strict priority), **Fair Share** (equità tra gruppi).
- Deadline e real-time: soft vs hard; **RM** (statico, periodi) e **EDF** / minimum-laxity-first (dinamici).
- Java: preemptive a priorità (1–10, `NORM`=5), ereditata dal creatore, `setPriority`, `yield`.
- Nessun algoritmo è ottimo per tutti gli obiettivi.

## Autoverifica

1. Definisci throughput, turnaround, tempo di attesa e di risposta.
2. Differenza tra scheduling preemptive e nonpreemptive?
3. Perché RR con quantum molto piccolo è inefficiente? E con quantum molto grande?
4. Confronta SPF e SRT.
5. Come funziona HRRN e perché riduce la starvation?
6. Cosa sono le code multilivello con feedback? Cosa succede a un processo che esaurisce il quanto e a uno che si blocca prima?
7. Quando si usa EDF? Differenza con Rate Monotonic?
8. Cosa descrivono i parametri $a$ e $b$ nel Selfish Round-Robin e cosa accade per $b<a$, $b\ll a$, $b=a$?
9. Che cosa garantisce il Fair Share Scheduling e in che cosa differisce da RR?
10. Che cos'è la laxity e cosa implica laxity = 0?
11. Come decide la JVM quale thread eseguire? Cosa fa `yield`?
