# 03 - Processi

[[Sistemi Operativi/Teoria/02 - Fondamenti di Hardware e Software|← 02 - Fondamenti di Hardware e Software]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/04 - Thread|04 - Thread →]]

**Capitolo PDF:** 3 (pp. 8-10)
**Argomenti:** definizione di processo, spazio di indirizzamento e layout di memoria, ciclo di vita e stati, PCB e tabella dei processi, operazioni sui processi, sospensione, context switch, interrupt, IPC (segnali e message passing), chiamate di sistema (fork/exec/wait/exit), zombie e orfani.

Per la programmazione in C di `fork`/`exec`/`wait`/pipe/segnali vedi [[Sistemi Operativi/Laboratorio/Programmazione dei Processi in C|Laboratorio: processi in C]].

---

## 3 Processi

- **Programma**: entità inanimata (codice su disco). **Processo**: **istanza di un programma in esecuzione**, con un proprio **spazio di indirizzamento**.
- I processi permettono al sistema di eseguire e tracciare **attività simultanee** (compilazione, stampa, rendering, musica, e-mail).
- Lo spazio di indirizzamento consiste di solito in una sezione **testo**, una sezione **dati** e una sezione **stack**:
  - **testo**: il codice eseguito dal processo;
  - **dati**: variabili e dati allocati dinamicamente usati durante l'esecuzione;
  - **stack**: istruzioni e variabili locali per le chiamate a procedura attive.

### Layout di memoria di un processo

| Regione | Contenuto | Cresce |
|---|---|---|
| **Text (code)** | istruzioni del programma | fisso |
| **Data / BSS** | variabili globali e statiche | fisso (non cresce a runtime) |
| **Heap** | memoria allocata dinamicamente (`malloc`, `calloc`, `realloc`, `free`) | verso l'alto |
| **Stack** | chiamate a funzione, variabili locali, indirizzi di ritorno | verso il basso |

Tra stack e heap c'è memoria libera ("spare memory").

## 3.1 Ciclo di vita

Durante il ciclo di vita un processo attraversa una serie di **stati discreti**:

- **Running**: eseguito da un processore.
- **Ready**: può essere eseguito appena un processore è disponibile.
- **Blocked** (waiting): in attesa di un evento (completamento di I/O, segnale, risorsa) prima di poter procedere.
- Altri stati usati nei modelli: **New** (in creazione), **Terminated/Exit** (terminato), **Suspended** (temporaneamente rimosso dalla memoria per swapping; *ready-suspended* o *blocked-suspended*).

**Un solo processo** per processore può essere running in un dato momento; molti possono essere ready e blocked. Il SO mantiene:

- una **ready list**, **ordinata per priorità**: il processo che otterrà il processore è il primo della lista;
- una **blocked list**, **non ordinata**: i processi non si sbloccano in base alla priorità ma in base all'ordine degli eventi attesi.

## 3.2 Gestione dei processi

Il SO fornisce servizi fondamentali: **creazione**, **distruzione**, **sospensione**, **recupero** (ripresa), **cambio di priorità**, **risveglio**, **avvio in esecuzione** (dispatching), abilitazione all'**IPC** (Interprocess Communication).

### 3.2.1 Stati dei processi e transizione di stato

- Quando un utente esegue un programma vengono creati processi inseriti nella **ready list**. Un processo avanza verso la testa mentre gli altri terminano il loro turno.
- Quando un processo è in testa e un processore è disponibile, gli viene assegnato: transizione **ready -> running**. L'assegnazione del processore al primo processo della ready list è il **dispatching**.
- I processi in stato running o ready sono detti **svegli** (awake).
- Per impedire che un processo monopolizzi il sistema (accidentalmente o intenzionalmente) il SO imposta un **clock per le interruzioni** (**temporizzazione a intervallo**, interval timer) che permette di eseguire per un intervallo di tempo specifico, il **quanto**.

```mermaid
stateDiagram-v2
    [*] --> New
    New --> Ready: ammissione
    Ready --> Running: dispatch
    Running --> Ready: quanto scaduto / preemption
    Running --> Blocked: richiesta I/O o attesa evento
    Blocked --> Ready: evento completato
    Running --> Terminated: exit
    Ready --> Suspended: swapping out
    Blocked --> Suspended: swapping out
    Suspended --> Ready: swapping in
    Suspended --> Blocked: swapping in
    Terminated --> [*]
```

| Da | A | Causa |
|---|---|---|
| New | Ready | ammissione da parte del SO |
| Ready | Running | dispatch dello scheduler |
| Running | Ready | preemption / quanto scaduto |
| Running | Blocked | richiesta I/O o attesa evento |
| Blocked | Ready | evento completato |
| Running | Terminated | `exit` |
| Ready/Blocked | Suspended | swapping out |
| Suspended | Ready/Blocked | swapping in |

### 3.2.2 Blocchi di controllo del processo

Alla creazione di un processo il SO:

1. gli assegna un numero identificativo, il **PID**;
2. crea un **Process Control Block (PCB)** ("process descriptor"), struttura dati del kernel con le informazioni necessarie a gestire il processo.

Il PCB contiene:

- **PID** e identificatori (padre, figli, utente);
- **stato** del processo;
- **program counter** e **registri della CPU** (il contenuto dei registri del processore sul quale il processo era in esecuzione l'ultima volta: permette di ripristinare il contesto quando torna running, al context switch);
- **priorità** e informazioni di scheduling (tempo CPU);
- **spazio di indirizzamento** / gestione memoria (limiti, tabella delle pagine/segmenti);
- **file aperti** (file descriptor) e dispositivi, **I/O** pendente;
- **altri flag** e informazioni di accounting.

Quando un processo cambia stato il SO aggiorna il suo PCB. Il SO memorizza un **puntatore a ogni PCB** in una **tabella dei processi** (indicizzata per PID). Quando un processo termina è rimosso dalla tabella e vengono liberate memoria e risorse associate.

```text
Tabella dei processi        PCB del processo
 PID | PCB                  +---------------------+
  1  | ---> PCB 1           | Program counter     |
  2  | ---> PCB 2           | Registers           |
  :  |                      | State               |
  n  | ---> PCB n           | Priority            |
                            | Address space       |
                            | Parent / Children   |
                            | Open files          |
                            | Other flags         |
                            +---------------------+
```

### 3.2.3 Operazioni sui processi

- Un processo può **generare** un nuovo processo: il creante è il **processo padre**, il creato è il **processo figlio**. Ogni figlio è creato da **un solo padre**. In UNIX la creazione avviene con `fork`.
- **Distruggere** un processo significa cancellarlo dal sistema: memoria e risorse sono restituite, il processo è eliminato da ogni lista o tabella di sistema, il PCB è rimosso e il suo spazio reso disponibile. In UNIX il processo chiama `exit` e il padre può fare `wait`.
- In alcuni SO ogni figlio è **distrutto automaticamente** quando muore il padre; in altri i figli **procedono indipendentemente** e la distruzione del padre non ha effetto su di loro.
- Il cambio di stato è gestito dallo scheduler e dagli eventi.

### 3.2.4 Sospensione e ripristino

- Un **processo sospeso** è rimosso indefinitamente dalla contesa per il processore, ma **non distrutto**. Utile per intercettare minacce alla sicurezza o per analisi e debugging (e per lo swapping della memoria).
- La sospensione può essere attivata dal processo stesso o da un altro processo.
- Un altro processo può riportarlo allo stato ready: transizione **suspended-ready -> ready**. Un processo **blocked** passa a **suspended-blocked** quando viene sospeso da un altro processo.

### 3.2.5 Cambio di contesto

- Il **context switch** arresta il processo running e avvia un processo ready: il kernel **memorizza nel PCB** il contesto di esecuzione (registri, PC, stato) del processo running e **carica dal PCB** del processo ready il suo contesto precedente.
- I cambi di contesto devono essere **trasparenti ai processi**.
- È **overhead** (non produce lavoro utile); il costo dipende dall'hardware (numero di registri, TLB, cache).

## 3.3 Interruzioni (interrupt)

- Le interruzioni permettono al software di rispondere ai segnali provenienti dall'hardware.
- Un'interruzione generata dall'esecuzione di istruzioni di un processo è detta **trap** (sincrona).
- Le interruzioni causate da eventi non relativi all'istruzione corrente sono **asincrone** rispetto al processo: i dispositivi le usano per comunicare un cambiamento di stato (tastiera, mouse, timer, I/O).
- Le interruzioni sono un mezzo **a basso costo** per richiamare l'attenzione del processore. L'alternativa è il **polling**: chiedere ripetutamente lo stato a ogni dispositivo.

### 3.3.1 Elaborazione delle interruzioni

1. La **linea di interruzione** (connessione elettrica tra scheda madre e processore) viene attivata dal dispositivo per informare il processore dell'evento.
2. Il processore **completa l'istruzione corrente**, poi arresta l'esecuzione del processo corrente (salva lo stato minimo).
3. Passa il controllo all'opportuno **gestore dell'interruzione** (ISR, individuato tramite la tabella dei vettori).
4. Il gestore esegue le azioni appropriate in base al tipo di interruzione.
5. Terminato il gestore, viene **ripristinato lo stato** del processo interrotto.
6. Il processo interrotto **torna in esecuzione**.

### 3.3.2 Classi di interruzioni

- L'insieme delle interruzioni dipende dall'architettura. La specifica **IA-32** distingue tra **interruzioni** (comunicano che è accaduto un evento) ed **eccezioni** (indicano un errore hardware o risultante da un'istruzione software).
- Classificazione generale:
  - **Sincrone** (interne): generate dall'istruzione corrente (trap, fault, eccezioni, system call);
  - **Asincrone** (esterne): generate da dispositivi indipendenti (timer, I/O, tastiera).

## 3.4 Comunicazione tra processi

I processi possono essere **indipendenti** o **cooperanti**; per cooperare servono meccanismi di **IPC**.

### 3.4.1 Segnali

- I **segnali** sono **interruzioni software** che notificano un evento a un processo (es. `SIGINT`, `SIGKILL`, `SIGTERM`). Semplici ma con informazione limitata.
- Un processo può:
  - **catturare** il segnale, specificando una procedura (handler) richiamata dal SO quando il segnale è spedito;
  - **ignorarlo**, affidandosi alla gestione standard (default) del SO;
  - **bloccarlo mascherandolo**: finché non rimuove la maschera il SO non invia segnali di quel tipo.

### 3.4.2 Scambio di messaggi

- I messaggi sono trasmessi in **un'unica direzione alla volta**; scambio esplicito tramite il kernel. Può essere **diretto** (a un processo specifico) o **indiretto** (tramite mailbox/coda).
- **Send bloccante**: attende che il destinatario riceva il messaggio e ne confermi il ricevimento. **Send non bloccante**: il mittente continua anche se il destinatario non ha ancora ricevuto.
- **Receive bloccante**: se non è stato inviato alcun messaggio, il destinatario si pone in attesa. **Receive non bloccante**: il destinatario continua fino al prossimo tentativo di ricezione.
- Implementazione diffusa: la **pipe**, regione di memoria protetta dal SO che opera come **buffer** e permette lo scambio di dati tra due o più processi.
- Alternativa: **memoria condivisa** (più veloce, ma richiede sincronizzazione).

## 3.5 Chiamate di sistema

- **fork**: crea un processo figlio e gli assegna una **copia delle risorse del padre** (copia dello spazio di indirizzi). Ritorna **0 nel figlio**, il **PID del figlio nel padre**, **-1** in caso di errore.
- **exec**: carica da un file le istruzioni e i dati del processo nello spazio di indirizzamento (sostituisce l'immagine del processo con un nuovo programma).
- **wait**: blocca il processo chiamante finché un figlio non ha terminato; ne legge lo stato.
- **signal**: consente di specificare un gestore per un particolare tipo di segnale.
- **exit**: termina il processo che l'ha invocata e restituisce lo stato al padre.
- **nice**: modifica la priorità di scheduling del processo.

**Zombie**: figlio terminato ma non ancora "raccolto" dal padre con `wait`. **Orfano**: figlio il cui padre è terminato; viene adottato da `init`/`systemd`.

Schema classico:

```c
pid_t pid = fork();
if (pid == 0) {
    // processo figlio
    execl("/bin/ls", "ls", "-l", NULL);
    exit(1);
} else if (pid > 0) {
    // processo padre
    wait(NULL);
} else {
    perror("fork");
}
```

## Riepilogo per l'esame

- Processo = istanza di programma in esecuzione + spazio di indirizzamento (text, data/BSS, heap, stack).
- Stati: new, ready, running, blocked, terminated (+ suspended). Un solo running per processore; **ready list ordinata per priorità**, **blocked list non ordinata**. Il **dispatching** assegna la CPU; il **quanto** (interval timer) evita il monopolio.
- Il **PCB** (puntato dalla tabella dei processi) contiene tutto ciò che serve per sospendere e riprendere un processo.
- Il **context switch** salva/ripristina il contesto nel PCB, è trasparente ed è overhead.
- Gli **interrupt** possono essere sincroni (trap, eccezioni) o asincroni (dispositivi); alternativa: polling.
- IPC: **segnali** (catturare, ignorare, mascherare), **message passing** (send/receive bloccanti e non; pipe), memoria condivisa.
- UNIX: `fork`, `exec`, `wait`, `exit`, `signal`, `nice`; zombie e orfani.

## Autoverifica

1. Differenza tra programma e processo?
2. Disegna il layout di memoria di un processo.
3. Elenca e spiega le transizioni di stato.
4. Cosa contiene un PCB e a cosa serve la tabella dei processi?
5. Cosa succede durante un context switch?
6. Differenza tra interrupt sincrono e asincrono?
7. Cosa sono zombie e orfani?
8. Perché la ready list è ordinata e la blocked list no?
9. Cos'è il dispatching e perché serve il clock per le interruzioni (quanto)?
10. Come può un processo reagire a un segnale (catturare, ignorare, mascherare)?
11. Differenza tra send/receive bloccanti e non bloccanti; cos'è una pipe?
12. Cosa distingue polling e interrupt?
