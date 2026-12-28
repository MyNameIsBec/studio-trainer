# 02 - Fondamenti di Hardware e Software

[[Sistemi Operativi/Teoria/01 - Introduzione ai Sistemi Operativi|← 01 - Introduzione ai Sistemi Operativi]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/03 - Processi|03 - Processi →]]

**Capitolo PDF:** 2 (pp. 4-7)
**Argomenti:** componenti hardware (mainboard, processori, clock), gerarchia di memoria, RAM, memoria secondaria, bus, DMA, supporto hardware al SO (modalità, protezione memoria, interrupt, bootstrap), caching/buffering/spooling, interpreti e compilatori, API, compilazione, linking, loading, firmware e middleware.

---

## 2 Fondamenti di hardware e software

La progettazione del SO è legata alle risorse hardware e software che deve gestire (processori, memoria, storage secondario, dispositivi I/O, processi, thread, file, database). Più risorse implicano più richieste: hardware e SO si evolvono insieme.

- **Application programming**: scrittura di software che richiede servizi e risorse al SO.
- **System programming**: scrittura di codice che gestisce l'hardware e fornisce servizi ai programmi. La gestione dei dispositivi è compito del SO.
- I SO sono per lo più **indipendenti dalla configurazione hardware**: usano **device driver** per le operazioni specifiche del dispositivo.
- **Plug and play**: il dispositivo comunica al SO quale driver usare.

## 2.1 Componenti hardware

Un calcolatore general-purpose richiede quattro componenti: **mainboard**, **processore/i**, **memoria principale**, **dispositivi di input/output**.

### La mainboard (scheda madre)

- È un **PCB** (printed circuit board) che fornisce le connessioni elettriche tra i dispositivi.
- Contiene **traces** (piste conduttive); un insieme di piste forma un **bus** (canale ad alta velocità).
- **BIOS** (basic input/output system): istruzioni per l'inizializzazione dell'hardware e il **bootstrap** (caricamento iniziale del SO in memoria). Dopo il boot il SO può usarlo per I/O di basso livello.
- **EFI/UEFI**: sostituiscono il BIOS nei sistemi moderni (con supporto legacy).
- **Controller**: chip che gestisce il trasferimento dati sui bus.
- **Chipset**: insieme di controller, coprocessori e bus che determina le capacità hardware della scheda.

### 2.1.1 Processori

- Un **processore** è un componente hardware che esegue un flusso di istruzioni in **linguaggio macchina**.
- La **CPU** (Central Processing Unit) è il processore che esegue le istruzioni di un programma. Un **coprocessore** esegue istruzioni specializzate (grafica, audio).
- L'**unità di caricamento delle istruzioni** copia le istruzioni in unità di memoria ad alta velocità chiamate **registri delle istruzioni**.
- I **registri** sono memoria ad altissima velocità sul processore: i dati devono essere nei registri prima di essere elaborati.
- La parte più significativa dell'unità di esecuzione è la **ALU** (Arithmetic and Logic Unit), che svolge le operazioni aritmetiche e logiche di base.
- **Lunghezza dell'istruzione**: dimensione dell'istruzione macchina.

| Componente | Funzione |
|---|---|
| PC (Program Counter) | indirizzo della prossima istruzione |
| IR / CIR | istruzione corrente |
| MAR / MBR | indirizzo e dato di memoria |
| ALU | operazioni aritmetiche e logiche |
| Cache L1/L2 | memorie veloci e costose, integrate nel processore |

#### Ciclo fetch-decode-execute

1. **Fetch**: caricare la prossima istruzione nel registro istruzioni.
2. Aggiornare il **program counter**.
3. **Decode**: determinare il tipo di istruzione.
4. Se serve un dato in memoria, determinare l'indirizzo.
5. Caricare il dato in un registro.
6. **Execute**: eseguire l'istruzione.
7. Ripetere dal punto 1.

### 2.1.2 Clock

- Il tempo nei calcolatori è misurato in **cicli**, detti anche **tick di clock**: un ciclo è una completa oscillazione del segnale elettrico fornito dal generatore di clock.
- I processori moderni lavorano a frequenze di centinaia di megahertz o di gigahertz (GHz).

## 2.2 Gerarchia di memoria

Schema che categorizza la memoria: in alto le parti più **veloci e costose**, in basso quelle più **lente e meno costose**. Scendendo aumentano capacità e latenza, diminuisce il costo per bit.

| Livello | Tecnologia | Latenza (cicli del processore) | Note |
|---|---|---|---|
| Registri | - | 0 | stessa velocità dei processori |
| Cache L1 | SRAM | ~2-3 | latenza molto bassa |
| Cache L2 | SRAM | ~10 | latenza bassa |
| Memoria principale | DRAM (DDR, Rambus, SDRAM) | ~30 | i dati passano attraverso il bus frontale |
| Memoria secondaria e terziaria | hard disk, nastri, CD, DVD (e floppy) | ~$10^6$ | persistente |

```mermaid
flowchart TB
    R[Registri - latenza 0] --> L1[Cache L1 - SRAM, 2-3 cicli]
    L1 --> L2[Cache L2 - SRAM, ~10 cicli]
    L2 --> M[Memoria principale - DRAM, ~30 cicli]
    M --> S[Memoria secondaria/terziaria - disco, nastro, CD, DVD, ~10^6 cicli]
```

## 2.3 Memoria principale

- È **RAM** (Random Access Memory) **volatile**: "casuale" significa che i processi possono accedere al contenuto in qualsiasi ordine. Accesso diretto dalla CPU tramite bus.
- **DRAM** (RAM dinamica): tipo più comune; memorizza ogni bit in un **condensatore** separato (carico/scarico = 1/0) e richiede un **circuito di refresh**.
- **SRAM** (RAM statica): basata su **flip-flop**, non richiede refresh ed è **più veloce** della DRAM.

## 2.4 Memoria secondaria

- Per memorizzare grandi quantità di dati in modo **permanente** si usano dispositivi di memorizzazione secondaria (gestiti dal file system).
- I dischi rigidi contengono più dati e costano meno, ma **non sono utilizzabili come memoria principale** perché i tempi di accesso sono troppo elevati.

## 2.5 Bus

- Un **bus** è un insieme di tracce che trasporta informazioni tra dispositivi hardware, che inviano segnali elettrici sul bus per comunicare.
- Di solito è composto da un **bus dati** (trasporta i dati) e da un **bus indirizzi** (determina destinatario o mittente dei dati).
- I **controller** gestiscono il trasferimento dati sui bus; i dispositivi di I/O comunicano tramite controller e bus.

## 2.6 Accesso diretto alla memoria (DMA)

La maggior parte delle operazioni di I/O trasferisce dati tra memoria centrale e dispositivo. Evoluzione:

1. **I/O programmato** (Programmed I/O): nei primi calcolatori si specificava quale byte o parola trasferire e poi si **attendeva** il completamento.
2. **I/O guidato dalle interruzioni**: il processore avvia l'operazione e **continua a eseguire istruzioni**; al termine il dispositivo segnala il completamento con un **interrupt**.
3. **DMA** (Direct Memory Access): migliora l'I/O a interruzioni permettendo a dispositivi e controller di trasferire **interi blocchi di dati** direttamente da/verso la memoria.

Il SO usa **driver** e tecniche di buffering, caching, spooling e DMA per ottimizzare le prestazioni dell'I/O.

## 2.7 Supporto hardware per i sistemi operativi

### 2.7.1 Modalità utente, modalità kernel e istruzioni privilegiate

- I calcolatori hanno diverse modalità di esecuzione. In **modalità utente** il sottoinsieme di istruzioni eseguibili è ristretto (ad esempio **non** si possono eseguire direttamente istruzioni di I/O).
- Il SO esegue in **modalità kernel**, con accesso all'intero **instruction set**: può eseguire le **istruzioni privilegiate** e accedere alle risorse per conto dei processi.
- **Principio del privilegio minimo**: a ogni utente va garantita solo la minima quantità di privilegi e accessi necessaria per svolgere i propri compiti.

### 2.7.2 Gestione e protezione della memoria

- La **protezione della memoria** impedisce ai processi di accedere a locazioni di memoria non assegnate.
- Il sistema la realizza con i **registri limite** (bound registers), che specificano gli indirizzi di inizio e fine della zona di memoria allocata.

### 2.7.3 Interruzione

- Quando si verifica un evento, la maggior parte dei dispositivi invia al processore un segnale chiamato **interruzione** (interrupt).
- Le **exception** sono interruzioni generate in risposta a errori.
- Il SO può rispondere notificando i processi in attesa di tali eventi. Dettagli in [[Sistemi Operativi/Teoria/03 - Processi|03 - Processi, sezione 3.3]].

### 2.7.4 Fase di bootstrap

Prima di gestire le risorse il SO deve essere in memoria. All'accensione:

1. il **BIOS** raccoglie le informazioni hardware e inizializza il sistema;
2. carica in memoria centrale alcune istruzioni (codice di bootstrap) dal **settore di boot** (zona particolare della memoria secondaria);
3. il processore esegue il **codice di bootstrap**;
4. il codice carica il **sistema operativo** dal disco.

```mermaid
flowchart LR
    A[1. BIOS: raccoglie info hardware e inizializza] --> B[2. Carica il settore di boot in memoria principale]
    B --> C[3. La CPU esegue il codice di bootstrap]
    C --> D[4. Caricamento del SO dal disco]
```

## 2.8 Caching e buffering

- **Caching**: mantenere copie delle informazioni usate dai processi in dispositivi di memoria veloci (es. cache L1 e L2).
- **Buffer**: area di memoria che conserva temporaneamente i dati durante trasferimenti tra dispositivi o processi che lavorano a velocità diverse (es. buffer dei dischi rigidi, della tastiera).
- **Spooling**: un dispositivo intermedio è interposto tra un processo e un dispositivo di I/O molto lento (es. la stampante).

## 2.9 Interpreti e compilatori

- I **compilatori** trasformano il linguaggio ad alto livello in linguaggio macchina.
- Gli **interpreti** eseguono direttamente il codice sorgente, o codice trasformato in un linguaggio a basso livello. Un interprete Java analizza ogni istruzione ed esegue il **bytecode** sulla macchina fisica.

## 2.10 Application Programming Interface (API)

- Le **API** mettono a disposizione del programmatore un insieme di **routine** per richiedere servizi al SO. In molti SO moderni la comunicazione tra software e SO avviene **esclusivamente tramite API**.
- Esempi: standard **POSIX**, **Windows API**.
- Le **system call** sono l'API di basso livello del SO; le librerie (libc, Java API) offrono astrazioni più comode.

## 2.11 Compilazione

Il compilatore accetta come ingresso il **codice sorgente** (linguaggio ad alto livello) e produce il **codice oggetto** (istruzioni in linguaggio macchina). Fasi:

1. il **lexer** separa i caratteri del sorgente in **token**;
2. il **parser** raggruppa i token in istruzioni sintatticamente corrette (**abstract syntax tree**);
3. il **generatore di codice intermedio** converte la struttura sintattica in un flusso di semplici istruzioni (linguaggio a basso livello);
4. l'**ottimizzatore** migliora l'efficienza di esecuzione e riduce i requisiti di memoria;
5. il **generatore di codice** produce il file oggetto con le istruzioni macchina.

```mermaid
flowchart LR
    S[Source code] --> L[Lexer] -->|tokens| P[Parser] -->|abstract syntax tree| I[Generatore di codice intermedio] -->|linguaggio a basso livello| O[Ottimizzatore] -->|linguaggio a basso livello| G[Generatore di codice] --> M[Istruzioni macchina]
```

## 2.12 Linking

- I programmi sono composti da sottoprogrammi sviluppati indipendentemente, i **moduli**. Le routine tipiche (gestione I/O, numeri casuali) sono precompilate e raggruppate in **moduli di libreria**.
- Il **linking** integra i moduli referenziati da un programma in una singola unità eseguibile.
- Se un programma usa funzioni o dati di un altro modulo, il compilatore li trasforma in **riferimenti esterni**; se rende disponibili le proprie funzioni o dati, ciascuno è rappresentato da un **nome esterno**. I moduli oggetto memorizzano riferimenti e nomi esterni nella **tabella dei simboli**.
- Il modulo integrato prodotto dal linker è il **modulo caricabile** (load module).
- I file oggetto specificano le locazioni di dati e istruzioni con **indirizzi relativi** (all'inizio di ogni file). La **rilocazione degli indirizzi** assicura che ogni istruzione sia identificata in modo univoco da un indirizzo.
- **Static linking**: le librerie sono incluse nell'eseguibile.
- **Dynamic linking**: le librerie condivise sono caricate a runtime (es. `.so`, `.dll`).

Struttura di un modulo oggetto: codice, dati, tabella dei simboli (nomi esterni, es. `foo`, `bar`, `var`, con i relativi riferimenti esterni ad altri moduli).

## 2.13 Caricamento (loading)

- Il linker passa il modulo caricabile al **loader** (caricatore), responsabile di posizionare istruzioni e dati in una zona di memoria: operazione detta **binding degli indirizzi**.
- **Caricamento assoluto**: il modulo specifica già indirizzi fisici; il loader li posiziona esattamente dove indicato dal programmatore.
- **Caricamento rilocabile**: il modulo contiene indirizzi relativi da convertire in indirizzi reali; il loader richiede un blocco di memoria e trasferisce gli indirizzi del programma facendoli corrispondere alle locazioni reali.

Catena completa: **compilazione** (sorgente -> oggetto) -> **linking** (oggetti + librerie -> eseguibile/modulo caricabile) -> **loading** (caricamento in memoria e avvio).

## Approfondimenti (non nel PDF)

### Livelli software

- **Firmware**: software memorizzato in memoria non volatile del dispositivo (es. BIOS/UEFI).
- **SO/kernel**: gestione delle risorse e servizi.
- **Middleware**: strato tra SO e applicazioni distribuite (es. CORBA, message broker).
- **Applicazioni**.

## Riepilogo per l'esame

- Il SO gestisce 4 componenti hardware: mainboard, CPU, memoria, I/O; **bus** e **controller** li collegano, il **chipset** definisce le capacità.
- **BIOS/UEFI** inizializzano l'hardware e avviano il boot dal settore di boot.
- La CPU esegue il ciclo **fetch-decode-execute**; i registri sono essenziali.
- Gerarchia: registri -> cache L1/L2 (SRAM) -> RAM (DRAM) -> memoria secondaria.
- I/O: programmato -> a interruzioni -> **DMA** (blocchi di dati).
- Hardware di supporto: modalità utente/kernel, istruzioni privilegiate, registri limite, interrupt.
- Software stratificato: firmware -> SO -> middleware -> applicazioni.
- Compilazione (lexer, parser, codice intermedio, ottimizzatore, generatore) -> linking (tabella dei simboli, load module) -> loading (assoluto/rilocabile).

## Autoverifica

1. Quali sono i quattro componenti hardware principali?
2. A cosa serve il BIOS/UEFI? Descrivi i quattro passi del bootstrap.
3. Descrivi il ciclo fetch-decode-execute.
4. Differenza tra linking statico e dinamico?
5. Cosa sono firmware e middleware?
6. Differenza tra DRAM e SRAM?
7. Descrivi l'evoluzione I/O programmato -> interrupt -> DMA.
8. Quali sono le fasi del compilatore e cosa produce ciascuna?
9. Che cos'è la tabella dei simboli e a cosa servono gli indirizzi relativi?
10. Differenza tra caricamento assoluto e rilocabile?
11. Qual è la differenza tra buffer, cache e spooling?
