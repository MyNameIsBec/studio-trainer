# 06 - Organizzazione della Memoria Virtuale

[[Sistemi Operativi/Teoria/05 - Gestione e Organizzazione della Memoria|← 05 - Gestione e Organizzazione della Memoria]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/07 - Gestione della Memoria Virtuale|07 - Gestione della Memoria Virtuale →]]

**Capitolo PDF:** 6 (pp. 15–21 stampate, PDF 16–23)
**Argomenti:** memoria virtuale, MMU, DAT, mapping dei blocchi, paginazione (mappatura diretta, associativa, combinata con TLB), condivisione, segmentazione, segmentazione/paginazione.

---

## 6 Organizzazione della memoria virtuale

Le tecniche basilari di gestione della memoria ([[Sistemi Operativi/Teoria/05 - Gestione e Organizzazione della Memoria|cap. 5]]) hanno il problema dei limiti dello spazio di memoria disponibile. Una soluzione è creare **l'illusione che ci sia più memoria**: è l'idea della **memoria virtuale**.

## 6.1 Concetti base di memoria virtuale

- **Memoria virtuale**: astrazione che dà a ogni processo l'illusione di avere uno spazio di indirizzi ampio e contiguo, indipendentemente dalla RAM fisica disponibile. Il SO mantiene parte dei dati in RAM e parte su disco (swap), caricando solo ciò che serve.
- **Indirizzi virtuali (logici)**: usati dai processi. **Indirizzi fisici o reali**: quelli disponibili in memoria principale.
- Un componente hardware dedicato, la **MMU (Memory Management Unit)**, trasforma velocemente gli indirizzi virtuali in reali (con il supporto del SO).
- **Spazio di indirizzamento virtuale V**: intervallo di indirizzi virtuali utilizzabili da un processo.
- **Spazio di indirizzamento reale R**: intervallo di indirizzi reali disponibili in un particolare elaboratore. Lo spazio virtuale è molto maggiore di quello reale.
- Schema del sistema: i processori comunicano con la memoria principale e le cache, che a sua volta comunica con la memoria secondaria (dischi e altri tipi di storage ausiliario, "backing storage").

```mermaid
flowchart LR
    CPU["Processore/i"] <--> RAM["Memoria principale<br/>e cache"] <--> SEC["Memoria secondaria<br/>(dischi, altro storage)"]
```

- **Traduzione dinamica degli indirizzi (DAT, Dynamic Address Translation)**: meccanismo che converte a **runtime** gli indirizzi virtuali in fisici.
- **Contiguità artificiale**: indirizzi contigui nello spazio virtuale non devono essere contigui nella memoria fisica. DAT e contiguità artificiale permettono al programmatore di non preoccuparsi del posizionamento in memoria (figura del PDF: blocchi di memoria virtuale sparsi mappati su blocchi di memoria fisica tramite il "meccanismo di mappatura").

### Vantaggi

- **Esecuzione di programmi più grandi della RAM**.
- **Maggiore multiprogrammazione**: più processi residenti (solo parte di ciascuno).
- **Isolamento e protezione**: ogni processo ha il proprio spazio virtuale.
- **Condivisione**: pagine comuni (es. librerie) mappate in più processi.
- **Semplicità per il programmatore**: niente gestione manuale degli overlay.

## 6.2 Mapping dei blocchi

- Il meccanismo DAT deve mantenere una **mappa di traduzione degli indirizzi** che indichi quali regioni di V sono correntemente in RAM e dove. Se la mappa contenesse **tutti** gli indirizzi di V richiederebbe più spazio della RAM disponibile: la quantità di informazioni di mappatura deve occupare solo una piccola frazione della memoria principale.
- Soluzione: **raggruppare le informazioni in blocchi**; il sistema tiene traccia di dove si trova ogni blocco. **Maggiore è la dimensione media dei blocchi, minori sono le informazioni di mappatura**, ma blocchi più grandi comportano **maggiore frammentazione interna**.
- Blocchi a **dimensione fissa** = **pagine** → organizzazione detta **paginazione**.
- Blocchi di **dimensione variabile** = **segmenti** → **segmentazione**.
- Alcuni sistemi combinano le due tecniche: segmenti come blocchi di dimensione variabile composti da pagine di dimensione fissa.
- Con il mapping dei blocchi gli indirizzi sono **coppie ordinate** $v = (b, d)$: $b$ = numero del blocco in cui risiede l'elemento, $d$ = **spiazzamento (displacement)** dall'inizio del blocco.

**Traduzione di $v = (b,d)$ in indirizzo reale**

- Il sistema mantiene in memoria una **tabella della mappa dei blocchi** per ogni processo: una riga per ogni blocco del processo, ordinate sequenzialmente.
- Al cambio di contesto il sistema determina l'indirizzo reale della tabella del nuovo processo e lo carica in un registro dedicato ad alta velocità: il **registro origine della tabella dei blocchi**.
- Con $a$ = indirizzo base della tabella (registro origine): la riga si trova all'indirizzo $a + b$ e contiene l'indirizzo reale $b'$ del blocco; l'indirizzo reale è $r = b' + d$.

```text
registro origine (a) ──┐
                       (+) ──> a + b ──> riga della tabella: b'
numero blocco b ───────┘                                    │
                                                            (+) ──> r = b' + d
spiazzamento d ─────────────────────────────────────────────┘
```

## 6.3 Paginazione

- Indirizzo virtuale paginato: coppia ordinata $v = (p, d)$, con $p$ = **numero di pagina** nella memoria virtuale e $d$ = **spiazzamento** all'interno della pagina $p$.
- Un processo è eseguibile se la pagina che lo contiene risiede in RAM. Una pagina trasferita dal dispositivo secondario alla RAM viene posizionata in un blocco di memoria principale detto **page frame (cornice)**. Un indirizzo fisico è $(f, d)$ con $f$ = frame.
- La **page table** mappa $p \to f$; ogni entry (**PTE**) contiene anche bit di validità/invalidità, protezione, dirty, referenced.
- Vantaggio: **non tutte le pagine** di un processo devono risiedere in RAM nello stesso istante, ma solo quelle in uso. Se un processo richiede una pagina non presente in RAM genera un **errore di pagina (page fault)**.

| | Spazio virtuale | Memoria fisica |
|---|---|---|
| Blocco | pagina | frame / page frame |
| Indirizzo | $(p, d)$ | $(f, d)$ |

### Vantaggi/svantaggi del paging

- Elimina la **frammentazione esterna** (tutti i frame hanno la stessa dimensione).
- Può avere **frammentazione interna** solo nell'ultima pagina del processo.
- Le page table possono essere grandi → soluzioni: **paging a più livelli**, **TLB**, pagine più grandi.

### 6.3.1 Traduzione degli indirizzi con mappatura diretta (direct mapping)

1. La CPU genera l'indirizzo virtuale $v = (p, d)$.
2. Si somma all'**indirizzo base della tabella delle pagine $b$** (nel *page table origin register*) il numero di pagina $p$: $b + p$ è l'indirizzo in memoria principale della **PTE** della pagina $p$.
3. La PTE fornisce $p'$ (numero di page frame). Il sistema **concatena** $p'$ con $d$ per formare l'indirizzo reale $r$.

```text
b (page table origin register) ─┐
                                (+) ─> b + p ─> PTE di p ─> p'
p (numero di pagina) ───────────┘                          │
d (spiazzamento) ──────────────────────────────── concatenazione ─> r = (p', d)
```

Ogni accesso richiede **due accessi in memoria** (page table + dato) → lento.

### 6.3.2 Traduzione con mappatura associativa

- Per migliorare le prestazioni si colloca **l'intera tabella delle pagine in una memoria associativa** indirizzata per **contenuto** (content-addressable).
- Tutte le righe della memoria associativa sono confrontate **contemporaneamente** per cercare la pagina $p$; la riga $(p, p')$ fornisce il frame $p'$, concatenato a $d$.
- Una cache per la mappatura diretta pura o una memoria associativa per la mappatura associativa pura sono, nella maggior parte dei sistemi, **troppo costose**.

### 6.3.3 Traduzione con mappatura diretta/associativa combinata

- Compromesso: una memoria associativa detta **TLB (Translation Lookaside Buffer)**, capace di mantenere solo una **piccola percentuale** della tabella delle pagine del processo (le pagine più attive). A seconda dell'architettura il contenuto del TLB è controllato dal SO o via hardware.
- Procedura:
  1. si tenta prima la **ricerca associativa** di $p$ nel TLB;
  2. se c'è corrispondenza (**TLB hit**) si ottiene subito $p'$;
  3. se non c'è (**TLB miss**) si esegue la mappatura diretta ($b + p$) sulla tabella completa e si aggiorna il TLB;
  4. $p'$ concatenato a $d$ dà $r$.

```mermaid
flowchart TD
    V["Indirizzo virtuale (p, d)"] --> T{"p nel TLB?"}
    T -- "sì (hit)" --> F["frame p'"]
    T -- "no (miss)" --> M["Mappatura diretta: PTE all'indirizzo b + p"]
    M --> U["aggiorna TLB"] --> F
    F --> R["Indirizzo reale r = (p', d)"]
```

- Grazie alla **località** degli accessi un TLB piccolo ha un alto hit rate.

### 6.3.4 Condivisione in un sistema paginato

- In un sistema multiprogrammato più utenti eseguono gli stessi programmi contemporaneamente: allocare copie individuali sprecherebbe molta RAM.
- Il sistema deve controllare la condivisione per impedire che un processo modifichi dati cui sta accedendo un altro.
- In molti sistemi i programmi sono divisi in aree separate per **dati** e **procedure**. Le procedure non modificabili sono dette **procedure pure** (riutilizzabili, rientranti) e possono essere condivise, riducendo la memoria necessaria.
- Pagine condivise (es. librerie) sono mappate in più processi sugli stessi frame.
- **Copy-on-write**: dopo `fork`, le pagine restano condivise finché uno dei due processi scrive.
- Bit di protezione nelle PTE: read, write, execute; **bit di validità**: pagina in RAM o su disco.

## 6.4 Segmentazione

- Ogni **segmento** è composto da locazioni **contigue**, ma i segmenti **non** hanno necessariamente la stessa dimensione né devono trovarsi in posizioni adiacenti in RAM. Un processo può essere in esecuzione mentre le sue istruzioni e i dati correnti risiedono in un segmento in RAM.
- I segmenti riflettono la struttura logica del programma (code, dati, stack, heap…).
- Indirizzo virtuale segmentato: coppia $v = (s, d)$, con $s$ = numero del segmento e $d$ = spiazzamento interno al segmento.
- La **segment table** contiene per ogni segmento: base, limite, protezione.
- Vantaggi: corrisponde alla visione logica del programma; condivisione e protezione per segmento. Svantaggio: **frammentazione esterna** (segmenti di dimensioni diverse).

### 6.4.1 Traduzione degli indirizzi segmentati con mappatura diretta

1. Si somma il numero di segmento $s$ all'indirizzo base $b$ della tabella di mappatura dei segmenti (nel **registro origine della tabella dei segmenti**): $b + s$ è la posizione della riga nella tabella.
2. Se il segmento è in RAM, la riga contiene l'indirizzo iniziale $s'$ del segmento in memoria principale.
3. Si **somma** lo spiazzamento: $r = s' + d$ (non si può concatenare $d$ a $s'$ come nella paginazione, perché i segmenti hanno dimensione variabile).

## 6.5 Sistemi con segmentazione/paginazione

- I segmenti occupano solitamente **più pagine**. Le pagine di un segmento non sono necessariamente tutte in RAM, e pagine contigue nella memoria virtuale non devono esserlo in memoria fisica.
- Indirizzo virtuale come **tripla** $v = (s, p, d)$: $s$ = numero di segmento, $p$ = numero di pagina all'interno del segmento, $d$ = spiazzamento nella pagina.
- Si combinano i vantaggi: struttura logica + assenza di frammentazione esterna.

### 6.5.1 Traduzione dinamica degli indirizzi con segmentazione/paginazione

1. La pagina richiesta più di recente ha la riga nella memoria associativa, il **TLB**: si esegue una ricerca associativa di $(s, p)$. Se c'è, restituisce $p'$, concatenato a $d$ per formare $r$.
2. In caso di **miss**: si somma $s$ al valore $b$ del registro origine della tabella dei segmenti ($b + s$) e si trova la riga della *segment map table* che contiene $s'$ (indirizzo base della tabella delle pagine del segmento).
3. Si somma $p$ a $s'$ ($p + s'$): è l'indirizzo della riga della **page map table** del segmento $s$; la riga indica $p'$ = numero di page frame corrispondente alla pagina virtuale $p$.
4. $r = (p', d)$.

```mermaid
flowchart TD
    V["v = (s, p, d)"] --> T{"(s,p) nel TLB?"}
    T -- "sì" --> P["p'"]
    T -- "no" --> S["segment map table: riga b + s -> s'"]
    S --> PT["page map table del segmento: riga p + s' -> p'"]
    PT --> P
    P --> R["r = (p', d)"]
```

## Riepilogo per l'esame

- La memoria virtuale separa indirizzi logici e fisici tramite **MMU + DAT**; V è molto più grande di R; **contiguità artificiale**.
- Mapping a blocchi: indirizzo $(b,d)$; blocchi più grandi → meno mappa ma più frammentazione interna.
- **Paging** = blocchi fissi (pagine/frame), indirizzo $(p,d)$, elimina frammentazione esterna; $r = (p', d)$ per concatenazione.
- **Segmentazione** = blocchi variabili logici, indirizzo $(s,d)$, $r = s' + d$ (somma), frammentazione esterna.
- Traduzione: direct mapping (b + p), associativa, combinata con **TLB** (hit/miss).
- **Segmentazione + paging** = $(s, p, d)$.
- Condivisione di procedure pure; bit di validità/protezione; copy-on-write.

## Autoverifica

1. Perché la memoria virtuale permette di eseguire programmi più grandi della RAM?
2. Differenza tra pagina e frame?
3. Come è fatto un indirizzo virtuale nel paging? E nella segmentazione? E nella segmentazione/paginazione?
4. A cosa serve il TLB e perché funziona bene?
5. Confronta paging e segmentazione.
6. Cosa contiene una page table entry?
7. Cosa sono MMU, DAT e contiguità artificiale?
8. Perché nella segmentazione l'indirizzo reale è $s' + d$ e non una concatenazione?
9. Descrivi i passi della traduzione con mappatura diretta e come cambia con il TLB (hit e miss).
10. Cosa sono le procedure pure e perché servono per la condivisione?
