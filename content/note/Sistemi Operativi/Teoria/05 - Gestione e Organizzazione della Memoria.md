# 05 - Gestione e Organizzazione della Memoria

[[Sistemi Operativi/Teoria/04 - Thread|← 04 - Thread]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/06 - Organizzazione della Memoria Virtuale|06 - Organizzazione della Memoria Virtuale →]]

**Capitolo PDF:** 5 (pp. 13–15 stampate, PDF 14–16)
**Argomenti:** gerarchia di memoria, strategie di gestione (fetch, posizionamento, sostituzione), allocazione contigua e non contigua, partizioni fisse e variabili, frammentazione, coalescing e compattazione, first/best/worst/next-fit, swapping, protezione.

---

## 5 Gestione e organizzazione della memoria

La memoria di un sistema è organizzata in una **gerarchia**.

| Livello | Velocità | Capacità | Costo |
|---|---|---|---|
| Registri | massima | minima | massimo |
| Cache | alta | piccola | alto |
| Memoria principale (RAM) | media (alte prestazioni) | media/limitata | medio (relativamente costosa) |
| Memoria secondaria (storage) | bassa | molto ampia | basso |

- La **memoria principale** è una risorsa ad alte prestazioni ma relativamente costosa e di capacità limitata; la RAM contiene i processi in esecuzione.
- La **memoria secondaria** offre capacità molto ampia a costi contenuti ma è più lenta; conserva programmi e dati persistenti.
- A causa di queste differenze strutturali e dei limiti della RAM, essa richiede una gestione molto accurata da parte del sistema operativo.

## 5.1 Gestione della memoria

- Occorre decidere quale strategia usare per ottenere le prestazioni ottimali dalla memoria.
- Il **gestore della memoria (memory manager)** è un componente del sistema operativo: decide **come allocare a un processo uno spazio libero** di memoria e **come rispondere ai cambiamenti di richiesta** di memoria del processo.
- Domande progettuali tipiche:
  - un solo processo o più processi in memoria?
  - stessa dimensione per tutti o dimensioni diverse?
  - partizioni fisse o variabili?
  - un processo deve stare in un blocco **contiguo** o può essere diviso?
  - un processo deve girare sempre nella stessa partizione?

## 5.2 Strategia di gestione della memoria

Le strategie di gestione sono progettate per usare al meglio la memoria principale e si dividono in:

1. **strategia di fetch**
2. **strategia di posizionamento**
3. **strategia di sostituzione**

- **Strategie di fetch**: determinano **quando** spostare in memoria la sezione successiva di un programma. Due tipi:
  - **fetch a richiesta (demand)**: il sistema porta in RAM la sezione di programma o dati solo quando il programma in esecuzione ne fa richiesta;
  - **fetch a previsione (anticipatory)**: tenta di caricare una sezione di programma o dati **prima** che sia richiesta.
- **Strategie di posizionamento**: determinano **dove** memorizzare programmi e dati nella memoria principale (first-fit, best-fit, worst-fit; vedi 5.5.2).
- **Strategia di sostituzione**: determina **quale** sezione di programma o dati rimuovere per fare posto a nuove.

## 5.3 Allocazione contigua e non contigua della memoria

- **Allocazione contigua**: il programma deve occupare un **unico blocco di indirizzi**. È semplice (basso overhead), ma a volte è difficile trovare un blocco abbastanza grande.
- **Allocazione non contigua**: il programma è diviso in "segmenti" (pagine/segmenti) che possono stare in parti diverse della memoria. È più facile trovare spazio, ma aumenta la complessità di gestione. È la base della memoria virtuale ([[Sistemi Operativi/Teoria/06 - Organizzazione della Memoria Virtuale|cap. 6]]).

### Allocazione contigua a un solo utente

- Un solo processo in memoria alla volta: semplice ma con **spreco** (CPU e memoria inutilizzate).
- **Overlays**: il programma è diviso in parti che si sovrappongono in memoria; solo la parte necessaria è caricata.
  - Vantaggio: eseguire programmi più grandi della RAM.
  - Svantaggio: gestione manuale complessa, molto tempo di programmazione.

## 5.4 Multiprogrammazione con partizioni fisse

- I primi sistemi multiprogrammati usavano **partizioni fisse**: il sistema divide la RAM in un certo numero di **partizioni di dimensione fissa**, ciascuna per un processo.
- Il sistema passa da un processo all'altro rapidamente, creando l'illusione che tutto avvenga in maniera simultanea.
- Se un processo era pronto ma la **sua** partizione era occupata, era costretto ad attendere anche se un'altra partizione era disponibile (ma troppo piccola o non adatta).
- I **compilatori rilocabili** permettono di caricare il programma in qualsiasi partizione abbastanza grande (indirizzi risolti a runtime con registri base/limite).
- Problema: la **frammentazione**, fenomeno che non permette al sistema di usare certe aree disponibili di memoria principale.
- I sistemi a partizioni fisse risentono di **frammentazione interna**: si manifesta quando la memoria richiesta da processo e dati è **più piccola** della partizione in cui gira, e lo spazio avanzato è sprecato.

## 5.5 Multiprogrammazione con partizioni variabili

Un semplice miglioramento: permettere ai processi di occupare **solo lo spazio di cui necessitano**, fino a coprire tutta la memoria principale. Le partizioni sono create **dinamicamente** in base alla dimensione del processo.

### 5.5.1 Caratteristiche

- **Nessuna frammentazione interna**: le partizioni hanno esattamente la dimensione del processo.
- Lo spreco non è evidente finché i processi terminano e lasciano **buchi (holes)** in memoria. Il sistema può posizionarvi nuovi processi, ma man mano che i processi vengono creati e terminano i buchi diventano più piccoli, fino a essere troppo piccoli per ospitare un nuovo processo.
- Questo fenomeno è la **frammentazione esterna**: la somma dei buchi basterebbe per un altro processo, ma ogni singolo buco è troppo piccolo per qualsiasi processo disponibile.

```mermaid
flowchart LR
    A["Partizioni fisse"] --> B["Frammentazione INTERNA<br/>(spazio sprecato dentro la partizione)"]
    C["Partizioni variabili"] --> D["Frammentazione ESTERNA<br/>(buchi liberi non contigui)"]
```

Contromisure alla frammentazione esterna:

- **Coalescing**: quando una regione si libera, il sistema controlla se è adiacente ad altre libere; nella **lista della memoria libera** registra il nuovo buco oppure l'ingrandimento di un buco esistente (unione di buchi adiacenti).
- **Compattazione (compaction)**: **rilocazione** di tutte le aree occupate lungo l'intera memoria principale, lasciando un **unico grande buco libero** al posto dei tanti piccoli. È costosa e richiede rilocazione dei processi.

### 5.5.2 Strategie di posizionamento in memoria

La strategia di posizionamento determina in quale posizione della memoria principale situare programmi e dati (in quale buco caricare un processo).

| Strategia | Regola | Note |
|---|---|---|
| **First-fit** | primo buco abbastanza grande | permette decisioni **veloci** |
| **Best-fit** | buco che lo contiene lasciando inutilizzata la **minima** quantità di spazio | meno spreco, ma richiede sovraccarico per la ricerca del buco più adatto |
| **Worst-fit** | buco in cui il riempimento sia il peggiore, cioè un buco molto grande | dopo la copia resta abbastanza spazio per un altro programma; comporta comunque sovraccarico |
| **Next-fit** | variante del first-fit: la ricerca riparte dal punto in cui la precedente era terminata | distribuisce meglio i processi |

- **First-fit** e **best-fit** sono in genere i migliori per utilizzo della memoria; **worst-fit** tende a peggiorare.

## 5.6 Multiprogrammazione con swapping di memoria

- In tutti gli schemi visti finora il sistema mantiene un processo in RAM fino al suo completamento. L'alternativa è lo **swapping**: un processo non deve necessariamente restare in memoria principale durante la sua esecuzione.
- In alcuni sistemi con swapping un solo processo occupa la RAM in un dato istante.
- Per effettuare lo swapping il sistema mantiene nel dispositivo secondario il **contenuto della memoria del processo, oltre al suo PCB** (area di swap). In questi sistemi lo swap avviene solo quando un nuovo processo necessita di memoria.
- Serve a:
  - liberare RAM per processi più urgenti;
  - eseguire più processi di quanti stiano in memoria.
- Costo: operazioni di I/O su disco, quindi **lento**.
- Il SO deve scegliere **quale processo swappare** (politica di swapping) e gestire il ritorno in memoria.

## Approfondimenti (non nel PDF)

### Protezione della memoria

- Il SO deve impedire a un processo di accedere alla memoria di un altro.
- Meccanismi:
  - **registri base e limite**: ogni accesso è verificato (base ≤ indirizzo < base + limite);
  - **modalità utente/kernel**: solo il kernel può modificare i registri di protezione;
  - **rilocazione**: gli indirizzi logici sono tradotti in fisici.

## Riepilogo per l'esame

- La RAM va gestita perché è limitata e costosa; la gerarchia va da registri a storage secondario.
- Tre strategie: **fetch** (quando caricare: a richiesta/a previsione), **posizionamento** (dove), **sostituzione** (cosa rimuovere).
- Allocazione contigua (semplice, difficile trovare blocchi grandi) vs non contigua (flessibile, più complessa).
- Partizioni fisse → frammentazione **interna**; partizioni variabili → frammentazione **esterna**.
- Rimedi alla frammentazione esterna: **coalescing** e **compaction**.
- Posizionamento: first-fit (veloce), best-fit (minimo spreco), worst-fit (buco più grande), next-fit (riparte dall'ultimo punto).
- **Swapping**: sposta processi (contenuto + PCB) tra RAM e disco; costoso in I/O.
- Protezione tramite base/limite e modalità di esecuzione.

## Autoverifica

1. Differenza tra frammentazione interna ed esterna?
2. Confronta partizioni fisse e variabili.
3. Spiega first-fit, best-fit e worst-fit con un esempio.
4. Cos'è il coalescing? E la compaction?
5. A cosa serve lo swapping e qual è il suo costo?
6. Come si protegge la memoria tra processi?
7. Quali sono le tre famiglie di strategie di gestione della memoria e quale domanda affronta ciascuna?
8. Differenza tra fetch a richiesta e fetch a previsione?
9. Quali vantaggi e svantaggi ha l'allocazione contigua rispetto a quella non contigua?
10. Perché next-fit è considerato una variante di first-fit?
