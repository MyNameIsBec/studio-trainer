# 11 - Programmazione Concorrente

[[Sistemi Operativi/Teoria/10 - Deadlock e Posticipazione Indefinita|← 10 - Deadlock e Posticipazione Indefinita]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/12 - Linux Scripting|12 - Linux Scripting →]]

**Capitolo PDF:** 11 (pp. 41–43)
**Argomenti:** limiti dei semafori, monitor, variabili condition (signal-and-exit / signal-and-continue), allocazione di risorse con monitor, buffer circolare, lettori e scrittori, monitor in Java (`synchronized`, `wait`, `notify`, `notifyAll`, entry set e wait set).

Esercizi collegati: [[Sistemi Operativi/Esercizi/Esercizi - Monitor|Esercizi sui monitor]] e [[Sistemi Operativi/Esercizi/Esercizi - Thread in C e Java|Esercizi su thread in C e Java]].

---

L'approccio basato sui **semafori** non è esente da difetti:

- Se si **omette una `P`** quando serve, la **mutua esclusione non è garantita**.
- Se si **omette una `V`** quando serve, un thread in attesa dopo una `P` va incontro a **deadlock**.
- Un thread può attendere **su un solo semaforo alla volta**: due thread possono detenere ciascuno una risorsa che l'altro sta aspettando (**deadlock**).
- La correttezza dipende interamente dal programmatore: i semafori sono facili da usare male.

Servono quindi costrutti di livello più alto: i **monitor**.

## 11.1 Monitor

Un **monitor** è un **oggetto** che contiene i **dati** e le **procedure** necessarie per effettuare l'allocazione di una particolare **risorsa condivisa riusabile serialmente**.

- Più thread possono aver bisogno di entrare nel monitor contemporaneamente, ma la **mutua esclusione è rigidamente forzata ai confini del monitor**: un solo thread alla volta è dentro.
- I dati del monitor sono **accessibili solo al suo interno** (information hiding): ai thread esterni l'accesso diretto è precluso.
- Il monitor non solo fornisce **accesso sincronizzato** alla risorsa, ma **incapsula anche le operazioni** sulla risorsa stessa.
- Un thread che trova il monitor occupato **attende**; un thread che esce può far proseguire uno di quelli in attesa.

| Semaforo | Monitor |
|---|---|
| Accesso esplicito con `P`/`V` | Mutua esclusione automatica ai confini del monitor |
| Il programmatore gestisce l'ordine delle operazioni | Il monitor incapsula dati e operazioni |
| Errori facili (`P`/`V` dimenticate) | Meno errori |

### 11.1.1 Variabile condition

Un thread all'interno di un monitor usa una **variabile condition** per attendere il verificarsi di una certa condizione. Le operazioni sono:

```
wait(conditionVariable)
signal(conditionVariable)
```

(oltre a `broadcast(c)` / `notifyAll`, che risveglia **tutti** i thread in attesa).

Le variabili condition sono **diverse dalle variabili convenzionali**:

- Ogni variabile condition ha una **coda associata**.
- Un thread che chiama **`wait`** su una variabile condition viene messo **nella sua coda** ed è **fuori dal monitor** (ne rilascia il lock), così un altro thread può entrare e chiamare `signal`. `wait` va chiamata solo dentro il monitor.
- Un thread che chiama **`signal`** fa sì che un thread in attesa su quella variabile sia **rimosso dalla coda** e **rientri nel monitor**. Se nessuno attende, il segnale non ha effetto.

Prima che il thread risvegliato possa rientrare nel monitor, il thread che ha chiamato `signal` deve **uscire** dal monitor. Esistono due varianti:

| Variante | Comportamento |
|---|---|
| **Signal-and-exit** | Il thread **esce immediatamente** dal monitor al momento della segnalazione. |
| **Signal-and-continue** | Il thread segnala la disponibilità ma **mantiene il lock** sul monitor finché non ne esce; il thread risvegliato deve attendere che il segnalante esca. |

> Regola d'oro: dopo il risveglio la condizione potrebbe non essere più vera (risvegli spuri, altri thread intervenuti), quindi si usa **`while` e non `if`** attorno a `wait`:

```c
// pseudo-monitor
while (!condizione) wait(c);
// usa la risorsa
signal(c);
```

### 11.1.2 Semplice allocazione delle risorse tramite monitor

Pseudocodice di un monitor per l'allocazione di una singola risorsa (Listing 9 del PDF):

```c
// monitor initialization (performed only once)
boolean inUse = false;     // simple state variable
Condition available;       // condition variable

// request resource
monitorEntry void getResource() {
    if (inUse) {           // is resource in use?
        wait(available);   // wait until available is signaled
    }
    inUse = true;          // indicate resource is now in use
}

// return resource
monitorEntry void returnResource() {
    inUse = false;         // indicate resource is not in use
    signal(available);     // signal a waiting thread to proceed
}
```

> Nota: l'`if` è corretto in un monitor **signal-and-exit** (il thread risvegliato trova certamente la risorsa libera). Con signal-and-continue, o in generale per sicurezza, conviene `while (inUse) wait(available);`.

### 11.1.3 Esempio di monitor per buffer circolare

**Produttore** e **consumatore** operano a velocità diverse. I dati prodotti sono memorizzati in un array di dimensione fissa che funge da **buffer circolare**:

- il produttore deposita i dati negli elementi successivi dell'array;
- il consumatore rimuove gli elementi nell'ordine in cui sono stati depositati (**FIFO**);
- il produttore può essere avanti di diversi elementi rispetto al consumatore;
- se il produttore riempie l'ultimo elemento, deve **"avvolgersi"** (wrap-around) e ricominciare dal primo.

Nella versione con contatore `occupiedSlots`:

- **Pieno**: `occupiedSlots == BUFFER_SIZE`; **vuoto**: `occupiedSlots == 0`.
- (Con soli indici `in`/`out` senza contatore: pieno se `(in + 1) % N == out`, vuoto se `in == out`.)
- Il monitor ha **due condizioni**: `hasData` (buffer non vuoto) e `hasSpace` (buffer non pieno).

Pseudocodice (Listing 10 del PDF):

```c
char circularBuffer[] = new char[BUFFER_SIZE]; // buffer
int writerPosition = 0;   // next slot to write to
int readerPosition = 0;   // next slot to read from
int occupiedSlots = 0;    // number of slots with data
Condition hasData;        // condition variable
Condition hasSpace;       // condition variable

// monitor entry called by producer to write data
monitorEntry void putChar(char slotData) {
    // wait on condition variable hasSpace if buffer is full
    if (occupiedSlots == BUFFER_SIZE) {
        wait(hasSpace);   // wait until hasSpace is signaled
    }
    // write character to buffer
    circularBuffer[writerPosition] = slotData;
    ++occupiedSlots;                                  // one more slot has data
    writerPosition = (writerPosition + 1) % BUFFER_SIZE;
    signal(hasData);      // signal that data is available
} // end putChar

// monitor entry called by consumer to read data
monitorEntry void getChar(outputParameter slotData) {
    // wait on condition variable hasData if the buffer is empty
    if (occupiedSlots == 0) {
        wait(hasData);    // wait until hasData is signaled
    } // end if

    // read character from buffer into output parameter slotData
    slotData = circularBuffer[readerPosition];
    occupiedSlots--;                                  // one fewer slots has data
    readerPosition = (readerPosition + 1) % BUFFER_SIZE;
    signal(hasSpace);     // signal that character has been read
} // end getChar
```

### 11.1.4 Esempio di monitor: lettori e scrittori

Nei sistemi di elaborazione è comune che ci siano thread **consumatori (lettori)** che leggono i dati senza modificarli, e thread **produttori (scrittori)** che li modificano.

- **Più lettori** possono accedere contemporaneamente ai dati condivisi.
- Gli **scrittori** devono avere **accesso esclusivo**.
- I lettori possono leggere finché: **nessun thread sta scrivendo** e **nessun scrittore è in attesa** di scrivere.
- Per evitare **ritardi indefiniti** (starvation), quando c'è uno scrittore in attesa tutti i thread in arrivo sono costretti ad attendere: il monitor rispetta la regola che **i thread segnalati vengono gestiti prima dei thread in arrivo**.
- I lettori iniziano a leggere secondo una **"reazione a catena"**: quando uno scrittore termina e segnala, un lettore entra, segnala a sua volta il lettore successivo, e così via finché tutti i lettori in attesa sono entrati.

Politiche possibili:

- **Priorità ai lettori**: i lettori non si bloccano finché c'è almeno un lettore attivo; gli scrittori possono soffrire **starvation**.
- **Priorità agli scrittori**: appena arriva uno scrittore, i nuovi lettori attendono (è la politica descritta sopra).
- **Fair**: alternanza tra lettori e scrittori per evitare starvation.

Implementazione con monitor: contatore `readers`, flag `writing`, condizioni `okToRead` / `okToWrite`.

## 11.2 Monitor Java

In Java **ogni oggetto ha un monitor associato**. La parola chiave **`synchronized`** impone la **mutua esclusione** (può entrare un solo thread alla volta) sull'oggetto.

- Quando un thread tenta di eseguire un metodo protetto da un monitor Java (dichiarato `synchronized`), deve prima entrare nell'**entry set** del monitor (detto anche **entry queue**): la coda dei thread in attesa di accedere al monitor. In assenza di contesa il thread entra subito; se un thread è già nel monitor, gli altri restano nell'entry set finché il monitor non torna disponibile.
- Un thread nel monitor che deve attendere una condizione chiama **`wait()`**: rilascia il lock sul monitor e viene posto nel **wait set**, la coda dei thread in attesa di rientrare nel monitor di quell'oggetto. Rimane nel wait set finché non riceve un signal da un altro thread.
- Le **variabili condition sono implicite** (una sola per oggetto): un thread può ricevere un signal, rientrare nel monitor e scoprire che la condizione attesa **non è ancora soddisfatta** (da qui il `while`).
- I signal si inviano con **`notify()`** e **`notifyAll()`**:
  - `notify()` risveglia **un singolo thread** del wait set (quale dipende dall'implementazione della JVM); dopo il segnale il thread torna in stato di esecuzione (runnable);
  - `notifyAll()` risveglia **tutti** i thread del wait set; poi lo **scheduler dei thread** determina quale acquisisce il monitor. È preferibile quando più di due thread accedono al monitor, o quando ci sono più condizioni.
- `wait()`, `notify()` e `notifyAll()` sono metodi di `Object` e devono essere chiamati **dentro un blocco/metodo `synchronized`**.

```java
class Buffer {
    private int[] dati;
    private int count = 0, in = 0, out = 0;

    public synchronized void produci(int v) throws InterruptedException {
        while (count == dati.length) wait();
        dati[in] = v;
        in = (in + 1) % dati.length;
        count++;
        notifyAll();
    }

    public synchronized int consuma() throws InterruptedException {
        while (count == 0) wait();
        int v = dati[out];
        out = (out + 1) % dati.length;
        count--;
        notifyAll();
        return v;
    }
}
```

> `notifyAll()` è più sicuro di `notify()` quando ci sono più condizioni/thread (qui produttori e consumatori attendono sullo stesso wait set).

```mermaid
flowchart LR
    E[Entry set] -->|monitor libero| M[Dentro il monitor]
    M -->|wait| W[Wait set]
    W -->|notify / notifyAll| E
    M -->|uscita| X[Fine]
```

## Riepilogo per l'esame

- I semafori sono error-prone (P/V dimenticate, un solo semaforo alla volta) → **monitor**.
- Il monitor incapsula dati + procedure e garantisce **mutua esclusione** ai suoi confini.
- Le **variabili condition** (`wait`/`signal`) hanno una coda propria; `wait` rilascia il monitor. Varianti: **signal-and-exit** e **signal-and-continue**.
- Usare **`while`** (non `if`) attorno a `wait`.
- Esempi tipici: allocazione di risorsa, **buffer circolare** (`hasData`/`hasSpace`, `% BUFFER_SIZE`), **lettori/scrittori** (reazione a catena, politiche di priorità).
- In Java: `synchronized` + `wait`/`notify`/`notifyAll`; **entry set** e **wait set**; condition implicite.

## Autoverifica

1. Quali sono i limiti dei semafori?
2. Cos'è un monitor e perché garantisce la mutua esclusione?
3. Differenza tra `wait` su semaforo e `wait` su variabile condition?
4. Perché si usa `while` invece di `if` attorno a `wait`?
5. Differenza tra `notify` e `notifyAll`?
6. Descrivi il problema readers/writers e una possibile politica.
7. Qual è la differenza tra monitor signal-and-exit e signal-and-continue?
8. Cosa sono l'entry set e il wait set di un monitor Java?
9. Perché in Java le variabili condition sono dette implicite e che conseguenza ha?
10. Nel buffer circolare con `occupiedSlots`, quali due condizioni servono e chi le segnala?
11. Cosa si intende per "reazione a catena" nei lettori?
