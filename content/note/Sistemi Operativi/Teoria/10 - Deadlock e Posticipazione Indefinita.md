# 10 - Deadlock e Posticipazione Indefinita

[[Sistemi Operativi/Teoria/09 - Esecuzione Concorrente Asincrona|← 09 - Esecuzione Concorrente Asincrona]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/11 - Programmazione Concorrente|11 - Programmazione Concorrente →]]

**Capitolo PDF:** 10 (pp. 38–41)
**Argomenti:** deadlock, posticipazione indefinita (starvation), quattro condizioni necessarie, prevenzione (Havender), evitamento con l'algoritmo del banchiere (stati safe/unsafe), rilevamento con grafi di allocazione, recupero.

---

Un processo o un thread è in **deadlock** (blocco critico) se è in attesa di un **evento particolare che non accadrà mai**. In un **deadlock di sistema** uno o più processi si trovano in questo stato.

## 10.1 Esempi di deadlock

### 10.1.1 Deadlock di risorse

Il sistema è in stallo perché **ogni processo detiene una risorsa richiesta dall'altro** e nessuno dei due è disposto a rilasciare quella che detiene. Nel grafo: `R1` è allocata a `P1`; `P2` richiede `R1`; `P1` richiede `R2`; `R2` è allocata a `P2`.

```mermaid
flowchart LR
    R1((R1)) -->|allocata a| P1[P1]
    P1 -->|richiede| R2((R2))
    R2 -->|allocata a| P2[P2]
    P2 -->|richiede| R1
```

Il ciclo `R1 -> P1 -> R2 -> P2 -> R1` è l'**attesa circolare** (circular wait), caratteristica tipica del deadlock.

## 10.2 Problema correlato: posticipazione indefinita

La **posticipazione indefinita** (o **blocco indefinito**, **morte per fame**, *starvation*) può essere **devastante quanto un deadlock**. Può accadere per **polarizzazioni della politica di scheduling delle risorse**: se le risorse sono allocate in base alla **priorità**, un processo può attendere indefinitamente a causa del continuo arrivo di processi a priorità maggiore. Alcuni sistemi la evitano **incrementando gradualmente la priorità** di un processo in attesa: questa tecnica si chiama **invecchiamento (aging)**.

Differenza deadlock / starvation:

| | Deadlock | Starvation (posticipazione indefinita) |
|---|---|---|
| Chi è bloccato | un **insieme** di processi | un **singolo** processo (potenzialmente per sempre) |
| Stato del sistema | nessuno del gruppo può proseguire | il sistema non è bloccato, il processo è pronto ma viene sempre scavalcato |
| Causa tipica | attesa circolare di risorse | politica di scheduling/priorità sfavorevole |

## 10.3 Quattro condizioni necessarie per i deadlock

Per l'esistenza di un deadlock sono necessarie **tutte e quattro** le seguenti condizioni:

1. **Mutua esclusione**: una risorsa è acquisibile da **un solo processo alla volta**.
2. **Hold-and-wait** (possesso e attesa): un processo che ha acquisito una risorsa la può mantenere mentre attende di ottenerne altre.
3. **No-preemption** (nessun rilascio forzato): una volta ottenuta una risorsa, il sistema non può toglierla finché il processo non ha finito di utilizzarla.
4. **Attesa circolare**: due o più processi sono bloccati in una **catena circolare** in cui ciascuno attende una o più risorse mantenute dal successivo.

Se **una sola** di queste condizioni è negata, il deadlock non può verificarsi.

## 10.4 Risoluzione dei deadlock

Quattro aree di interesse principale:

| Strategia | Obiettivo | Costo / note |
|---|---|---|
| **Deadlock prevention** | rimuovere dal sistema la **possibilità** di sviluppo di un deadlock | vincoli rigidi, basso utilizzo delle risorse |
| **Deadlock avoidance** | imporre condizioni **meno limitanti** per un migliore utilizzo delle risorse | serve conoscere in anticipo le richieste massime |
| **Deadlock detection** | usata dove si può tollerare che i deadlock accadano; determinare **se** è avvenuto un deadlock e identificare processi e risorse coinvolti | overhead periodico |
| **Deadlock recovery** | liberare il sistema dai deadlock, in modo che i processi coinvolti possano completare l'esecuzione liberando le risorse | perdita di lavoro |

Esiste anche l'approccio di **ignorare** il problema (comune nei SO general-purpose), accettando il rischio.

## 10.5 Prevenzione del deadlock

La **deadlock prevention** condiziona un sistema per **eliminare qualsiasi possibilità** di deadlock: non può verificarsi se una qualsiasi delle quattro condizioni non è soddisfatta. La prima condizione (**mutua esclusione**) **non può essere violata** in generale (alcune risorse sono intrinsecamente non condivisibili; rendere condivisibili le risorse non è sempre possibile). Le altre tre (attesa, nessuna prelazione, attesa circolare) sono gestite dalle **strategie di Havender**.

### 10.5.1 Inibizione della condizione wait-for

La prima strategia di Havender richiede che **tutte le risorse necessarie** a un processo per completare il lavoro siano **richieste insieme**.

- Comporta un'**allocazione inefficiente** delle risorse.
- Un modo migliore: dividere il programma in vari thread che vadano in esecuzione in modo relativamente indipendente.
- Può causare **posticipazione indefinita** se favorisce i processi con piccole richieste rispetto a quelli che tentano di accumularne molte.

### 10.5.2 Inibizione della condizione di no-preemption

I processi possono **liberare risorse** (perdendo lavoro) quando le risorse vengono interrotte; se un processo chiede una risorsa non disponibile, rilascia quelle che ha (rollback).

- Può comportare un **overhead considerevole**, perché i processi devono essere riavviati.
- I processi con basso fabbisogno di risorse sono preferiti rispetto a quelli che tentano di accumularne molte.
- Il **rinvio indefinito** può essere un problema in un sistema occupato, poiché un processo deve liberare le risorse accumulate per poterne richiedere ancora di più.

### 10.5.3 Inibizione della condizione di attesa circolare

La terza strategia evita le attese circolari: si assegna un **numero a ogni risorsa** gestita dal sistema, creando un **ordinamento lineare** delle risorse. Un processo deve richiedere le proprie risorse in **ordine strettamente crescente**. È la tecnica più usata.

Svantaggi:

- **non è flessibile**: se si aggiungono o tolgono risorse, i programmi esistenti potrebbero dover essere riscritti;
- è difficile **determinare l'ordine** in un sistema.

## 10.6 Deadlock avoidance con l'algoritmo del banchiere

L'**algoritmo del banchiere** previene i deadlock nei sistemi operativi che hanno le seguenti proprietà:

- il SO condivide un **numero fisso di risorse, $t$**, tra un **numero fisso di processi, $n$**;
- ogni processo specifica **anticipatamente il numero massimo** di risorse necessarie al suo completamento;
- il SO accetta la richiesta di un processo se la sua massima richiesta **non eccede** il numero totale di risorse $t$ disponibili nel sistema;
- un processo deve attendere prima di ottenere una risorsa aggiuntiva, ma il SO garantisce un **tempo di attesa finito**;
- se il SO è in grado di soddisfare la massima richiesta di un processo, deve garantire che le risorse saranno **usate e restituite in un tempo finito**.

Il sistema è in uno **stato safe** se il SO è in grado di garantire che **tutti i processi possano completare il proprio lavoro in un tempo finito** (esiste una **sequenza sicura**); altrimenti è in uno **stato unsafe**.

Quattro termini descrivono la distribuzione delle risorse:

- $max(P_i)$: numero **massimo** di risorse richiesto da $P_i$ durante la sua esecuzione;
- $loan(P_i)$: **prestito attuale**, cioè le risorse che $P_i$ ha già ottenuto dal sistema;
- $claim(P_i)$: **richiesta attuale** = $max(P_i) - loan(P_i)$;
- $a$: risorse ancora **disponibili**, con $t$ totale delle risorse:

$$a = t - \sum_{i=1}^{n} loan(P_i)$$

Corrispondenza con la notazione a matrici: `Available` = $a$, `Max` = $max$, `Allocation` = $loan$, `Need` = $claim$ ($Need = Max - Allocation$).

### 10.6.1 Esempio di stato safe

Totale risorse $t = 12$; risorse disponibili $a = 2$.

| Processo | max($P_i$) | loan($P_i$) | claim($P_i$) |
|---|---|---|---|
| P1 | 4 | 1 | 3 |
| P2 | 6 | 4 | 2 |
| P3 | 8 | 5 | 3 |

Verifica ($a = 12 - (1+4+5) = 2$): esiste una **sequenza sicura**.

1. $P_2$ ha claim $2 \le a = 2$: può completare e restituisce le 4 risorse che aveva in prestito, $a = 2 + 4 = 6$.
2. $P_1$ ha claim $3 \le 6$: completa, restituisce 1, $a = 7$.
3. $P_3$ ha claim $3 \le 7$: completa, restituisce 5, $a = 12 = t$.

Sequenza sicura: $P_2, P_1, P_3$ -> stato **safe** (va bene anche $P_2, P_3, P_1$: ne basta una).

### 10.6.2 Esempio di stato unsafe

Totale risorse $t = 12$; risorse disponibili $a = 1$.

| Processo | max($P_i$) | loan($P_i$) | claim($P_i$) |
|---|---|---|---|
| P1 | 10 | 8 | 2 |
| P2 | 5 | 2 | 3 |
| P3 | 3 | 1 | 2 |

Verifica ($a = 12 - (8+2+1) = 1$): nessun processo ha claim $\le 1$ (le claim sono 2, 3, 2), quindi **nessuno può essere certo di completare** -> stato **unsafe**. (Unsafe non significa deadlock già avvenuto, ma che il SO non può più garantirne l'assenza.)

### 10.6.3 Esempio di transizione da stato safe a unsafe

Partendo dallo stato safe di 10.6.1, $P_3$ richiede e ottiene **una risorsa in più** (loan da 5 a 6). Totale $t = 12$; disponibili $a = 1$.

| Processo | max($P_i$) | loan($P_i$) | claim($P_i$) |
|---|---|---|---|
| P1 | 4 | 1 | 3 |
| P2 | 6 | 4 | 2 |
| P3 | 8 | 6 | 2 |

Con $a = 1$ nessuna claim (3, 2, 2) è soddisfacibile: lo stato è diventato **unsafe**. Il banchiere avrebbe dovuto **negare** (sospendere) la richiesta di $P_3$, anche se la risorsa era disponibile.

### 10.6.4 Allocazione delle risorse dell'algoritmo del banchiere

Sono consentite le seguenti condizioni:

- **mutua esclusione**: i processi rivendicano l'uso esclusivo delle risorse di cui necessitano;
- **wait-for**: i processi possono detenere risorse mentre richiedono e attendono risorse aggiuntive;
- **no-preemption**: i processi non possono essere interrotti da un processo che detiene tali risorse.

Il sistema acconsente **solo alle richieste che portano a stati safe**. Le richieste che portano a stati unsafe sono **ripetutamente negate** fino a che possano essere soddisfatte. In questo modo il sistema si mantiene in stato safe e tutti i processi completano in tempo finito.

**Algoritmo di sicurezza** (con le matrici):

1. `Work = Available`; `Finish[i] = false` per tutti.
2. Cerca un processo `i` con `Finish[i] == false` e `Need[i] <= Work`.
3. Se esiste: `Work += Allocation[i]`, `Finish[i] = true`, torna al passo 2.
4. Se tutti `Finish[i] == true` -> stato **sicuro**, altrimenti **non sicuro**.

### 10.6.5 Punti deboli dell'algoritmo del banchiere

L'algoritmo permette il proseguimento di processi che sarebbero stati in attesa con la prevenzione, ma ha difetti:

- richiede un **numero fisso di risorse** da allocare;
- richiede che la **popolazione dei processi** resti fissa;
- richiede che il banchiere soddisfi tutte le richieste **in un tempo finito**;
- richiede che i clienti **restituiscano i prestiti in un tempo finito**;
- esige che i processi **dichiarino anticipatamente la massima richiesta**;
- ha un overhead di calcolo.

## 10.7 Deadlock detection

La **deadlock detection** determina **l'esistenza** di un deadlock e **identifica i processi e le risorse** coinvolti. Gli algoritmi di rilevazione possono portare a un **significativo carico d'esecuzione**. Periodicamente il SO costruisce il **grafo di attesa (wait-for graph)** o esegue un algoritmo simile al banchiere. Con una sola istanza per risorsa si cerca un **ciclo** nel wait-for graph; con più istanze si usa un algoritmo basato su `Available`, `Allocation`, `Request`.

### 10.7.1 Grafi di allocazione delle risorse

Nodi: **processi** (rettangoli) e **risorse** (cerchi; i pallini interni sono le istanze identiche); archi di **richiesta** (processo -> risorsa) e di **assegnazione** (risorsa -> processo). Casi della figura:

- **(a)** $P_1$ richiede una risorsa di tipo $R_1$, di cui esistono **due istanze identiche**: `P1 -> R1`.
- **(b)** Una delle due istanze identiche di $R_2$ è stata **allocata** a $P_2$: `R2 -> P2`.
- **(c)** $P_3$ richiede $R_3$, che è allocata a $P_4$: `P3 -> R3 -> P4`.
- **(d)** $P_5$ ha ottenuto $R_5$, richiesta da $P_6$; $P_6$ ha ottenuto $R_4$, richiesta da $P_5$: la classica **attesa circolare**.

```mermaid
flowchart LR
    subgraph c [c]
        P3[P3] -->|richiede| R3((R3)) -->|allocata a| P4[P4]
    end
    subgraph d [d - attesa circolare]
        R5((R5)) -->|allocata a| P5[P5]
        P5 -->|richiede| R4((R4))
        R4 -->|allocata a| P6[P6]
        P6 -->|richiede| R5
    end
```

Un **ciclo** nel grafo è condizione **necessaria** per il deadlock; è **sufficiente** solo se ogni risorsa ha una **sola istanza** (ciclo <=> deadlock). Con più istanze un ciclo non implica necessariamente deadlock.

## 10.8 Recupero del deadlock

Una volta che il sistema è in deadlock, va "distrutto" **eliminando una o più delle quattro condizioni necessarie**.

- **Sospensione/ripristino (suspend/resume)**: permette di fermare temporaneamente un processo, rimuovendo momentaneamente anche le sue risorse e, una volta che il sistema è safe, **farlo riprendere senza perdita di lavoro**.
- **Checkpoint/rollback**: precursore del meccanismo di sospensione/ripristino; **limita la perdita di lavoro** al momento in cui è stato creato l'ultimo checkpoint.
- **Terminazione dei processi**: terminare tutti i processi in deadlock oppure uno alla volta fino a sbloccare il sistema.
- **Preemption delle risorse**: togliere risorse a un processo e assegnarle ad altri (richiede rollback).
- **Scelta della vittima**: in base a costo minimo, priorità, numero di risorse possedute.

## Riepilogo per l'esame

- **Deadlock** = attesa circolare di risorse; servono **tutte e quattro** le condizioni: mutua esclusione, hold-and-wait, no-preemption, attesa circolare.
- **Starvation / posticipazione indefinita**: un processo è scavalcato di continuo; rimedio: **aging**. Non coincide con il deadlock.
- **Prevenzione** (Havender): negare hold-and-wait (richiedere tutto insieme), no-preemption (rilascio), attesa circolare (**ordinamento lineare** delle risorse); la mutua esclusione non è negabile.
- **Evitamento**: **banchiere**; $a = t - \sum loan$, $claim = max - loan$; stato **safe** se esiste una sequenza sicura; si concedono solo richieste che portano a stati safe.
- Esempi: safe ($t=12$, $a=2$, sequenza $P_2,P_1,P_3$); unsafe ($a=1$, claim 2/3/2); transizione safe->unsafe quando $P_3$ prende una risorsa in più.
- **Rilevamento**: grafo di allocazione/wait-for; con istanza singola ciclo = deadlock. **Recupero**: sospensione/ripristino, checkpoint/rollback, terminazione, preemption.

## Autoverifica

1. Elenca le quattro condizioni necessarie per il deadlock.
2. Differenza tra prevenzione ed evitamento?
3. Descrivi l'algoritmo del banchiere.
4. Cos'è uno stato sicuro?
5. Come si rileva un deadlock con una sola istanza per risorsa?
6. Differenza tra deadlock e starvation? Cos'è l'invecchiamento?
7. Nell'esempio con $t=12$, $a=2$ e claim 3, 2, 3, trova una sequenza sicura.
8. Perché lo stato con $a=1$ e claim 2, 3, 2 è unsafe?
9. Perché la richiesta di una risorsa aggiuntiva da parte di $P_3$ (loan 5 -> 6) va negata dal banchiere?
10. Quali sono i punti deboli dell'algoritmo del banchiere?
11. Quali sono le tre strategie di Havender e i loro svantaggi?
12. Un ciclo nel grafo di allocazione implica sempre deadlock? Quando sì?
