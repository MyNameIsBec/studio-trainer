# 07 - Gestione della Memoria Virtuale

[[Sistemi Operativi/Teoria/06 - Organizzazione della Memoria Virtuale|← 06 - Organizzazione della Memoria Virtuale]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/08 - Linux|08 - Linux →]]

**Capitolo PDF:** 7 (pp. 22–25 stampate, PDF 23–26)
**Argomenti:** strategie di fetch e sostituzione, località, paginazione a richiesta e a previsione, page fault, algoritmi di sostituzione (RAND, FIFO, Belady, LRU, LFU, NUR, seconda chance, clock, far, OPT), working set, thrashing, PFF, comportamento dei programmi, sostituzione globale/locale.

---

## 7 Gestione della memoria virtuale

- La **strategia di fetch** determina **quando** una pagina o un segmento deve essere spostato dal dispositivo secondario alla RAM. La strategia di **fetch a previsione** usa euristiche per prevedere quali pagine/segmenti saranno richiamati a breve da un processo.
- La **strategia di sostituzione** determina **quali** pagine/segmenti spostare per fare spazio a quelli in ingresso.

## 7.1 Località

- Il concetto alla base di molte strategie è la **località**: un processo tende ad accedere alla memoria seguendo modelli altamente localizzati.
  - **Località temporale**: località nel tempo (un elemento usato di recente sarà probabilmente riusato presto).
  - **Località spaziale**: elementi vicini tendono a essere usati insieme.
- Nella paginazione i processi tendono a favorire un sottoinsieme delle proprie pagine, tra loro vicine nello spazio di indirizzamento virtuale.

## 7.2 Paginazione a richiesta (demand paging)

- All'avvio il sistema carica la pagina con la **prima istruzione**; poi carica una pagina **solo quando il processo vi fa esplicitamente riferimento**.
- In generale è impossibile prevedere il percorso di esecuzione di un programma. Il processo accumula le pagine **una alla volta**: a ogni riferimento a una pagina non presente deve attendere il trasferimento in RAM.
- Figura del PDF: l'allocazione di memoria fisica cresce a gradini di un page frame, e ogni gradino è preceduto da un'attesa di pagina (*page wait*) di durata media $F$ (tempo medio di un page fetch).
- Vantaggi: si carica solo ciò che serve, meno I/O iniziale, più processi in memoria.
- Sequenza di gestione di un page fault:
  1. la CPU genera un fault;
  2. il SO individua la pagina su disco (swap);
  3. se non c'è un frame libero sceglie una **vittima** (page replacement);
  4. se la vittima è **dirty** la scrive su disco;
  5. carica la pagina nel frame e aggiorna la page table;
  6. riprende l'istruzione che aveva causato il fault.

## 7.3 Paginazione a previsione (anticipatory paging)

- Il SO prova a **prevedere** quali pagine serviranno a un processo e le **precarica** (prepaginazione) quando c'è spazio in memoria.
- Criteri fondamentali per il successo:
  - la quantità di memoria allocata alla prepaginazione;
  - il numero di pagine caricate in anticipo ogni volta;
  - l'euristica che decide quali pagine caricare.
- Va progettata con cura: se richiede risorse significative o è poco accurata può essere **peggiore** della paginazione a richiesta (spreco di I/O e memoria).

## 7.4 Sostituzione delle pagine

- Un **page fault** avviene quando un processo fa riferimento a una pagina non residente. Il gestore della memoria deve **localizzare** la pagina sul dispositivo secondario, **caricarla** in RAM e **aggiornare** la riga della tabella delle pagine.
- Se la pagina da rimuovere è stata modificata deve essere scritta ("sfrattata") sul dispositivo secondario per conservarne il contenuto. Il **bit di modifica (dirty bit)** nella PTE vale 1 se la pagina è stata modificata, 0 altrimenti.

## 7.5 Strategia di sostituzione delle pagine

Ogni strategia è caratterizzata dall'**euristica** usata per scegliere la pagina da rimuovere e dal **sovraccarico** associato. Una buona strategia sfrutta la località e minimizza i page fault.

- **Strategia ottimale (OPT)**: sostituisce la pagina che **non sarà usata per il tempo più lungo**. È un riferimento teorico, non implementabile (richiede la conoscenza del futuro).

### 7.5.1 Sostituzione casuale (RAND)

- Sovraccarico piccolo, realizzazione semplice. Ogni pagina in memoria ha la **stessa probabilità** di essere scelta.
- Problema: può scegliere proprio la pagina che sta per essere referenziata; poiché di solito i page frame sono molti, la probabilità è minima. Prestazioni però scarse e imprevedibili.

### 7.5.2 First-In-First-Out (FIFO)

- Sostituisce la pagina **in memoria da più tempo**. Il sistema tiene traccia dell'ordine di arrivo (una **coda**), con sovraccarico relativamente piccolo.
- Può sostituire pagine pesantemente utilizzate; è impraticabile per molti sistemi.

Esempio dal PDF: riferimenti A, B, C, A, D, A con 3 page frame (in ogni riga la pagina più recente è in alto):

| Riferimento | Esito | Frame dopo l'accesso |
|---|---|---|
| A | fault | A, -, - |
| B | fault | B, A, - |
| C | fault | C, B, A |
| A | **nessun fault** | C, B, A |
| D | fault (A sostituita) | D, C, B |
| A | fault (B sostituita) | A, D, C |

(Nota: con FIFO, A viene sostituita al riferimento D anche se era stata appena usata: la lettura dell'ordine di arrivo ignora gli accessi successivi.)

### 7.5.3 Anomalia di FIFO (anomalia di Belady)

- Belady scoprì che con FIFO certi modelli di riferimento causano un **aumento** dei page fault quando **aumenta** il numero di page frame allocati al processo.
- Esempio classico (non nel PDF): sequenza `1 2 3 4 1 2 5 1 2 3 4 5`: con 3 frame si hanno **9** fault, con 4 frame **10**.

### 7.5.4 Least-Recently-Used (LRU)

- Sostituisce la pagina **da più tempo in memoria senza essere stata referenziata**. Sfrutta la località temporale.
- Prestazioni migliori di FIFO (buona approssimazione di OPT), ma con sovraccarico (contatori/timestamp o stack); in pratica si approssima con il **clock**.

### 7.5.5 Least-Frequently-Used (LFU)

- Si basa sull'**intensità di utilizzo**: sostituisce le pagine usate **meno frequentemente** (contatore di riferimenti).
- Euristica: se una pagina non è stata intensivamente richiamata, non lo sarà neanche in futuro.
- Problema: pagine molto usate in passato restano anche se non più utili.

### 7.5.6 Not-Used-Recently (NUR)

- Idea: una pagina non usata di recente probabilmente non sarà richiesta neppure nel prossimo futuro. Usa due bit:
  - **bit di referenza**: 0 se la pagina non è stata referenziata, 1 altrimenti;
  - **bit di modifica**: 0 se non modificata, 1 altrimenti.
- Gli schemi di tipo NUR sono realizzabili anche su macchine **senza bit hardware di referenza** e persino **senza bit hardware di modifica**.

### 7.5.7 Varianti di FIFO: seconda chance e orologio (clock)

- Il difetto di FIFO è che può sostituire una pagina pesantemente usata residente da molto tempo.
- **Seconda chance**: esamina il bit di referenza della pagina **più vecchia**. Se è 0, la seleziona subito. Se è 1, lo **azzera** e sposta la pagina **in fondo alla coda FIFO**.
- **Orologio (clock)**: produce essenzialmente lo stesso risultato ma dispone le pagine in una **lista circolare** invece che lineare (una lancetta scorre: bit 1 → azzera e avanza; bit 0 → sostituisce). Economico e abbastanza efficace, approssimazione di LRU.

```mermaid
flowchart TD
    S["Pagina puntata dalla lancetta"] --> B{"bit di referenza?"}
    B -- "0" --> X["Sostituisci questa pagina"]
    B -- "1" --> Z["Azzera il bit, avanza la lancetta"] --> S
```

### 7.5.8 Sostituzione far

- Crea un **grafo degli accessi** che caratterizza il modello dei riferimenti del processo. Per la sostituzione sceglie la pagina **non referenziata più lontana** da qualsiasi pagina referenziata nel grafo.
- Non è implementata nei sistemi reali a causa della sua **complessità**.

## 7.6 Modello del working set

- La località implica che un programma sia eseguibile efficientemente anche con in RAM solo un sottoinsieme relativamente piccolo delle sue pagine.
- Per eseguire efficientemente il programma il sistema deve mantenere in RAM il sottoinsieme di pagine favorite, il **working set**; altrimenti si ha un'attività eccessiva di paginazione con bassa utilizzazione del processore: il **thrashing** (il processo richiede ripetutamente il caricamento delle stesse pagine dal dispositivo secondario).
- Il **working set** $W(t, w)$ del processo è l'insieme delle pagine riferite nell'intervallo di tempo di processo da $(t - w)$ a $t$. Il "vero" working set è l'insieme di pagine che deve risiedere in RAM per un'esecuzione efficiente.
- **Thrashing**: il sistema passa la maggior parte del tempo a scambiare pagine invece di eseguire.
  - Cause: troppi processi attivi, memoria insufficiente per i working set, politica di sostituzione inadeguata.
  - Sintomi: alto utilizzo del disco, basso utilizzo della CPU.
  - Rimedi: ridurre il **grado di multiprogrammazione** (sospendere processi), working set model, PFF.

## 7.7 Sostituzione e frequenza dei page fault (PFF)

- Misura della qualità dell'esecuzione in un sistema paginato: il **tasso di page fault**.
  - Un processo che genera costantemente page fault ha utilizzo della CPU molto basso: i frame allocati non contengono il suo working set.
  - Un processo che non solleva mai page fault dispone di **troppi** frame e limita il grado di multiprogrammazione.
- L'algoritmo **PFF (Page Fault Frequency)** adatta l'insieme delle pagine residenti in base alla frequenza dei page fault, cioè al tempo tra due page fault, detto **tempo di interfault**.
- A ogni page fault la strategia calcola il tempo trascorso dall'ultimo:
  - se l'intervallo è **maggiore di un limite** (pochi fault), il sistema **rilascia tutte le pagine non referenziate** nell'intervallo;
  - se è **inferiore a un altro limite** (molti fault), la pagina entra a far parte dell'insieme residente (si dà più memoria).
- Vantaggio: adatta **dinamicamente** l'insieme residente; se il processo passa a un working set più grande, farà molti page fault e PFF alloca più page frame.
- Regole: PFF alta → più frame; PFF bassa → togliere frame; se non ci sono frame disponibili si sospende un processo (swap out).

## 7.8 Comportamento dei programmi con la paginazione

- Un processo tende a referenziare una frazione significativa delle sue pagine **subito dopo l'inizio** dell'esecuzione; col tempo la pendenza della curva diminuisce (percentuale di pagine referenziate vs tempo: curva crescente che tende a saturare verso il 100%).
- **Tempo medio di interfault** in funzione del numero di page frame allocati: il grafico è **non decrescente** (curva a "S"): più frame ha un processo, più è lungo il tempo tra due page fault; arriva al tempo totale di esecuzione quando i frame uguagliano il numero di pagine del processo.

## 7.9 Strategie di sostituzione globali o locali

- Il progettista deve decidere se applicare la sostituzione a tutti i processi visti come un'unica entità (**globale**) o a ogni processo individualmente (**locale**).
  - **Globale**: la vittima può essere scelta tra le pagine di **tutti** i processi; tende a ignorare il comportamento del singolo processo; un processo può "rubare" frame a un altro, con prestazioni imprevedibili.
  - **Locale**: ogni processo sceglie la vittima tra le **proprie** pagine; permette di adattare l'allocazione alle necessità del processo e migliora isolamento e prestazioni, ma può portare a thrashing locale.
- **gLRU** (LRU globale): sostituisce la pagina usata meno recentemente nell'**intero sistema**.

## Approfondimenti (non nel PDF)

### Rilascio delle pagine (page release)

- Le pagine non più necessarie possono essere liberate.
- Politiche: rilascio su richiesta (demand), anticipato, o tramite working set.
- Il **bit dirty** determina se la pagina va scritta su disco prima del riuso.

## Riepilogo per l'esame

- **Località** temporale e spaziale giustificano la memoria virtuale.
- **Demand paging**: carica solo all'occorrenza; page fault → caricamento. **Anticipatory paging**: precarica, rischioso se poco accurato.
- Algoritmi: RAND, FIFO (anomalia di Belady), LRU, LFU, NUR (bit referenza + modifica), seconda chance/clock, far; **OPT** è solo teorico.
- **Dirty bit**: se 1 la vittima va scritta su disco.
- **Working set** $W(t,w)$: pagine riferite nell'ultima finestra $w$. **Thrashing**: working set non in RAM, troppo swapping; si combatte con working set/PFF e riducendo la multiprogrammazione.
- **PFF**: più fault (tempo di interfault corto) → più frame; meno fault → meno frame.
- Sostituzione **globale** vs **locale**; gLRU.

## Autoverifica

1. Descrivi la sequenza di gestione di un page fault.
2. Differenza tra demand paging e anticipatory paging?
3. Perché FIFO può peggiorare con più frame (Belady's anomaly)?
4. Come funziona LRU e come si approssima?
5. Cos'è il thrashing e come si risolve?
6. Differenza tra sostituzione globale e locale?
7. Cos'è il working set?
8. Applica FIFO alla sequenza A, B, C, A, D, A con 3 frame e conta i fault.
9. Come funzionano seconda chance e orologio e perché migliorano FIFO?
10. Quali bit usa NUR e cosa succede se l'hardware non li fornisce?
11. Cos'è il tempo di interfault e come lo usa PFF?
12. Perché la strategia far non è usata nei sistemi reali?
