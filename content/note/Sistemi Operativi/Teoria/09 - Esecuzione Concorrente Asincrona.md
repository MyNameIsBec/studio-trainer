# 09 - Esecuzione Concorrente Asincrona

[[Sistemi Operativi/Teoria/08 - Linux|← 08 - Linux]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/10 - Deadlock e Posticipazione Indefinita|10 - Deadlock e Posticipazione Indefinita →]]

**Capitolo PDF:** 9 (pp. 28–38)
**Argomenti:** thread concorrenti e asincroni, mutua esclusione, produttore/consumatore in Java, sezioni critiche, algoritmo di Dekker (5 versioni), Peterson, bakery di Lamport, test-and-set, swap, semafori (binari, contatori, implementazione).

---

Se in un sistema esistono più thread contemporaneamente, questi si dicono **concorrenti**. Due thread concorrenti possono essere eseguiti in modo completamente indipendente oppure possono **cooperare**. Si definiscono **asincroni** i thread che agiscono indipendentemente, ma che possono comunque comunicare o sincronizzarsi occasionalmente per cooperare nello svolgimento di qualche lavoro.

## 9.1 Mutua esclusione

Molti thread concorrenti possono **leggere** dati simultaneamente senza difficoltà. I problemi iniziano quando un thread legge o scrive un dato che un altro thread sta **modificando**, portando spesso a risultati indeterminati. Per risolverli bisogna garantire a ogni thread un **accesso esclusivo**: mentre un thread incrementa la variabile condivisa, tutti gli altri che vogliono fare la stessa operazione devono attendere; al termine uno dei thread in attesa ottiene il permesso di procedere. Questo modo di procedere si chiama **serializzazione dell'accesso** alla variabile condivisa, e la situazione si chiama **mutua esclusione**.

### 9.1.1 Multithreading in Java parte 2: schema produttore/consumatore

Nello schema **produttore/consumatore** il produttore genera dati e li memorizza in un **oggetto condiviso**; il consumatore li legge da tale oggetto. L'esempio Java mostra gli **errori logici** che si verificano se gli accessi di thread multipli ai dati condivisi non sono sincronizzati.

```java
// Buffer.java - interfaccia per accedere ai dati del buffer
public interface Buffer {
    public void set(int value); // inserisce un valore nel Buffer
    public int get();           // restituisce un valore dal Buffer
}
```

```java
// UnSyncBuffer: un singolo intero condiviso, accessibile da produttore e consumatore
public class UnSyncBuffer implements Buffer {
    private int buffer = -1; // condiviso fra Producer e Consumer
    public void set(int value) {
        System.err.println(Thread.currentThread().getName() + " writes " + value);
        buffer = value;
    }
    public int get() {
        System.err.println(Thread.currentThread().getName() + " reads " + buffer);
        return buffer;
    }
}
```

```java
public class Producer extends Thread {
    private Buffer sharedLocation; // riferimento all'oggetto condiviso
    public Producer(Buffer shared) {
        super("Producer");
        sharedLocation = shared;
    }
    // run memorizza i valori da 11 a 20 nel Buffer condiviso
    public void run() {
        for (int count = 11; count <= 20; count++) {
            // dorme da 0 a 3 secondi, poi scrive nel Buffer
            try {
                Thread.sleep((int) (Math.random() * 3001));
                sharedLocation.set(count); // scrive nel buffer
            } catch (InterruptedException exception) {
                exception.printStackTrace();
            }
        }
        System.err.println(getName() + " done producing.\nTerminating " + getName() + ".");
    }
}
```

```java
public class Consumer extends Thread {
    private Buffer sharedLocation;
    public Consumer(Buffer shared) {
        super("Consumer");
        sharedLocation = shared;
    }
    // legge il valore di sharedLocation dieci volte e ne somma i valori
    public void run() {
        int sum = 0;
        for (int count = 1; count <= 10; ++count) {
            try {
                Thread.sleep((int) (Math.random() * 3001)); // dorme 0-3 s
                sum += sharedLocation.get();
            } catch (InterruptedException exception) {
                exception.printStackTrace();
            }
        }
        System.err.println(getName() + " read values totaling: " + sum
            + ".\nTerminating " + getName() + ".");
    }
}
```

```java
// SharedBufferTest crea thread produttore e consumatore, senza sincronizzazione
public class SharedBufferTest {
    public static void main(String[] args) {
        Buffer sharedLocation = new UnSyncBuffer(); // oggetto condiviso
        Producer producer = new Producer(sharedLocation);
        Consumer consumer = new Consumer(sharedLocation);
        producer.start();
        consumer.start();
    }
}
```

Poiché produttore e consumatore dormono per tempi casuali e non si sincronizzano, il consumatore può **leggere più volte lo stesso valore** (prima che il produttore ne scriva uno nuovo) oppure **perdere valori** (il produttore sovrascrive prima che vengano letti): la somma finale dei valori letti è quindi non deterministica. Per approfondire thread in Java vedi [[Sistemi Operativi/Teoria/04 - Thread|Thread]].

### 9.1.2 Sezioni critiche

Quando i thread effettuano operazioni che non creano conflitti (es. lettura di una variabile) il sistema deve permettere loro di procedere **concorrentemente**. Quando un thread accede a una variabile condivisa **modificabile**, si dice che è in una **sezione critica** (o **regione critica**, CS). Il sistema assicura che **un solo thread alla volta** possa eseguire le istruzioni relative a una particolare risorsa nella sua sezione critica. Se un thread tenta di entrare mentre un altro vi si trova già, deve **attendere (WAIT)**; quando un thread esce dalla CS lo **notifica (NOTIFY)** e un altro thread in attesa può entrare.

Requisiti di una buona soluzione al problema della sezione critica:

1. **Mutua esclusione**: al massimo un thread nella CS.
2. **Progresso**: se nessuno è nella CS e qualcuno vuole entrare, la scelta non può essere rimandata all'infinito; solo i thread fuori dalla CS partecipano alla decisione.
3. **Attesa limitata (bounded waiting)**: nessun thread può essere rimandato all'infinito (niente starvation / posticipazione indefinita).

### 9.1.3 Primitive per la mutua esclusione

I costrutti `enterMutualExclusion()` e `exitMutualExclusion()` incapsulano la sezione critica di un thread: un thread, prima di entrare nella propria CS, esegue `enterMutualExclusion()`; per uscirne esegue `exitMutualExclusion()`.

## 9.2 Soluzioni software al problema della mutua esclusione

### 9.2.1 Algoritmo di Dekker

Si esaminano alcune versioni implementative; **ognuna contiene un problema che la successiva risolve**. Nel codice, `T1` e `T2` sono i due thread; `startThreads()` li avvia.

**Prima versione (turno unico)**

Usa una sola variabile condivisa (`threadNumber`) per indicare di chi è il turno. Il Thread 1 aspetta finché la variabile non diventa 1, esegue la CS e poi la imposta a 2 per far passare il Thread 2.

```java
// System:
int threadNumber = 1;
startThreads(); // initialize and launch threads

// Thread T1:                          // Thread T2:
void main() {                          void main() {
  while (!done) {                        while (!done) {
    while (threadNumber == 2);             while (threadNumber == 1);
                // enterMutualExclusion                // enterMutualExclusion
    // critical section code               // critical section code
    threadNumber = 2;                      threadNumber = 1;
                // exitMutualExclusion                 // exitMutualExclusion
    // code outside critical section       // code outside critical section
  } // end outer while                   } // end outer while
} // end Thread T1                     } // end Thread T2
```

*Problema*: i thread sono costretti ad **alternarsi**. Se un processo perde tempo o non ha bisogno di accedere alla CS, l'altro non può entrare nella propria: un thread **fuori** dalla CS blocca l'altro.

**Seconda versione (due variabili "dentro")**

Invece di un solo turno, usa due variabili booleane (`t1Inside`, `t2Inside`) che indicano se un thread si trova nella CS. Un thread aspetta che l'altro sia fuori, poi imposta la propria variabile a true ed entra.

```java
// System:
boolean t1Inside = false;
boolean t2Inside = false;
startThreads();

// Thread T1:                          // Thread T2:
while (!done) {                        while (!done) {
  while (t2Inside);                      while (t1Inside);
  t1Inside = true;     // enter           t2Inside = true;     // enter
  // critical section code                // critical section code
  t1Inside = false;    // exit            t2Inside = false;    // exit
  // code outside critical section       // code outside critical section
}                                      }
```

*Problema*: **non garantisce la mutua esclusione**. Se avviene un context switch esattamente dopo che entrambi hanno controllato che l'altro è fuori (variabili a false), entrambi imposteranno la propria variabile a true ed entreranno insieme nella CS.

**Terza versione (flag di intenzione)**

Introduce una flag `t1WantsToEnter` per T1 (e `t2WantsToEnter` per T2): posta a true esprime la volontà di entrare in CS. T1 imposta la flag **prima** di controllare l'altra; se `t2WantsToEnter` è false, T1 entra e impedisce a T2 di fare lo stesso. La mutua esclusione è garantita.

```java
// System:
boolean t1WantsToEnter = false;
boolean t2WantsToEnter = false;
startThreads();

// Thread T1:                          // Thread T2:
while (!done) {                        while (!done) {
  t1WantsToEnter = true;                 t2WantsToEnter = true;
  while (t2WantsToEnter);                while (t1WantsToEnter);
  // critical section code               // critical section code
  t1WantsToEnter = false;                t2WantsToEnter = false;
  // code outside critical section       // code outside critical section
}                                      }
```

*Problema*: se ogni thread imposta la propria variabile **prima** di eseguire il test del `while`, ciascuno trova l'altra variabile impostata e rimane **per sempre bloccato** nel `while`: **deadlock** (blocco critico) tra due processi.

**Quarta versione (rinuncia temporanea con attesa casuale)**

Invece di aspettare e basta, quando entra nel `while` il thread imposta che **non vuole più entrare**, aspetta un **tempo casuale** e poi reimposta che vuole entrare: prima o poi uno dei due troverà l'altro a false e potrà entrare.

```java
// Thread T1:                              // Thread T2:
while (!done) {                            while (!done) {
  t1WantsToEnter = true;                     t2WantsToEnter = true;
  while (t2WantsToEnter) {                   while (t1WantsToEnter) {
    t1WantsToEnter = false;                    t2WantsToEnter = false;
    // wait for random time                    // wait for random time
    t1WantsToEnter = true;                     t2WantsToEnter = true;
  } // end while                             } // end while
  // critical section code                   // critical section code
  t1WantsToEnter = false;                    t2WantsToEnter = false;
  // code outside critical section           // code outside critical section
}                                          }
```

*Problema*: si rischia che entrambi continuino a **resettarsi a vicenda**, entrando in un loop infinito; non si sa quanto tempo ci vorrà per risolvere la situazione (se si è sfortunati, anche per sempre). È la **posticipazione indefinita** (vedi [[Sistemi Operativi/Teoria/10 - Deadlock e Posticipazione Indefinita|Deadlock e Posticipazione Indefinita]]).

**Quinta e ultima versione (Dekker: intenzione + turno)**

Unisce l'idea di **intenzione** (`WantsToEnter`) con il concetto di **turno** per risolvere i conflitti, tramite la variabile `favoredThread` (il thread "favorito"). Se entrambi vogliono entrare, vince il favorito; l'altro deve farsi da parte, impostare la propria intenzione a false e aspettare che il favorito finisca e gli ceda il turno.

```java
// System:
int favoredThread = 1;
boolean t1WantsToEnter = false;
boolean t2WantsToEnter = false;
startThreads();

// Thread T1:
while (!done) {
  t1WantsToEnter = true;
  while (t2WantsToEnter) {
    if (favoredThread == 2) {
      t1WantsToEnter = false;
      while (favoredThread == 2);   // busy wait
      t1WantsToEnter = true;
    } // end if
  } // end while
  // critical section code
  favoredThread = 2;
  t1WantsToEnter = false;
  // code outside critical section
} // end outer while

// Thread T2 (simmetrico):
while (!done) {
  t2WantsToEnter = true;
  while (t1WantsToEnter) {
    if (favoredThread == 1) {
      t2WantsToEnter = false;
      while (favoredThread == 1);   // busy wait
      t2WantsToEnter = true;
    } // end if
  } // end while
  // critical section code
  favoredThread = 1;
  t2WantsToEnter = false;
  // code outside critical section
} // end outer while
```

Questa soluzione **funziona**: garantisce la mutua esclusione e previene sia il **deadlock** sia la **posticipazione indefinita**. È però complessa e limitata a **2 thread**.

Riassunto delle cinque versioni:

| Versione | Idea | Difetto |
|---|---|---|
| 1 | turno unico (`threadNumber`) | alternanza forzata: un thread fuori dalla CS blocca l'altro |
| 2 | `t1Inside` / `t2Inside` | viola la mutua esclusione (context switch dopo il test) |
| 3 | flag `WantsToEnter` impostata prima del test | deadlock (entrambi bloccati nel `while`) |
| 4 | rinuncia e attesa casuale | posticipazione indefinita (livelock) |
| 5 | intenzione + `favoredThread` | nessuno: soluzione corretta (solo 2 thread) |

### 9.2.2 Algoritmo di Peterson

Soluzione **più semplice ed elegante** di Dekker per la mutua esclusione tra due thread. Si basa sugli stessi principi ma in forma più compatta: due variabili booleane (`wantsToEnter`) che indicano la volontà di entrare e una variabile aggiuntiva (`favoredThread`) che stabilisce chi ha la precedenza.

Funzionamento: prima di entrare nella CS, ogni thread **segnala la propria intenzione** (`wantsToEnter = true`) e **assegna all'altro thread la priorità** tramite `favoredThread`. Poi entra in un ciclo di **attesa attiva** (spinlock) nel quale rimane finché **anche l'altro** desidera entrare **e** ha la precedenza. Un thread entra quindi solo se l'altro non è interessato oppure se è il suo turno. Alla fine della CS imposta la propria `wantsToEnter` a false, facendo decadere la condizione di attesa dell'altro.

```java
// System:
int favoredThread = 1;
boolean t1WantsToEnter = false;
boolean t2WantsToEnter = false;
startThreads(); // initialize and launch

// Thread T1:
void main() {
  while (!done) {
    t1WantsToEnter = true;
    favoredThread = 2;
    while (t2WantsToEnter && favoredThread == 2);
    // critical section code
    t1WantsToEnter = false;
    // code outside critical section
  } // end while
} // end Thread T1

// Thread T2:
void main() {
  while (!done) {
    t2WantsToEnter = true;
    favoredThread = 1;
    while (t1WantsToEnter && favoredThread == 1);
    // critical section code
    t2WantsToEnter = false;
    // code outside critical section
  } // end while
} // end Thread T2
```

Forma generale per il thread `i` con avversario `j`:

```c
flag[i] = true;
turn = j;
while (flag[j] && turn == j) ;  // attesa
// sezione critica
flag[i] = false;
```

**Limite** rispetto a Dekker: se si vuole forzare una certa **fairness** (equità) nella zona critica, con Peterson non è possibile. Inoltre funziona solo con **2 thread**: cosa succede con n?

### 9.2.3 Mutua esclusione tra n-thread

L'**algoritmo del panificio (o salumeria)** di **Lamport** risolve la mutua esclusione tra **n thread** basandosi su un modello a "numerini": in un panificio un commesso serve i clienti uno alla volta; ogni cliente prende un numero e viene servito in **ordine crescente**.

Strutture dati globali:

- `choosing[n]`: array di booleani che indica se un thread sta **scegliendo** il proprio biglietto;
- `ticket[n]`: array di interi, il **numero** assegnato a ciascun thread (inizializzato a 0).

```java
// System:
boolean choosing[n];  // quali thread stanno prendendo un biglietto
int ticket[n];        // valore del biglietto di ciascun thread, inizializzato a 0

startThreads(); // initialize and launch all threads

// Thread Tx:
void main() {
  x = threadNumber(); // numero del thread corrente

  while (!done) {
    // prende un biglietto
    choosing[x] = true;                // inizio scelta
    ticket[x] = maxValue(ticket) + 1;
    choosing[x] = false;               // fine scelta

    // aspetta che venga chiamato il proprio numero
    for (int i = 0; i < n; i++) {
      if (i == x) {
        continue; // non serve controllare il proprio biglietto
      }

      // attesa attiva finché il thread i sta scegliendo
      while (choosing[i] != false);

      // attesa attiva finché il proprio biglietto è il più basso
      while (ticket[i] != 0 && ticket[i] < ticket[x]);

      // spareggio: a parità di biglietto vince il numero di thread minore
      if (ticket[i] == ticket[x] && i < x) {
        // ciclo finché il thread i non esce dalla sua CS
        while (ticket[i] != 0); // busy wait
      }
    } // end for

    // critical section code

    ticket[x] = 0; // exitMutualExclusion

    // code outside critical section
  } // end while
} // end Thread Tx
```

Quando un thread vuole entrare imposta `choosing[x] = true`, calcola il proprio biglietto come **massimo dei ticket esistenti più uno** (`maxValue(ticket) + 1`) e poi imposta `choosing[x] = false`. Il thread con il biglietto di valore **più basso** accede alla CS. A parità di ticket, lo **spareggio** avviene in base al `threadNumber` (il minore passa per primo; ordinamento lessicografico di `(ticket, id)`). All'uscita dalla CS il ticket viene riportato a 0.

## 9.3 Soluzioni hardware al problema della mutua esclusione

Implementare la mutua esclusione in **hardware** può migliorare le prestazioni e ridurre i tempi di sviluppo: non è necessario ricorrere a complesse soluzioni software come l'algoritmo di Lamport.

### 9.3.1 Disabilitazione delle interruzioni

La **preemption** permette ai thread di accedere ai dati condivisi in modo asincrono, e ciò può causare errori. Un modo semplice per imporre la mutua esclusione è **disabilitare (mascherare) le interruzioni**, impedendo che il thread in esecuzione venga interrotto.

- Funziona **solo su sistemi monoprocessore** (non su multicore).
- Può causare un **deadlock**; è system-wide e non scalabile.
- Si usa **raramente**.

### 9.3.2 Istruzione test and set

Un'altra soluzione consiste nell'usare **istruzioni in linguaggio macchina** che eseguano le primitive di mutua esclusione in modo **indivisibile**: tali istruzioni sono dette **atomiche**. Si parla anche di operazione **leggi-modifica-scrivi (RMW)**: il processore legge un valore dalla memoria, lo modifica nei suoi registri e riscrive il valore modificato in memoria senza interruzioni. Le istruzioni macchina **non garantiscono da sole** la mutua esclusione: il software deve usarle correttamente (ad esempio incorporando thread preferenziali per evitare il rinvio indefinito).

```java
// System:
boolean occupied = false;
startThreads(); // initialize and launch both threads

// Thread T1:
void main() {
  boolean p1MustWait = true;
  while (!done) {
    while (p1MustWait) {
      testAndSet(p1MustWait, occupied);
    }
    // critical section code
    p1MustWait = true;
    occupied = false;
    // code outside critical section
  }
}

// Thread T2: identico, con p2MustWait
void main() {
  boolean p2MustWait = true;
  while (!done) {
    while (p2MustWait) {
      testAndSet(p2MustWait, occupied);
    }
    // critical section code
    p2MustWait = true;
    occupied = false;
    // code outside critical section
  }
}
```

L'istruzione `testAndSet(a, b)` legge il valore di `b` (true o false), lo **copia in `a`** e pone `b` a **true**, il tutto atomicamente.

Con TSL si realizza uno **spin lock**:

```c
while (TestAndSet(&lock)) ;  // attesa attiva
// sezione critica
lock = false;
```

Lo spin lock attende in **busy waiting**: efficiente se l'attesa è breve, spreca CPU se è lunga.

### 9.3.3 Istruzioni swap

L'istruzione `swap(a, b)` carica in un registro temporaneo il valore di `b`, copia il valore di `a` in `b` e poi il valore del registro temporaneo in `a`: **scambia atomicamente** due valori. Lo swap è più comunemente implementato su architetture multiple.

```java
// System:
boolean occupied = false;
startThreads(); // initialize and launch both threads

// Thread T1:
void main() {
  boolean p1MustWait = true;
  while (!done) {
    do {
      swap(p1MustWait, occupied);
    } while (p1MustWait);

    // critical section code
    p1MustWait = true;
    occupied = false;
    // code outside critical section
  }
}

// Thread T2: identico, con p2MustWait
void main() {
  boolean p2MustWait = true;
  while (!done) {
    do {
      swap(p2MustWait, occupied);
    } while (p2MustWait);

    // critical section code
    p2MustWait = true;
    occupied = false;
    // code outside critical section
  }
}
```

## 9.4 Semafori

Un altro meccanismo per la mutua esclusione è il **semaforo**: contiene una **variabile protetta** di tipo intero che, dopo l'inizializzazione, è leggibile e modificabile **solo** tramite due operazioni, **P** e **V**. Un thread chiama **P (wait)** quando vuole entrare nella propria CS e **V (signal)** quando vuole lasciarla.

```c
P(S):  S = S - 1;
       if (S < 0) block();     // il thread si blocca

V(S):  S = S + 1;
       if (S <= 0) wakeup();   // risveglia un thread in attesa
```

### 9.4.1 Mutua esclusione con i semafori

I **semafori binari** consentono l'accesso a **un solo thread alla volta** nella CS.

- **wait**: se nessun thread è in attesa, il thread entra nella CS e la variabile protetta viene decrementata (a 0).
- **signal**: indica che il thread è fuori dalla CS e incrementa la variabile protetta (da 0 a 1); un thread in attesa (se presente) può ora entrare.

```java
// System:
// Crea un semaforo S inizializzato a 1
Semaphore occupied = 1;
startThreads(); // initialize and launch both threads

// Thread Tx:
void main() {
  while (!done) {
    P(occupied);   // wait operation
    // critical section code
    V(occupied);   // signal operation
    // code outside critical section
  }
}
```

(Nel PDF il Listing 8 ha per errore la didascalia "Istruzione swap": è la mutua esclusione con semafori.)

### 9.4.2 Sincronizzazione tra thread basata su semafori

I semafori servono anche a **notificare eventi** ad altri thread. Nella relazione produttore/consumatore:

- il produttore entra nella sua CS per produrre il valore;
- il consumatore è **bloccato** finché il produttore non ha terminato, poi entra nella sua CS per leggere il valore;
- il produttore non può aggiornare il valore finché non è stato **consumato**.

Un semaforo inizializzato a 0 può far attendere un thread fino a un evento:

```c
// thread A
P(evento);     // prosegue solo dopo V(evento)

// thread B
// ... evento ...
V(evento);
```

Esempio Java con `java.util.concurrent.Semaphore`: due thread stampano messaggi e vogliamo che la stampa non sia interrotta fino al termine.

```java
public class SimpleSemaphore {
    public static void main(String args[]) throws Exception {
        // primo parametro: numero di permits (1 = semaforo binario, disponibile/non disponibile)
        // secondo parametro: fairness
        //   true  -> politica FIFO per decidere quale thread in attesa accede non appena il lock è disponibile
        //   false -> la politica è decisa dalla JVM
        Semaphore sem = new Semaphore(1, true);

        Thread thread_A = new Thread(new SynchroPrint(sem, " message from A"));
        Thread thread_B = new Thread(new SynchroPrint(sem, " message from B"));

        thread_A.start();
        thread_B.start();

        thread_A.join();
        thread_B.join();
    }
}

class SynchroPrint extends Thread {
    Semaphore semaphore;
    String message;

    public SynchroPrint(Semaphore s, String m) {
        semaphore = s;
        message = m;
    }

    public void run() {
        try {
            semaphore.acquire();   // (commentare per mostrare il comportamento senza lock)
            for (int i = 1; i <= 1000; i++) {
                System.out.println(message + " : " + i);
                Thread.sleep(300);
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
        semaphore.release();       // (commentare per mostrare il comportamento senza lock)
    }
}
```

Per il problema produttore/consumatore si usano **due semafori**, uno per il produttore e uno per il consumatore (sarebbe errato implementarlo con un singolo semaforo). Ogni semaforo protegge l'accesso al buffer condiviso: il semaforo del produttore protegge il caso di **buffer pieno**, quello del consumatore il caso di **buffer vuoto**.

Soluzione classica con buffer limitato di capacità N:

```c
semaphore empty = N;   // posti liberi
semaphore full  = 0;   // elementi presenti
semaphore mutex = 1;   // accesso al buffer

// Produttore
P(empty);
P(mutex);
// inserisci
V(mutex);
V(full);

// Consumatore
P(full);
P(mutex);
// preleva
V(mutex);
V(empty);
```

> L'ordine dei `P` è importante: prima i semafori di conteggio, poi il mutex, altrimenti si rischia il deadlock.

### 9.4.3 Semafori contatori

Un **semaforo contatore** è inizializzato a un valore **maggiore di zero** (comunemente maggiore di uno). È utile quando una risorsa deve essere allocata da un **pool di risorse identiche**: ogni operazione **P** decrementa il semaforo di 1 (una risorsa è stata rimossa dal pool ed è usata da un thread); ogni operazione **V** lo incrementa di 1 (un thread ha rilasciato una risorsa, allocabile a un altro).

### 9.4.4 Implementazione dei semafori

I semafori possono essere implementati a livello di **applicazione** o di **kernel**.

- A livello applicativo si usa spesso il **busy waiting**.
- A livello kernel si può **evitare il busy waiting**: i semafori **bloccano** i thread in attesa finché non sono pronti.
- Le implementazioni kernel possono **disabilitare gli interrupt** e garantiscono l'accesso esclusivo ai semafori; devono prestare attenzione a prestazioni scadenti e **deadlock**.
- Per i sistemi **multiprocessore** serve un approccio più sofisticato.

## Approfondimenti (non nel PDF)

- **Variante semaforo mutex / contatore**: semaforo binario = mutex (0/1); semaforo contatore con valore iniziale N permette fino a N accessi contemporanei.
- **Cosa succede se si omette una V?** Un thread in attesa dopo una `P` non verrà mai svegliato: deadlock. Se si omette una `P`, la mutua esclusione non è garantita (vedi [[Sistemi Operativi/Teoria/11 - Programmazione Concorrente|Programmazione Concorrente]] per i monitor).
- **Problemi classici di sincronizzazione**:
  - **Produttore/consumatore** (buffer limitato).
  - **Readers/writers**: più lettori possono accedere contemporaneamente, ma uno scrittore ha accesso esclusivo; varianti con priorità ai lettori o agli scrittori (rischio di starvation).
  - **Filosofi a cena**: 5 filosofi e 5 bacchette; soluzioni con semafori, ordinamento delle risorse, oppure un cameriere (semaforo che limita a 4 i filosofi al tavolo).
- **Peterson e Dekker in sintesi**: entrambi usano intenzione + turno; Peterson è più compatto ma non permette di imporre fairness.

## Riepilogo per l'esame

- Sezione critica: codice che accede a dati condivisi modificabili; requisiti: **mutua esclusione, progresso, attesa limitata**.
- Dekker: 5 versioni successive (turno, flag "inside", flag "wants", rinuncia casuale, intenzione + favorito); solo l'ultima è corretta, ma solo per 2 thread.
- Peterson: `wantsToEnter` + `favoredThread` assegnato all'**altro**; più semplice di Dekker; 2 thread; non permette fairness forzata.
- Lamport (bakery): n thread, array `choosing` e `ticket`, spareggio per id minore.
- Hardware: disabilitazione interrupt (solo monoprocessore, rara), **testAndSet** e **swap** (atomiche, RMW) -> spin lock.
- **Semafori**: `P/wait`, `V/signal`; binari (mutex) e contatori (pool di risorse); implementazione applicativa (busy waiting) o kernel (blocco dei thread).
- Produttore-consumatore con semafori: `empty`, `full`, `mutex`.

## Autoverifica

1. Enuncia i tre requisiti della sezione critica.
2. Spiega l'algoritmo di Peterson.
3. Differenza tra semaforo binario e contatore?
4. Cosa succede se si omette `V` in un semaforo?
5. Scrivi la soluzione produttore-consumatore con i semafori.
6. Cos'è uno spin lock e quando conviene?
7. Qual è il difetto di ciascuna delle prime quattro versioni dell'algoritmo di Dekker?
8. Perché nel programma Java del produttore/consumatore senza sincronizzazione i valori letti possono essere ripetuti o persi?
9. A cosa servono gli array `choosing` e `ticket` nell'algoritmo di Lamport e come si risolve la parità di ticket?
10. Cosa fanno atomicamente `testAndSet(a,b)` e `swap(a,b)`? Perché la disabilitazione degli interrupt non va bene su multiprocessore?
11. Perché per il produttore/consumatore servono due semafori e non uno?
12. In cosa differisce l'implementazione dei semafori a livello applicativo da quella a livello kernel?
