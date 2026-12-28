# 04 - Thread

[[Sistemi Operativi/Teoria/03 - Processi|← 03 - Processi]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/05 - Gestione e Organizzazione della Memoria|05 - Gestione e Organizzazione della Memoria →]]

**Capitolo PDF:** 4 (pp. 10-13)
**Argomenti:** definizione di thread, risorse condivise e private, differenze processo/thread, motivazioni, stati, modelli di threading (molti a uno, uno a uno, molti a molti), thread e segnali, terminazione e cancellazione, POSIX Pthread, thread in Java e in Linux.

Per gli esercizi vedi [[Sistemi Operativi/Esercizi/Esercizi - Thread in C e Java|Esercizi: thread in C e Java]]; per la sincronizzazione vedi [[Sistemi Operativi/Teoria/09 - Esecuzione Concorrente Asincrona|09 - Esecuzione Concorrente Asincrona]].

---

## 4 Thread

- I **thread** (lightweight process, LWP) sono **unità di esecuzione più leggere all'interno di un processo**. Ogni thread può eseguire un insieme di istruzioni indipendente da altri processi e thread.
- I thread **non sono pensati per esistere da soli**: appartengono a processi tradizionali (detti anche *processi pesanti*, heavyweight process).
- I thread di un processo sono eseguibili **concorrentemente** per raggiungere un obiettivo comune; su un sistema multiprocessore più thread possono eseguire **in parallelo**. Il thread è l'unità schedulata sulla CPU.
- I thread possiedono un **sottoinsieme delle risorse** del processo:
  - **privati** di ogni thread: registri del processore, stack, maschera dei segnali, dati specifici del thread (TSD, thread-specific data), program counter;
  - **condivisi** tra i thread dello stesso processo: spazio di indirizzamento (text, data), heap, variabili globali, file descriptor e handler dei segnali, ambiente.
- I thread sono gestibili **dal SO o dall'applicazione**.

```text
Processo pesante
+--------------------------------------------------------+
| Informazioni globali a tutti i thread:                 |
|   Address space, altri dati globali del processo       |
+--------------------------------------------------------+
|  Thread 1        Thread 2        Thread 3              |
|  Registers       Registers       Registers   ... informazioni locali
|  Stack           Stack           Stack                 |
|  Mask            Mask            Mask                  |
|  TSD             TSD             TSD                   |
+--------------------------------------------------------+
```

> Nota: lo **stack è privato**, l'**heap è condiviso** dal processo.

| Condiviso nel processo | Privato di ogni thread |
|---|---|
| spazio di indirizzi (text, data, heap) | registri della CPU |
| variabili globali | stack delle chiamate |
| file descriptor e risorse | maschera dei segnali |
| handler dei segnali e ambiente | thread-specific data (TSD), program counter |

### Motivazioni

- **Progettazione del software**: un'applicazione contiene attività indipendenti (es. UI, rete, calcolo).
- **Prestazioni**:
  - più thread possono usare più processori in parallelo;
  - se un thread è bloccato in I/O, gli altri possono eseguire;
  - creare/terminare un thread costa meno di un processo (condivisione dello spazio di indirizzi).
- **Cooperazione**: i thread comunicano facilmente tramite memoria condivisa (ma serve sincronizzazione).

### Processo vs thread

| Aspetto | Processo | Thread |
|---|---|---|
| Spazio di indirizzi | proprio, isolato | condiviso col processo |
| Creazione | costosa (`fork`) | economica |
| Context switch | costoso (TLB, cache) | più leggero |
| Comunicazione | IPC (pipe, segnali, shm) | memoria condivisa |
| Protezione | forte isolamento | nessun isolamento tra thread |

## 4.1 Stati dei thread

Un thread passa continuamente da uno stato discreto all'altro:

- **Born** (new): stato iniziale; il thread rimane qui finché il programma non lo avvia (start).
- **Ready** (runnable): pronto per eseguire; il thread ready a più alta priorità passa a running quando ottiene un processore (**dispatch**).
- **Running**: in esecuzione; può tornare a ready per **preemption**.
- **Dead** (terminated): il thread completa il suo compito o termina.
- **Blocked**: il thread attende il completamento di un'operazione di I/O (torna a ready con **I/O completion**).
- **Waiting**: il thread attende un evento (**wait for event**); torna a ready con **notify** (o wake).
- **Sleeping**: da running per un periodo di tempo (intervallo di sleep, `sleep`); torna a ready quando **scade l'intervallo**.
- (Java distingue anche *timed waiting*: attesa con timeout, `sleep`, `wait(timeout)`.)

```mermaid
stateDiagram-v2
    [*] --> Born
    Born --> Ready: start
    Ready --> Running: dispatch
    Running --> Ready: preemption
    Running --> Blocked: issue I/O request
    Blocked --> Ready: I/O completion
    Running --> Waiting: wait for event
    Waiting --> Ready: notify / wake
    Running --> Sleeping: sleep
    Sleeping --> Ready: sleep interval expires
    Running --> Dead: complete
    Dead --> [*]
```

### Operazioni sui thread

- **Creazione** (`pthread_create`, `new Thread`) e **avvio** (`start`).
- **Join**: un thread attende la terminazione di un altro (`pthread_join`, `Thread.join`).
- **Sleep**: sospensione temporizzata (`sleep`, `Thread.sleep`).
- **Cancellazione**: terminazione anticipata (`pthread_cancel`); il thread può mascherarla.
- **Detach**: il thread non è più joinable e le risorse sono liberate automaticamente alla fine.

## 4.2 Modelli di threading

### 4.2.1 Thread a livello utente

- I primi SO supportavano processi con **un solo contesto di esecuzione**. Ogni processo multithread doveva gestire da sé lo stato dei thread, il loro scheduling e le primitive di comunicazione tra thread.
- I **thread a livello utente** operano in spazio utente: sono creati da **librerie** che non possono eseguire istruzioni privilegiate né accedere direttamente alle primitive del kernel. Sono **trasparenti al SO**, che tratta il processo multithread come un unico contesto di esecuzione e lo avvia come singola entità.
- Associazione **molti a uno** (many-to-one): tutti i thread del processo sono mappati su un solo contesto di esecuzione.
- **Vantaggi**: creazione e switch molto veloci, portabili.
- **Svantaggi**: il kernel vede un solo processo; una system call bloccante di un thread **blocca tutto il processo**; nessun vero parallelismo su multicore.

### 4.2.2 Thread a livello kernel

- Ogni thread utente è mappato su un **proprio contesto di esecuzione** (thread a livello kernel) che il SO sa avviare: associazione **uno a uno** (one-to-one). Elimina le limitazioni dei thread utente.
- Differiscono dai processi pesanti perché **condividono lo spazio di indirizzamento** del processo.
- Il kernel può mandare in esecuzione **contemporaneamente** i thread di un processo su diversi processori e può gestire individualmente ogni thread.
- **Vantaggi**: vero parallelismo, un thread bloccato non blocca gli altri. **Svantaggi**: creazione e switch più costosi.

### 4.2.3 Combinazione di thread a livello utente e a livello kernel

- Implementazione **ibrida**: associazione **molti a molti** (many-to-many), che associa diversi thread a livello utente a un insieme di thread a livello kernel (ogni thread kernel può essere associato a uno o più thread utente).
- Combina efficienza e parallelismo (es. modello N:M).

```mermaid
flowchart TB
    subgraph MolitiAUno[Molti a uno - thread utente]
      U1[T1 T2 T3] --> K1[1 contesto di esecuzione]
    end
    subgraph UnoAUno[Uno a uno - thread kernel]
      U2a[T1] --> K2a[contesto 1]
      U2b[T2] --> K2b[contesto 2]
      U2c[T3] --> K2c[contesto 3]
    end
    subgraph MoltiAMolti[Molti a molti - ibrido]
      U3a[T1] --> K3a[contesto A]
      U3b[T2] --> K3a
      U3c[T3] --> K3b[contesto B]
      U3d[T4] --> K3b
    end
```

## 4.3 Thread e segnali

- I segnali interrompono l'esecuzione dei processi, ma sono **generati dal software** (dal SO o da processi utente). Quando il SO invia un segnale a un processo, questo sospende l'esecuzione e richiama il **signal handler**.
- Due tipi:
  - segnale **sincrono**: diretto risultato di un'istruzione eseguita da un processo o thread;
  - segnale **asincrono**: dovuto a un evento indipendente dall'istruzione corrente; per indicare il destinatario deve specificare un **ID di processo**.
- Ogni thread ha la propria **maschera dei segnali**; gli handler sono comuni a tutti i thread del processo. Un segnale può essere consegnato a un thread specifico, a tutti o a uno qualsiasi che non lo maschera.
- Per un meccanismo di invio dei segnali conforme a **POSIX** il SO deve poter individuare la maschera dei segnali di ogni thread utente:
  - con l'associazione **uno a uno** è semplice: una maschera per ogni thread kernel, corrispondente a un thread utente;
  - con il modello **molti a molti** il mascheramento è complesso. Esempio: un segnale asincrono per un processo e l'unico thread che non lo maschera **non è in stato running**: il SO può scegliere se aggiungere il segnale a una **lista di segnali in attesa** o **scartarlo**.

## 4.4 Terminazione dei thread

- Terminazione **normale**: il thread conclude la sua esecuzione (ritorno dalla funzione o `pthread_exit`) e il SO può rimuoverlo immediatamente.
- Terminazione **prematura**: per un'**eccezione**, o per un **segnale di cancellazione** proveniente da un altro processo o thread (`pthread_cancel`).
- La cancellazione può essere:
  - **asincrona** (immediata) o **differita** (ai *cancellation point*);
  - controllata da stato `PTHREAD_CANCEL_ENABLE`/`DISABLE` e tipo `PTHREAD_CANCEL_DEFERRED`/`ASYNCHRONOUS`.

## 4.5 POSIX e Pthread

- I thread che usano le API di threading POSIX sono detti **Pthread** (standard per thread in C su Linux, macOS, ecc.).
- POSIX stabilisce che **registri del processore, stack e maschera del segnale** siano memorizzati **individualmente per ogni thread**, e che ogni altra informazione sulle risorse sia **globalmente accessibile** a tutti i thread del processo.
- Un **segnale sincrono** generato da un'eccezione (es. accesso illegale alla memoria) è inoltrato **solo a quel thread**.
- Un segnale **non specifico di un thread** (es. `kill`, terminazione del processo) è inoltrato dalla libreria di threading al **thread che non lo maschera**.
- Le maschere sono individuali, ma i **gestori dei segnali sono comuni** a tutti i thread.

Esempio:

```c
#include <pthread.h>
#include <stdio.h>

void *worker(void *arg) {
    int id = *(int *)arg;
    printf("Thread %d\n", id);
    return NULL;
}

int main(void) {
    pthread_t t;
    int id = 1;
    pthread_create(&t, NULL, worker, &id);
    pthread_join(t, NULL);
    return 0;
}
```

Compilazione: `gcc prog.c -pthread`.
Funzioni principali: `pthread_create`, `pthread_join`, `pthread_detach`, `pthread_exit`, `pthread_cancel`, `pthread_self`, `pthread_mutex_*`, `pthread_cond_*`.

## Approfondimenti (non nel PDF)

### Thread in Java

Due modi per definire un thread:

```java
// 1) estendere Thread
class MioThread extends Thread {
    public void run() {
        System.out.println("Eseguo in " + getName());
    }
}
new MioThread().start();

// 2) implementare Runnable
class MioRunnable implements Runnable {
    public void run() {
        System.out.println("Eseguo");
    }
}
new Thread(new MioRunnable()).start();
```

- **`start()`** crea il thread e invoca `run()`; chiamare direttamente `run()` esegue nel thread corrente.
- **`join()`** attende la terminazione; **`sleep(ms)`** sospende.
- **`synchronized`** protegge una sezione critica (lock implicito sull'oggetto).
- **`wait()` / `notify()` / `notifyAll()`** per la coordinazione (da chiamare dentro un blocco `synchronized`).
- **`volatile`** garantisce la visibilità delle modifiche tra thread.

### Thread in Linux

- Linux non distingue concettualmente processi e thread: entrambi sono **task**.
- `clone()` crea un task con flag che decidono cosa condividere:
  - `CLONE_VM` -> spazio di indirizzi;
  - `CLONE_FILES` -> file descriptor;
  - `CLONE_FS` -> informazioni sul file system;
  - `CLONE_SIGHAND` -> gestori dei segnali;
  - `CLONE_THREAD` -> stesso thread group.
- `pthread_create` è implementato sopra `clone`.

## Riepilogo per l'esame

- Thread = unità di esecuzione leggera dentro un processo; condivide spazio di indirizzi, heap, globali, file descriptor e handler dei segnali; ha **registri, stack, maschera dei segnali, TSD** propri.
- Vantaggi: leggerezza, parallelismo, cooperazione; svantaggi: nessun isolamento, necessità di sincronizzazione.
- Stati: born, ready, running, blocked (I/O), waiting (evento), sleeping, dead.
- Modelli: **molti a uno** (utente), **uno a uno** (kernel), **molti a molti** (ibrido).
- Segnali: sincroni vs asincroni; maschera per thread, handler comuni; con molti-a-molti il segnale può restare in attesa o essere scartato.
- Terminazione: normale, per eccezione o cancellazione (asincrona/differita).
- Pthreads: `create`, `join`, `detach`, `cancel`, mutex e condition variable. Java: `Thread`/`Runnable`, `start`, `join`, `synchronized`, `wait/notify`. Linux: thread come task creati con `clone`.

## Autoverifica

1. Cosa condividono e cosa non condividono due thread dello stesso processo?
2. Perché i thread sono più leggeri dei processi?
3. Confronta thread user-level e kernel-level.
4. Differenza tra `start()` e `run()` in Java?
5. Quando si usa `join()`?
6. Come implementa Linux i thread?
7. Quali sono gli stati di un thread e quali eventi provocano le transizioni?
8. Cosa significano le associazioni molti-a-uno, uno-a-uno e molti-a-molti?
9. Perché il mascheramento dei segnali è più complesso nel modello molti-a-molti?
10. A quale thread viene inoltrato un segnale sincrono da eccezione? E un segnale `kill` del processo?
11. Differenza tra cancellazione asincrona e differita?
