# Esami Passati

[[Sistemi Operativi/Esercizi/Simulazione Prova Finale|← Simulazione Prova Finale]] | [[Sistemi Operativi/Indice|Indice]]

**Contenuto:** tracce trascritte delle prove di Sistemi Operativi (UniPA, prof. Augello) dal 2023 al 2026, con le soluzioni dello studente commentate, le risposte modello ai quesiti di teoria e l'impostazione degli esercizi senza soluzione.
**Fonti:** foto dei fogli e resoconti a memoria in `Sistemi Operativi/Esercizi/Esami/`. Dove la foto è tagliata o il testo è un resoconto a memoria lo segnalo.

---

## Struttura delle prove

| Prova | Durata | Contenuto tipico |
|---|---|---|
| **Prova in itinere** (29/04/2026) | 80 min (1 h 20), pesa 1/3 del voto finale | 1 programma C con `fork`/pipe/`exec` + 1 sola thread function pthread + 1 domanda di teoria |
| **Prova finale 2026** (11/06 e appelli successivi) | 120 min | 1 monitor Java (+ deadlock e posticipazione indefinita) + 1 script bash + 1 o 2 domande di teoria; nel terzo appello anche 1 esercizio C con processi e pipe |
| **Compito completo** (anni passati, 2023 e 2025) | 150 min (2 h 30) | 1 monitor Java + 1 script bash + 1 esercizio C (processi o pthread) + 2 domande di teoria |

Regole ricorrenti:

- Ogni monitor chiede **sempre** anche la "definizione di deadlock e posticipazione indefinita e una soluzione che eviti entrambi i fenomeni" (risposta modello in [[#Risposta modello fissa sui monitor]]).
- Gli script bash lavorano sull'ambiente reale (processi con `ps`/`pgrep`/`kill`, permessi dei file, estensioni in una cartella, CSV) e vogliono sempre i **controlli appropriati sull'input**.
- Gli esercizi pthread dell'itinere chiedono **solo la thread function** con il prototipo POSIX `void *f(void *)` e la gestione corretta di input e output.
- Regolamento stampato sul foglio: la consegna del compito equivale all'inizio dell'esame; non è consentito collaborare, portare libri, fotocopie, appunti, né tenere accesso al telefono; chi viola le regole ha il compito ritirato e la prova annullata; **non vengono corretti i compiti scritti a matita**; nella valutazione si tiene **pesantemente conto della chiarezza espositiva**.
- Ogni foglio va intestato con cognome, nome e lettera del compito.

## Argomenti usciti

| Argomento | Prove in cui è uscito | Nota di teoria |
|---|---|---|
| Algoritmo di Lamport (bakery), limiti di Peterson superati | Finale 11/06/2026 (Q3), 26/06/2025 (Q4) | [[Sistemi Operativi/Teoria/09 - Esecuzione Concorrente Asincrona\|09 - Esecuzione Concorrente Asincrona]] (9.2.2, 9.2.3) |
| Deadlock: definizione, quattro condizioni, algoritmo del banchiere | Secondo appello 2026; definizione in ogni monitor | [[Sistemi Operativi/Teoria/10 - Deadlock e Posticipazione Indefinita\|10 - Deadlock e Posticipazione Indefinita]] |
| Posticipazione indefinita (starvation, aging) | Tutti i monitor | [[Sistemi Operativi/Teoria/10 - Deadlock e Posticipazione Indefinita\|10 - Deadlock e Posticipazione Indefinita]] (10.2) |
| Monitor Java (`synchronized`, `wait`, `notifyAll`) | Tutte le prove finali e i compiti completi | [[Sistemi Operativi/Teoria/11 - Programmazione Concorrente\|11 - Programmazione Concorrente]] |
| Interrupt | Secondo appello 2026 | [[Sistemi Operativi/Teoria/03 - Processi\|03 - Processi]] (3.3), [[Sistemi Operativi/Teoria/02 - Fondamenti di Hardware e Software\|02 - Fondamenti di Hardware e Software]] (2.7.3) |
| POSIX (API, Pthread) | Secondo appello 2026 | [[Sistemi Operativi/Teoria/04 - Thread\|04 - Thread]] (4.5), [[Sistemi Operativi/Teoria/02 - Fondamenti di Hardware e Software\|02 - Fondamenti di Hardware e Software]] (2.10) |
| Proprietà delle primitive di mutua esclusione, disabilitazione degli interrupt | Terzo appello 2026 | [[Sistemi Operativi/Teoria/09 - Esecuzione Concorrente Asincrona\|09 - Esecuzione Concorrente Asincrona]] (9.1.2, 9.3.1) |
| Modelli di thread, thread a livello kernel | Terzo appello 2026 | [[Sistemi Operativi/Teoria/04 - Thread\|04 - Thread]] (4.2) |
| Diagramma degli stati dei thread | 10/07/2023 | [[Sistemi Operativi/Teoria/04 - Thread\|04 - Thread]] (4.1) |
| Frammentazione esterna | Itinere 29/04/2026 | [[Sistemi Operativi/Teoria/05 - Gestione e Organizzazione della Memoria\|05 - Gestione e Organizzazione della Memoria]] (5.5) |
| Obiettivi dello scheduler, algoritmi preemptive | 26/06/2025 | [[Sistemi Operativi/Teoria/13 - Scheduling del Processo\|13 - Scheduling del Processo]] |
| Linking dopo la compilazione | 26/06/2023 | [[Sistemi Operativi/Teoria/02 - Fondamenti di Hardware e Software\|02 - Fondamenti di Hardware e Software]] (2.11-2.13) |
| Hard link e soft link | 10/07/2023 | **non coperto dalle note** (né dal PDF) |
| Struttura e ruolo degli i-node | 26/06/2023 | **non coperto dalle note** (né dal PDF) |
| Script bash (CSV, `ps`/`kill`, permessi, estensioni, conteggi) | Tutte le prove finali e i compiti completi | [[Sistemi Operativi/Teoria/12 - Linux Scripting\|12 - Linux Scripting]], [[Sistemi Operativi/Teoria/08 - Linux\|08 - Linux]] |
| C con `fork`, pipe, `exec` | Itinere, Terzo appello, 2025, 26/06/2023 | [[Sistemi Operativi/Teoria/03 - Processi\|03 - Processi]] |
| C con pthread | Itinere, Secondo appello, 10/07/2023 | [[Sistemi Operativi/Teoria/04 - Thread\|04 - Thread]] (4.5) |

Per gli esercizi pratici di allenamento vedi [[Sistemi Operativi/Esercizi/Esercizi - Monitor|Esercizi - Monitor]], [[Sistemi Operativi/Esercizi/Esercizi - Scripting|Esercizi - Scripting]], [[Sistemi Operativi/Esercizi/Esercizi - Thread in C e Java|Esercizi - Thread in C e Java]].

---

## Risposta modello fissa sui monitor

Domanda (presente in tutti i monitor): *definizione di deadlock e posticipazione indefinita e soluzione che eviti entrambi i fenomeni.* Teoria: [[Sistemi Operativi/Teoria/10 - Deadlock e Posticipazione Indefinita|10 - Deadlock e Posticipazione Indefinita]].

**Definizioni.**

- **Deadlock**: un thread (o un insieme di thread) è in deadlock se attende un evento che non accadrà mai, perché può essere causato solo da un altro thread dell'insieme, a sua volta bloccato. Servono tutte e quattro le condizioni: mutua esclusione, hold-and-wait, no-preemption, attesa circolare.
- **Posticipazione indefinita** (starvation): un thread pronto a proseguire viene scavalcato di continuo da altri (tipicamente per una politica a priorità) e non ottiene mai la risorsa. Il sistema nel suo insieme avanza, a differenza del deadlock.

**Soluzione nel monitor (schema riutilizzabile).**

1. *Niente hold-and-wait*: il cliente prende una sola risorsa per volta; la verifica della condizione e l'acquisizione avvengono in un unico metodo `synchronized` (atomico). Mentre attende con `wait()` rilascia il lock del monitor e non possiede nessuna risorsa. Si nega così anche l'attesa circolare.
2. *Rilascio garantito*: la risorsa è tenuta solo per la durata dell'uso e il metodo di uscita/riconsegna la rilascia sempre (`finally`) e chiama `notifyAll()`. Si usa `while (condizione) wait();` e mai `if`, così nessuna notifica va persa (un wake-up perso sarebbe un deadlock "logico").
3. *Niente starvation dentro una classe*: code **FIFO** (lista di ticket o `LinkedList` con controllo "sono in testa").
4. *Niente starvation tra classi*: se una classe ha priorità sull'altra, si applica **aging** (la priorità di chi attende cresce) oppure una **quota** (dopo K clienti prioritari consecutivi passa il primo della classe inferiore).
5. *Dichiarare le assunzioni* (es. ogni cliente prima o poi esce): lo stesso criterio di "tempo finito" richiesto dall'algoritmo del banchiere.

Nei monitor qui sotto riporto solo i punti specifici dello scenario.

---

## Terzo appello 2026

*Appello successivo alla finale dell'11/06/2026, data non nota. Traccia dal file di testo `Terzo appello.txt` (refusi corretti).*

### Quesito 1 - Monitor (ponte a corsia unica)

Un ponte è dotato di una sola corsia, che può sostenere al massimo **P veicoli**. L'accesso è regolato con una **coda FIFO**. Oltre ai veicoli normali esistono i **veicoli speciali** (polizia, ambulanze, ecc.) che hanno la **precedenza** sugli altri. Un **vigile** si occupa di cambiare il verso della carreggiata quando:

- la coda di quel senso di marcia è vuota;
- si raggiunge il numero di P veicoli sul ponte.

Il testo della traccia stampata richiede di modellare lo scenario con thread Java e monitor (formula standard; nel file di testo è omessa). Si fornisca la definizione di deadlock e posticipazione indefinita e si fornisca una soluzione che eviti entrambi i fenomeni.

**Impostazione.**

- Stato: `senso` corrente (0/1), `sulPonte`, per ciascun senso una coda FIFO dei normali e un contatore dei speciali in attesa (o due code per senso, speciali prima). Il vigile è un thread che invoca `cambiaSenso()`.
- Un veicolo entra se `senso == mio && sulPonte < P` e se non c'è davanti a lui uno speciale in attesa nello stesso senso (precedenza) né un normale più vecchio (FIFO). Esce con `esci()` che decrementa `sulPonte` e fa `notifyAll()`.
- `cambiaSenso()` attende (`wait`) finché la coda del senso corrente è vuota **oppure** è stato raggiunto il limite P; poiché il senso si inverte solo a ponte vuoto, aspetta anche `sulPonte == 0` (assunzione da dichiarare).
- Per il limite "P veicoli" conviene contare i veicoli ammessi nel turno corrente, non solo quelli presenti, altrimenti un senso con traffico continuo monopolizza il ponte.

**Deadlock e posticipazione (punti specifici).** Se il vigile aspetta che il ponte si svuoti e i veicoli sul ponte non escono mai, tutto si blocca: assumere che l'attraversamento termini sempre. Le code vuote del senso corrente garantiscono che il senso opposto non attenda per sempre; il limite P per turno impedisce che un senso monopolizzi il ponte. Gli speciali possono far morire di fame i normali: quota (dopo K speciali consecutivi passa un normale). Risposta generale: [[#Risposta modello fissa sui monitor]].

### Quesito 2 - Teoria (mutua esclusione)

Spiegare le **proprietà desiderabili** per delle primitive di mutua esclusione e spiegare **come disabilitare gli interrupt aiuta** la mutua esclusione.

**Risposta modello.** Teoria: [[Sistemi Operativi/Teoria/09 - Esecuzione Concorrente Asincrona|09 - Esecuzione Concorrente Asincrona]] (9.1.2, 9.3.1).

- Una primitiva (`enterMutualExclusion` / `exitMutualExclusion`) deve garantire: **mutua esclusione** (al più un thread nella sezione critica), **progresso** (se nessuno è nella CS e qualcuno vuole entrare, la decisione non è rimandata all'infinito e coinvolge solo i thread che vogliono entrare), **attesa limitata** (nessuna posticipazione indefinita: dopo che un thread ha chiesto di entrare, gli altri possono entrare solo un numero limitato di volte prima di lui).
- Requisiti accessori: nessuna ipotesi su velocità o numero dei processori, basso overhead, nessun thread fuori dalla CS può bloccare gli altri.
- *Disabilitare gli interrupt*: la preemption (tipicamente l'interrupt del timer) è ciò che permette a un altro thread di entrare nella CS a metà di un'operazione sui dati condivisi. Se il thread maschera le interruzioni prima della CS, il dispatcher non può togliergli la CPU: la CS diventa ininterrompibile e la mutua esclusione è ottenuta. Si riabilitano all'uscita.
- Limiti: funziona **solo su monoprocessore** (altri core continuano a eseguire), è un'istruzione privilegiata, è system-wide e poco scalabile, può causare deadlock se il thread si blocca con gli interrupt disabilitati, ritarda la gestione di I/O. Si usa raramente e solo per brevissime sezioni nel kernel.

### Quesito 3 - Script bash (conteggio per estensione)

Si scriva uno script bash che dato in input una **cartella** e **due estensioni**:

- trovi solo i file con quelle estensioni;
- salvi il risultato come `estensione : occorrenze` in un file `ppo.csv`.

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/12 - Linux Scripting|12 - Linux Scripting]].

- Controlli: esattamente 3 argomenti; il primo è una directory (`-d`) leggibile; le estensioni non vuote (accettare anche con il punto iniziale e normalizzarle); la directory corrente è scrivibile per creare `ppo.csv`.
- Per ogni estensione: `find "$dir" -type f -name "*.$ext" | wc -l` (decidere e dichiarare se ricorsivo o `-maxdepth 1`).
- Scrivere con `echo "$ext : $n" >> ppo.csv` dopo aver azzerato il file con `: > ppo.csv`.
- Usare sempre le virgolette per gestire nomi con spazi.

### Quesito 4 - C (processi F1 - P - F2)

Si scriva un programma in linguaggio C per generare **soltanto** i processi schematizzati in figura: **F1 - P - F2** (P al centro, F1 e F2 suoi figli). Implementare il seguente comportamento:

- il processo **P** riceve in input il nome di un file, lo invia al processo **F2** e attende la fine del processo **F1**;
- **F2** riceve da P il nome e lo invia a **F1**;
- **F1** riceve il nome del file ed esegue il comando bash.

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/03 - Processi|03 - Processi]]. La soluzione dello studente in [[#Prova in itinere 29/04/2026]] è una variante di questo schema.

- Due pipe, `p1` (P -> F2) e `p2` (F2 -> F1), **create da P prima dei due `fork`**: i figli ereditano solo i descrittori già esistenti al momento del `fork`.
- In ogni processo chiudere le estremità inutilizzate (altrimenti la `read` non vede mai l'EOF): P tiene solo `p1[1]`; F2 `p1[0]` e `p2[1]`; F1 solo `p2[0]`.
- P: `fgets` del nome, `write` su `p1`, `close`, `waitpid(pid_F1)`. F2: `read` da `p1`, `write` su `p2`. F1: `read` da `p2`, toglie il `\n`, `execl`/`execlp` (o `system`) e in caso di errore `perror` + `exit(1)`.
- Controllare i valori di ritorno di `pipe`, `fork`, `read` (`n < 0`, `n == 0`).

### Quesito 5 - Teoria (modelli di thread)

Spiegare quali sono i vari **modelli di thread** e quali sono i **vantaggi del thread a livello kernel**.

**Risposta modello.** Teoria: [[Sistemi Operativi/Teoria/04 - Thread|04 - Thread]] (4.2).

- **Thread a livello utente** (molti a uno): creati da una libreria in spazio utente, trasparenti al SO che vede un solo contesto di esecuzione. Creazione e switch molto veloci e portabili, ma una system call bloccante ferma tutto il processo e non c'è parallelismo reale su più CPU.
- **Thread a livello kernel** (uno a uno): ogni thread utente ha un proprio contesto che il SO sa schedulare. Condividono lo spazio di indirizzamento del processo (diversi dai processi pesanti).
- **Modello ibrido** (molti a molti): più thread utente su un insieme di thread kernel; combina efficienza e parallelismo, ma rende più complessa la gestione dei segnali e della maschera.
- *Vantaggi dei thread kernel*: vero **parallelismo** su più processori (il kernel esegue contemporaneamente più thread dello stesso processo); un thread bloccato (I/O, system call) **non blocca** gli altri; scheduling e gestione dei segnali per singolo thread (una maschera per thread, compatibile con POSIX). Svantaggio: creazione e switch più costosi (passano dal kernel).

---

## Secondo appello 2026

*Appello successivo alla finale dell'11/06/2026, data non nota. **Resoconto a memoria** di uno studente (`Secondo appello.txt`): il testo esatto delle tracce non è noto, quindi le richieste sono riassunte e non fedeli parola per parola.*

### Quesito - Thread in C (pthread)

In un array di `char` sostituire le lettere **minuscole dalla a alla l in maiuscole** e le **maiuscole dalla M alla Z in minuscole**.

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/04 - Thread|04 - Thread]] (4.5).

- Probabile struttura simile all'itinere (due thread, uno per categoria): struct con `char *v`, `int n`, categoria; thread function `void *f(void *arg)`.
- Condizioni: `c >= 'a' && c <= 'l'` -> `toupper`; `c >= 'M' && c <= 'Z'` -> `tolower`; tutti gli altri caratteri restano invariati. Se i thread sono due, ognuno modifica solo elementi della propria categoria (nessuna mutex necessaria, e un elemento convertito dall'altro thread non rientra nella propria categoria).
- Restituire (se richiesto) il numero di modifiche con memoria allocata, non l'indirizzo di una variabile locale; `pthread_join` nel main; compilare con `-pthread`.

### Quesito - Script bash (occorrenze di una parola)

Dati in input un file e una parola, contare quante volte la parola compare e salvare il risultato in `report.txt`.

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/12 - Linux Scripting|12 - Linux Scripting]].

- Controlli: esattamente 2 argomenti, file regolare e leggibile, parola non vuota, directory corrente scrivibile.
- Contare le **occorrenze**, non le righe: `grep -o -w -- "$parola" "$file" | wc -l` (`-o` stampa una occorrenza per riga, `-w` solo parole intere; senza `-w` conta anche sottostringhe). Dichiarare se il confronto è case sensitive (`-i`).
- Scrivere con `echo "$n" > report.txt`.

### Quesito - Monitor (ospedale)

Un ospedale ha tre tipi di pazienti: **urgenti**, **programmati**, **non urgenti**, con questa priorità (urgenti > programmati > non urgenti). I **programmati** vanno serviti in base al **numero loro riservato**, gli altri in ordine **FIFO**. (Numero di medici/postazioni non noto: si introduce un parametro M.) Presumibilmente anche qui la definizione di deadlock e posticipazione indefinita, come per tutti i monitor.

**Impostazione.**

- Stato: `liberi` (postazioni/medici), coda FIFO degli urgenti, coda FIFO dei non urgenti, struttura ordinata (`TreeSet`/`PriorityQueue`) dei numeri dei programmati in attesa.
- Condizioni di attesa: un urgente aspetta `liberi == 0` o urgenti più vecchi; un programmato con numero `k` aspetta finché `liberi == 0`, ci sono urgenti in attesa o `k` non è il minimo tra i programmati; un non urgente aspetta anche che non ci siano urgenti né programmati in attesa. Uscita: `liberi++` e `notifyAll()`.
- Variante "numero riservato" = turno prenotato in sequenza: servire il numero successivo `prossimo` rischia deadlock logico se quel paziente non si presenta; preferire "il minimo tra i presenti".

**Deadlock e posticipazione (punti specifici).** Con tre livelli di priorità i **non urgenti** (e i programmati) possono morire di fame se arrivano sempre urgenti: aging (dopo un'attesa T il paziente sale di livello) o quota (ogni K pazienti più prioritari ne passa uno inferiore). Risposta generale: [[#Risposta modello fissa sui monitor]].

### Quesito - Teoria (interrupt e POSIX)

**Interrupt.** Risposta modello. Teoria: [[Sistemi Operativi/Teoria/03 - Processi|03 - Processi]] (3.3) e [[Sistemi Operativi/Teoria/02 - Fondamenti di Hardware e Software|02 - Fondamenti di Hardware e Software]] (2.7.3).

- Un'**interruzione** è un segnale che permette al processore di rispondere a eventi: è un mezzo a basso costo per richiamare la sua attenzione, alternativo al **polling** (chiedere ripetutamente lo stato dei dispositivi).
- Si distinguono interruzioni **asincrone** (esterne: timer, tastiera, I/O, DMA), indipendenti dall'istruzione corrente, e **sincrone** (generate dall'istruzione in esecuzione: trap, fault, eccezioni, system call). Le **exception** segnalano errori.
- Elaborazione: il dispositivo attiva la linea di interruzione; il processore completa l'istruzione corrente, salva lo stato minimo, salta al gestore (ISR, individuato dalla tabella dei vettori); il gestore agisce; si ripristina lo stato e il processo interrotto riprende.
- Importanza per il SO: permettono multiprogrammazione e scheduling a quanti (timer), notifica del completamento di I/O, protezione (le trap passano il controllo al kernel).

**POSIX.** Risposta modello. Teoria: [[Sistemi Operativi/Teoria/04 - Thread|04 - Thread]] (4.5) e [[Sistemi Operativi/Teoria/02 - Fondamenti di Hardware e Software|02 - Fondamenti di Hardware e Software]] (2.10).

- **POSIX** è uno standard di API (e di shell/utility) per SO di tipo Unix: garantisce la portabilità del codice tra sistemi conformi (Linux, macOS). È un esempio di API che nasconde le system call.
- **Pthread** sono le API POSIX per i thread in C (`pthread_create`, `pthread_join`, `pthread_exit`, `pthread_cancel`). Una thread function ha prototipo `void *f(void *)`.
- POSIX stabilisce che **registri, stack e maschera dei segnali** siano individuali per ogni thread, mentre tutte le altre risorse sono condivise nel processo; i gestori dei segnali sono comuni. Un segnale sincrono generato da un'eccezione va solo al thread colpevole; un segnale non specifico di un thread è inoltrato a un thread che non lo maschera.

### Quesito - Teoria (deadlock e algoritmo del banchiere)

**4 condizioni del deadlock + algoritmo del banchiere.** Risposta modello. Teoria: [[Sistemi Operativi/Teoria/10 - Deadlock e Posticipazione Indefinita|10 - Deadlock e Posticipazione Indefinita]] (10.3, 10.6).

- Condizioni necessarie (tutte e quattro insieme): **mutua esclusione** (risorsa usata da un solo processo alla volta); **hold-and-wait** (un processo trattiene risorse mentre ne attende altre); **no-preemption** (la risorsa non può essere tolta); **attesa circolare** (catena chiusa di processi, ciascuno in attesa di una risorsa del successivo). Negandone una il deadlock non può verificarsi.
- **Banchiere** (deadlock *avoidance*): il SO ha `t` risorse fisse e `n` processi, ciascuno dichiara in anticipo il massimo `max(Pi)`. Si definiscono `loan(Pi)` (assegnate), `claim(Pi) = max - loan` e `a = t - sum loan` (disponibili).
- Uno stato è **safe** se esiste una sequenza sicura in cui tutti i processi completano; **unsafe** altrimenti (non implica deadlock, ma lo rende possibile). Il sistema accetta una richiesta solo se porta a uno stato safe, altrimenti il processo attende.
- Verifica di sicurezza: `Work = Available`; cercare un `i` non finito con `Need[i] <= Work`; se esiste `Work += Allocation[i]`, marcarlo finito e ripetere; stato safe se tutti finiscono.
- Punti deboli: risorse e processi in numero fisso, massimi dichiarati in anticipo, richiede che i processi restituiscano le risorse in tempo finito, overhead di calcolo.

---

## Prova finale A - 11/06/2026

*Durata 120 minuti. Foto del foglio con annotazioni a mano; testo anche in `Esame 11_06_2026.txt`.*

![[Sistemi Operativi/Esercizi/Esami/Esame 11_06_2026 Seconda Parte.jpeg]]

### Quesito 1 - Monitor (piscina)

Una piscina è dotata di **M corsie standard** ed **N corsie veloci**. Ciascuna corsia standard può ospitare contemporaneamente non più di **C1** nuotatori, mentre la massima capienza di ciascuna delle corsie veloci è **C2**. I clienti (occasionali o abbonati) si recano presso la piscina, scelgono un tipo di corsia e, quando arriva il loro turno, provano ad accedere alla vasca. Nel caso in cui tutte le corsie della tipologia prescelta siano occupate:

- i clienti **occasionali** vengono inseriti in una lista di attesa per essere successivamente serviti secondo un criterio **FIFO**;
- ai clienti **abbonati** viene offerta la possibilità di accedere a una delle corsie dell'altra tipologia, se ve n'è una con ancora capienza disponibile. Altrimenti i clienti abbonati vengono inseriti in una ulteriore lista di attesa che avrà **priorità rispetto ai clienti standard** non appena vi sarà una corsia libera.

Si supponga che periodicamente i clienti escano dalla vasca così che sia possibile effettuare nuovi accessi. Si modelli lo scenario descritto mediante thread in linguaggio Java usando il costrutto monitor. Si fornisca la definizione di deadlock e posticipazione indefinita e si fornisca una soluzione che eviti entrambi i fenomeni.

*Annotazioni a mano sul foglio (lettura incerta, vedi note finali):* "usare monitor come capienza globale"; "le file sono separate, normali e abbonati"; "se tutte le corsie hanno posto e non c'è nessuno in fila, vanno".

### Quesito 2 - Script bash

Si scriva uno script bash che dato in input un file di testo `file.csv` ed un intero C:

- calcoli la media dei valori della colonna C del file passato come argomento;
- salvi tale valore in un file di output denominato `report.txt`.

N.B. Si implementino i controlli appropriati per la verifica dell'input.

*Nota:* il foglio stampato dice `report.txt`, mentre il file di testo trascritto dice `report.csv`.

### Quesito 3 - Teoria (Lamport)

Si descriva il funzionamento ed il contesto di applicazione dell'algoritmo di Lamport e si discuta quali limitazioni dell'algoritmo di Peterson riesce a superare.

**Risposta modello.** Teoria: [[Sistemi Operativi/Teoria/09 - Esecuzione Concorrente Asincrona|09 - Esecuzione Concorrente Asincrona]] (9.2.2, 9.2.3).

- *Contesto*: mutua esclusione software (senza istruzioni atomiche) tra **n thread** con memoria condivisa. L'algoritmo del **panificio/salumeria**: ogni thread prende un "numerino" e viene servito in ordine crescente.
- *Strutture*: `choosing[n]` (booleani: il thread sta prendendo il biglietto) e `ticket[n]` (interi, 0 = non interessato).
- *Funzionamento*: il thread `x` pone `choosing[x] = true`, calcola `ticket[x] = max(ticket) + 1`, pone `choosing[x] = false`. Poi, per ogni altro thread `i`: attende che `choosing[i]` sia falso, quindi attende finché `ticket[i] != 0 && ticket[i] < ticket[x]`; a parità di biglietto passa il thread con indice minore (ordine lessicografico `(ticket, id)`). Dopo la sezione critica azzera `ticket[x]`.
- *Perché `choosing`*: senza di esso due thread potrebbero leggere lo stesso massimo o un thread potrebbe confrontarsi con un biglietto non ancora assegnato.
- *Limiti di Peterson superati*: (1) Peterson vale solo per **2 thread**, Lamport per **n**; (2) con Peterson non si può imporre un criterio di equità (**fairness**) a scelta, Lamport serve i thread in **ordine di arrivo** (biglietto crescente); attenzione a non scrivere che Peterson soffre di starvation: secondo le slide del corso (09, 5.4.2) *non* presenta né deadlock né posticipazione indefinita; (2b) sempre secondo le slide (5.4.3), Lamport funziona anche su sistemi **multiprocessore**; (3) come per Dekker/Peterson non servono istruzioni hardware speciali. In più, Lamport non richiede che lettura e scrittura delle variabili condivise siano atomiche (ulteriore proprietà, non nelle note).
- *Costi*: attesa attiva (spinlock) e O(n) confronti per ingresso, numero di thread noto a priori, i biglietti crescono finché ci sono sempre thread in competizione.

### Soluzione dello studente - esame.sh (Quesito 2)

File: `Sistemi Operativi/Esercizi/Esami/Soluzioni/esame.sh`

```bash
#!/bin/bash

# --- CONTROLLO 1: Verifica del numero di argomenti ---
# Lo script si aspetta esattamente 2 argomenti: il file e il numero della colonna
if [ "$#" -ne 2 ]; then
    echo "Errore: Numero di argomenti non corretto."
    echo "Uso: $0 <nome_file.csv> <numero_colonna>"
    exit 1
fi


file=$1
C=$2

# --- CONTROLLO 2: Verifica dell'esistenza del file ---
if [ ! -f "$file" ]; then
	echo "Errore: il file '$file' non esiste o non è un file regolare"
	exit 1
fi

# --- CONTROLLO 3: Verifica della leggibilità del file ---
if [ ! -r "$file" ]; then
	echo "Errore non si hanno i permessi di lettura per il file '$file'."
	exit 1
fi

# --- CONTROLLO 4: Verifica che C sia un intero positivo ---
if ! [[ "$C" =~ ^[0-9]+$ ]] || [ "$C" -le 0 ]; then
	echo "Errore: L'argomento C deve essere un numero intero positivo magiore di 0."
	exit 1
fi

# --- CONTROLLO 5: Verifica che la colonna esista nel file ---
MAX_COLS=$(head -n 1 "$file" | awk -F',' '{print NF}')
if [ "$C" -gt "$MAX_COLS" ]; then
	echo "Errore: La colonna $C non esiste. Il file ha al massimo $MAX_COLONNE colonne."
	exit 1
fi


# --- CALCOLO DELLA MEDIA ---
# -F',' imposta la virgola come separatore
# NR > 1 salta la riga dei titoli (header)
# sum += $col somma i valori della colonna desiderata
media=$(awk -F',' -v col="$C" 'NR>1 {sum+=$col; count++} END {if (count>0) printf "%.2f\n", sum/count; else print "0"}' "$file")

# --- SALVATAGGIO DEI DATI ---
# Salva il risultato nel file report.csv sovrascrivendo eventuali dati precedenti
echo "$media" > report.csv

echo "Operazione completata con successo!"
echo "La media della colonna $C è: $media"
echo "Il valore è stato salvato in 'report.csv'."
 


```

#### Osservazioni

Verificato eseguendo lo script su CSV di prova (con e senza intestazione, colonna fuori range, argomenti errati):

1. **Variabile sbagliata nel messaggio d'errore**: usa `$MAX_COLONNE` invece di `$MAX_COLS`. Con `t.csv 9` stampa "Il file ha al massimo  colonne." (numero vuoto).
2. **`NR>1` presuppone l'intestazione**, che la traccia non menziona. Con un CSV senza header (`10,20` / `20,30`, colonna 1) restituisce 20 invece di 15. Soluzione: dichiarare l'assunzione oppure saltare la prima riga solo se il campo non è numerico.
3. **Valori non numerici o vuoti** sono sommati come 0 e contati nel denominatore: sulla colonna testuale restituisce `0.00` senza errore; una cella vuota falsa la media (`1,` e `3,4` danno 2.00 invece di 4). Mancano un filtro `$col ~ /^-?[0-9]+(\.[0-9]+)?$/` o un errore esplicito.
4. **Campi tra virgolette** (`"2"`) non gestiti: la colonna vale 0 (provato, `0.00`).
5. **File con sole intestazioni** (nessun dato): stampa `0` e termina con successo; meglio un errore. Inoltre in quel ramo il formato è `0`, altrove `%.2f`.
6. **Nome del file di output**: scrive `report.csv`, il foglio stampato richiede `report.txt` (la trascrizione in testo dice `report.csv`: controllare quale fosse la richiesta). Il numero di colonne è controllato solo sulla prima riga.

Punti positivi: controllo del numero di argomenti, esistenza/leggibilità del file, intero positivo, colonna esistente, riga finale senza newline gestita correttamente (provato).

### Soluzione dello studente - Piscina.java (Quesito 1)

File: `Sistemi Operativi/Esercizi/Esami/Soluzioni/Piscina.java`

```java
import java.util.LinkedList;

public class Piscina {
    private LinkedList<Integer> codaOccasionaleStandard = new LinkedList<Integer>();
    private LinkedList<Integer> codaOccasionaleVeloci = new LinkedList<Integer>();
    private LinkedList<Integer> codaAbbonati = new LinkedList<Integer>();

    private int M; // numero corsie standard
    private int N; // numero corsie veloci

    private int C1; // capienza corsie standard
    private int C2; //capienza corsie veloci

    private int corsieStandard[];
    private int corsieVeloci[];

    private int abbonatiConsecutivi = 0;
    private final int MAX_ABBONATI_CONSECUTIVI = 3;

    public Piscina(int M, int N, int C1, int C2 ){
        this.M = M;
        this.N = N;
        this.C1 = C1;
        this.C2 = C2;
        this.corsieStandard = new int[M];
        this.corsieVeloci = new int[N];
    }

    private int trovaCorsiaStandardLibera(){
        for(int i = 0; i < M; i++){
            if(corsieStandard[i] < C1)return i;
        }
        return -1;
    }

    private int trovaCorsiaVeloceLibera(){
        for(int i = 0; i < N; i++){
            if(corsieVeloci[i] < C2)return i;
        }
        return -1;
    }

    public synchronized int entra(int clienteId, boolean abbonato, boolean preferisceVeloce){
        if(abbonato){
            int corsia;
            if(codaAbbonati.isEmpty()){
                if(preferisceVeloce){
                    corsia = trovaCorsiaVeloceLibera();
                    if(corsia != -1){
                        abbonatiConsecutivi++;
                        return occupaCorsiaVeloce(clienteId, corsia, "subito");
                    }
                    corsia = trovaCorsiaStandardLibera();
                    if(corsia != -1){
                        abbonatiConsecutivi++;
                        return occupaCorsiaStandard(clienteId, corsia, "di ripiego");
                    }
                }else{
                    corsia = trovaCorsiaStandardLibera();
                    if(corsia != -1){
                        abbonatiConsecutivi++;
                        return occupaCorsiaStandard(clienteId, corsia, "subito");
                    }
                    corsia = trovaCorsiaVeloceLibera();
                    if(corsia != -1){
                        abbonatiConsecutivi++;
                        return occupaCorsiaVeloce(clienteId, corsia, "di ripiego");
                    }
                }
            }

            codaAbbonati.addLast(clienteId);
            while(true){
                boolean possoPassare = (abbonatiConsecutivi < MAX_ABBONATI_CONSECUTIVI) || (codaOccasionaleVeloci.isEmpty() && codaOccasionaleStandard.isEmpty());
                if(codaAbbonati.peek() == clienteId){
                    if(preferisceVeloce){
                        corsia = trovaCorsiaVeloceLibera();
                        if(corsia != -1){
                            codaAbbonati.remove(0);
                            abbonatiConsecutivi++;
                            return occupaCorsiaVeloce(clienteId, corsia, "dalla coda"); 
                        }
                        corsia = trovaCorsiaStandardLibera();
                        if(corsia != -1){
                            codaAbbonati.remove(0);
                            abbonatiConsecutivi++;
                            return occupaCorsiaStandard(clienteId, corsia, "dalla coda (ripiego)");
                        }
                    }else{
                        corsia = trovaCorsiaStandardLibera();
                        if(corsia != -1){
                            codaAbbonati.remove(0);
                            abbonatiConsecutivi++;
                            return occupaCorsiaStandard(clienteId, corsia, "dalla coda");
                        }
                        corsia = trovaCorsiaVeloceLibera();
                        if(corsia != -1){
                            codaAbbonati.remove(0);
                            abbonatiConsecutivi++;
                            return occupaCorsiaVeloce(clienteId, corsia, "dalla coda (ripiego)"); 
                        }
                    }
                }
                try {
                    wait();
                } catch (InterruptedException e) {
                    e.printStackTrace();
                }
            }
        }else{
        //CLIENTE OCCASIONALE
            if(preferisceVeloce){
                codaOccasionaleVeloci.addLast(clienteId);
                System.out.println("[Occasionale " + clienteId + "] In coda FIFO Veloci.");

                while(codaOccasionaleVeloci.peek() != clienteId || (!codaAbbonati.isEmpty() && abbonatiConsecutivi < MAX_ABBONATI_CONSECUTIVI) || trovaCorsiaVeloceLibera() == -1){
                    try{
                        wait();
                    }catch(InterruptedException e){
                        e.printStackTrace();
                    }
                }
                codaOccasionaleVeloci.remove(0);
                abbonatiConsecutivi = 0;
                int corsia = trovaCorsiaVeloceLibera(); 
                return occupaCorsiaVeloce(clienteId, corsia, "dalla coda FIFO");
            }else{
                codaOccasionaleStandard.addLast(clienteId);
                System.out.println("[Occasionale " + clienteId + "] In coda FIFO Standard.");

                while(codaOccasionaleStandard.peek() != clienteId || (!codaAbbonati.isEmpty() && abbonatiConsecutivi < MAX_ABBONATI_CONSECUTIVI) || trovaCorsiaStandardLibera() == -1){
                    try{
                        wait();
                    }catch(InterruptedException e){
                        e.printStackTrace();
                    }
                }
                codaOccasionaleStandard.remove(0);
                abbonatiConsecutivi = 0;
                int corsia = trovaCorsiaStandardLibera();
                return occupaCorsiaStandard(clienteId, corsia,"dalla coda FIFO");
            }

        } 
    }

    public synchronized void esci(int clienteId, int corsiaCodificata){
        if(corsiaCodificata >= M){
            int corsia = corsiaCodificata - M;
            corsieVeloci[corsia]--;
            System.err.println("<- [Cliente " + clienteId + "] Uscito dalla corsia VELOCE " + corsia + " (Liberi: " + (C2 - corsieVeloci[corsia]) + ")");
        } else {
            corsieStandard[corsiaCodificata]--;
            System.err.println("<- [Cliente " + clienteId + "] Uscito dalla corsia STANDARD " + corsiaCodificata + " (Liberi: " + (C1 - corsieStandard[corsiaCodificata]) + ")");
        }
        notifyAll();
    }

    private int  occupaCorsiaVeloce(int clienteId, int corsia, String modo){
        corsieVeloci[corsia]++;
        System.out.println("-> [Cliente " + clienteId+ "] Entrato " + modo + " in corsia VELOCE " + corsia);
        notifyAll();
        return corsia + M;


    }

    private int occupaCorsiaStandard(int clienteId, int corsia, String modo){
        corsieStandard[corsia]++;
        System.out.println("-> [Cliente " + clienteId + "] Entrato " + modo + " in corsia STANDARD " + corsia);
        notifyAll();
        return corsia;
    }

    public static void main(String atgs[]){
        Piscina piscina = new Piscina(3,3,2,2);

        for(int i = 0; i <=15; i++){
            boolean abbonato = Math.random() > 0.4;
            boolean veloce = Math.random() > 0.5;
            new Nuotatore(i, piscina, abbonato, veloce).start();
        }
    }

}

class Nuotatore extends Thread{
    private int clienteId;
    private Piscina piscina;
    private boolean abbonato;
    private boolean preferisceVeloce;

    public Nuotatore (int clienteId, Piscina piscina, boolean abbonato, boolean preferisceVeloce ){
        this.clienteId = clienteId;
        this.piscina = piscina;
        this.abbonato = abbonato;
        this.preferisceVeloce = preferisceVeloce;
    }

    @Override
    public void run(){
        int corsiaAssegnata = piscina.entra(clienteId, abbonato, preferisceVeloce);

        try{
            Thread.sleep((int)(Math.random()*3001));
        }catch(InterruptedException e){
            e.printStackTrace();
        }

        piscina.esci(clienteId, corsiaAssegnata);
    }

}

```

#### Osservazioni

Compila con `javac` senza errori o warning. Eseguito 6 volte con il `main` originale (16 clienti, 3+3 corsie, capienza 2) e 3 volte con 40 clienti su 1+1 corsie con capienza 1: tutti i thread terminano ogni volta (nessun deadlock osservato) e ogni cliente entra ed esce.

1. **`possoPassare` è calcolata ma mai usata** (letto dal codice): nel ciclo degli abbonati in coda la variabile non entra in nessuna condizione. Quindi `MAX_ABBONATI_CONSECUTIVI` frena solo gli occasionali che *cedono* il passo (`abbonatiConsecutivi < 3`); un abbonato in testa che trova una corsia libera la prende comunque anche dopo 3 consecutivi. La garanzia anti-starvation per gli occasionali è quindi debole e dipende dall'ordine di risveglio. Inoltre il contatore si azzera solo quando entra un occasionale.
2. **Output su due stream**: `esci` scrive su `System.err`, gli ingressi su `System.out`; reindirizzando l'output (provato) le uscite spariscono dal file dell'altro stream e l'ordine dei messaggi non è leggibile. Solo estetico, ma in un'esposizione orale confonde.
3. **`InterruptedException` ignorata** con `printStackTrace()` dentro i `while`: dopo l'interruzione il thread riprende l'attesa. Accettabile in un compito, ma da dichiarare.
4. **Identificatori `clienteId` devono essere unici**: `peek() == clienteId` confronta per valore (unboxing, corretto), ma con ID duplicati la logica "sono in testa" fallisce. Nel `main` gli ID sono unici.
5. Piccolo: `main(String atgs[])` (refuso), codifica della corsia come intero (`corsia + M`) comoda ma poco leggibile.
6. Nel codice mancano la **definizione di deadlock e posticipazione indefinita** e la relativa discussione, richieste dal Quesito: vanno scritte a parte (vedi [[#Risposta modello fissa sui monitor]] e i punti specifici sotto).

Cosa funziona bene: `while` con `wait()` (non `if`), `notifyAll()` a ogni cambio di stato, code FIFO separate per gli occasionali (coerente con l'annotazione "le file sono separate"), abbonati serviti prima con ripiego sull'altro tipo di corsia.

**Punti specifici per la risposta sul deadlock/starvation (piscina).** Nessuna attesa circolare: il cliente occupa al più una corsia e la rilascia in `esci`; nessun cliente attende mentre ne tiene un'altra (niente hold-and-wait). Starvation: gli occasionali rischiano di essere scavalcati dagli abbonati, che hanno priorità e due possibili corsie; rimedio con la quota (dopo K abbonati consecutivi passa il primo occasionale in testa) **applicata anche agli abbonati in coda**, oppure aging. Dentro ciascuna coda l'ordine FIFO evita la starvation.

---

## Prova in itinere 29/04/2026

*Sistemi Operativi A.A. 2025/2026, **Compito B**, durata 1 ora e 20 minuti. La valutazione della prova in itinere pesa **1/3 del voto finale**. In ciascun foglio scrivere cognome, nome, lettera del compito. Foto parzialmente tagliata a sinistra.*

![[Sistemi Operativi/Esercizi/Esami/Prova in Itinere.jpeg]]

### Quesito 1 - C (processi P, F1, F2)

Si scriva un programma in linguaggio C per generare **soltanto** i processi schematizzati di seguito: P con due figli F1 e F2. Si implementi il seguente comportamento:

- il processo **F2** legge da tastiera il nome di un `file` immesso dall'utente e lo invia a **F1**;
- il processo **F1** esegue il comando di sistema necessario per eseguire il programma al `path` specificato;
- il processo **P** attende la terminazione del processo **F2** e stampa il PID di quest'ultimo.

**Impostazione (soluzione diretta).** Teoria: [[Sistemi Operativi/Teoria/03 - Processi|03 - Processi]].

- Una sola pipe `fd`, creata da P prima dei due `fork`; F2 scrive e F1 legge direttamente (il testo non prevede passaggi da P).
- Chiudere in ogni processo le estremità non usate: P chiude entrambe (`fd[0]`, `fd[1]`) subito dopo i `fork`, F2 chiude `fd[0]`, F1 chiude `fd[1]`.
- F2: `fgets`, `write`, `close`, `exit(0)`. F1: `read` (controllare `n > 0` e terminare con `'\0'`), togliere il `\n`, `execl(path, path, NULL)`; se `execl` ritorna, `perror` e `exit(1)`.
- P: `waitpid(pid_F2, &status, 0)` e `printf("%d\n", pid_F2)`; conviene attendere anche F1 per non lasciare zombie.

### Quesito 2 - C (thread function)

Si scriva una thread function in linguaggio C che, venendo invocata da due distinti thread concorrenti, **consenta di** (parola parzialmente tagliata nella foto, lettura probabile): impostare a **-1** e **1**, rispettivamente, i numeri divisibili per **15** e per **3** (che non siano anche multipli di 15) presenti in un array di interi. Ciascun thread deve occuparsi **esclusivamente** di una delle due categorie (multipli di 3 o di 15) e restituire come valore di ritorno il **numero di valori modificati**.

Scrivere soltanto il codice della thread function, badando alla corretta gestione dell'input e dell'output secondo il prototipo di funzione previsto dallo standard POSIX.

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/04 - Thread|04 - Thread]] (4.5).

- Prototipo `void *f(void *arg)`. L'input (array, lunghezza, categoria 15 o 3) viaggia in una `struct` il cui puntatore è passato come `arg` e viene riconvertito con un cast all'inizio.
- Categoria 15: `if (v[i] % 15 == 0) { v[i] = -1; n++; }`. Categoria 3: `if (v[i] % 3 == 0 && v[i] % 15 != 0) { v[i] = 1; n++; }`.
- Uscita: il valore di ritorno è un `void *`; restituire un `int *` allocato con `malloc` (non l'indirizzo di una variabile locale, che sparisce al ritorno) o `(void *)(intptr_t)n`; il main lo recupera con `pthread_join` e libera la memoria.
- I due thread scrivono elementi di categorie disgiunte e i valori scritti (-1 e 1) non sono multipli di 3: non serve una mutex. Formalmente la lettura di un elemento che l'altro thread sta scrivendo è una data race; per rigore si può precalcolare la categoria o proteggere con una mutex.

### Quesito 3 - Teoria (frammentazione esterna)

Si discuta il problema della **frammentazione esterna** e le sue cause. Si discuta successivamente di come affrontare il problema **senza ricorrere ad allocazione non contigua**. (Inizio e fine della frase tagliati nella foto.)

**Risposta modello.** Teoria: [[Sistemi Operativi/Teoria/05 - Gestione e Organizzazione della Memoria|05 - Gestione e Organizzazione della Memoria]] (5.5).

- Con **partizioni variabili** ogni processo riceve esattamente la memoria che gli serve (nessuna frammentazione interna). Quando i processi terminano lasciano **buchi** (holes); creazione e terminazione continue rendono i buchi sempre più piccoli e sparsi.
- La **frammentazione esterna** è la situazione in cui la somma dello spazio libero basterebbe per un nuovo processo, ma nessun buco singolo è abbastanza grande. Cause: allocazione **contigua** di dimensione variabile, cicli di creazione/terminazione, strategie di posizionamento che lasciano residui minuscoli (es. best-fit).
- Contromisure *senza* allocazione non contigua (senza paginazione/segmentazione):
  - **Coalescing**: alla liberazione di una regione la si fonde con i buchi adiacenti nella lista della memoria libera.
  - **Compattazione**: si rilocano tutte le aree occupate in modo da ottenere un unico grande buco; costosa (copia della memoria, rilocazione degli indirizzi, sistema fermo).
  - **Strategie di posizionamento** (first-fit, best-fit, next-fit; worst-fit tende a lasciare buchi utili ma in genere peggiora) che riducono la creazione di buchi inutilizzabili.
  - **Swapping** per liberare memoria spostando processi su disco e poi ricaricandoli in posizioni diverse.

### Soluzione dello studente - processo.c

File: `Sistemi Operativi/Esercizi/Esami/Soluzioni/processo.c`. Implementa un P con due figli (come l'itinere) ma instrada il nome **F2 -> P -> F1**, cioè con P come intermediario (come nel [[#Terzo appello 2026|Terzo appello]], Q4, ma con F2 che legge dalla tastiera).

```c
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <string.h>
#include <wait.h>
#include <string.h>

int main(){
    int fd[2];
    pipe(fd);

    pid_t pid = fork();

    if(pid == 0){

        close(fd[1]);
        char filepath[256];

        int n = read(fd[0], filepath, sizeof(filepath) - 1);
        filepath[n] = '\0';
        close(fd[0]);

        filepath[strcspn(filepath, "\n")] = '\0';

        printf("[F1] Eseguo il programma al path: %s\n", filepath);

        execl(filepath, filepath, NULL);
        perror("Errore execl");

    }else{
        int fd2[2];

        pipe(fd2);
        pid_t pid2 = fork();

        if(pid2 == 0){

            close(fd[0]);
            close(fd[1]);
            close(fd2[0]);

            char filepath[256];
            printf("Inserisci il path del file da eseguire: ");

            fgets(filepath,sizeof(filepath),stdin);

            write(fd2[1],filepath, strlen(filepath));
            close(fd2[1]);

        
        }else{

            close(fd[0]);
            close(fd2[1]);
            char buffer[256];

            int n = read(fd2[0], buffer, sizeof(buffer) - 1);
            buffer[n] = '\0';
            close(fd2[0]);

            write(fd[1], buffer, strlen(buffer));
            close(fd[1]);

            int status;
            waitpid(pid2, &status, 0);
            printf("[P] Il processo F2 con PID %d è terminato!\n", pid2);
            waitpid(pid, &status, 0);
        }
    }
    return 0;

}
```

#### Osservazioni

Compila senza warning con `gcc -Wall -Wextra`. Provato con `echo /bin/echo | ./p`, un percorso inesistente e stdin vuoto.

1. **Il flusso non è quello richiesto**: l'itinere chiede F2 -> F1 diretto; qui il nome passa per P con due pipe (`fd`, `fd2`). Funziona, ma è più complesso del necessario (basta una pipe creata prima dei due `fork`) e P non dovrebbe leggere nulla. Il Terzo appello Q4 invece prevede davvero P intermediario, con input letto da P.
2. **`printf` di F1 perso quando stdout non è un terminale**: con `echo /bin/echo | ./p` la riga `[F1] Eseguo il programma al path ...` non compare perché `printf` è bufferizzato e `execl` sostituisce il processo senza `fflush`. Su terminale (line buffering) funziona. Rimedio: `fflush(stdout)` prima di `execl`.
3. **F1 con `execl` fallita**: stampa l'errore ma non fa `exit(1)`; cade fuori dal ramo e termina con status 0, quindi P (che non legge lo status di F1) non sa che l'esecuzione è fallita. Aggiungere `exit(EXIT_FAILURE)`.
4. **Input non controllati**: `n = read(...)` non è verificato (`n < 0` farebbe scrivere `filepath[-1]`), `fgets` può restituire `NULL` (EOF su stdin): in F2 `filepath` non è inizializzato e viene inviata spazzatura (con stdin vuoto F1 ha provato a eseguire un path vuoto). Nessun controllo di `pipe` e `fork`.
5. **Include**: `<wait.h>` non è lo header POSIX (si usa `<sys/wait.h>`; compila su glibc), `<string.h>` è incluso due volte.
6. F2 non chiude `fd2[0]` (innocuo); P attende anche F1 (corretto per evitare zombie, anche se la traccia dell'itinere chiede solo F2).

Punti positivi: chiusura delle estremità inutilizzate in quasi tutti i processi, rimozione del `\n` con `strcspn`, stampa del PID di F2 dopo `waitpid`.

---

## Compito completo - 26/06/2025

*Sistemi Operativi A.A. 2024/2025, durata 2 ore e 30 minuti.*

![[Sistemi Operativi/Esercizi/Esami/Tracce passate/Esame Completo(Passato).jpeg]]

### Quesito 1 - Monitor (autonoleggio)

Un ufficio di autonoleggio dispone di **N sportelli** per la gestione dei propri clienti e di una flotta composta da **M_A** veicoli della categoria A ed **M_B** veicoli della categoria B. I veicoli della categoria A possono ospitare fino a **6 passeggeri**, quelli della categoria B fino a **4**.

I clienti (*standard* o *premium*) si recano presso uno degli sportelli in gruppi di numerosità **1 ≤ P ≤ 6** e, quando arriva il loro turno, richiedono il veicolo più adatto in base alla loro numerosità. In caso di non disponibilità del veicolo della categoria richiesta:

- i clienti *standard* vengono inseriti in una specifica lista di attesa (A o B) per essere successivamente serviti secondo un criterio **FIFO**;
- ai clienti *premium* viene offerto, se disponibile, un veicolo della **classe superiore**. Se non vi è disponibilità, i clienti *premium* vengono inseriti in una **speciale lista di attesa** finché non sarà nuovamente disponibile un qualsiasi veicolo che soddisfi la loro richiesta.

Si supponga (scrivere una apposita funzione) che periodicamente i veicoli vengano **riconsegnati** così che sia possibile effettuare nuovi noleggi. Si modelli lo scenario descritto mediante thread in linguaggio Java usando il costrutto monitor. Si fornisca la definizione di **deadlock** e **posticipazione indefinita** e si fornisca una soluzione che eviti entrambi i fenomeni.

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/11 - Programmazione Concorrente|11 - Programmazione Concorrente]].

- Stato: `disponibiliA`, `disponibiliB`, `sportelliLiberi`; code FIFO `codaA`, `codaB` per gli standard, lista speciale `codaPremium`. La categoria "adatta" è `B` se `P <= 4`, altrimenti `A`. Un gruppo di 5-6 persone richiede sempre A (non esiste classe superiore: il premium attende in lista speciale).
- Premium: se la categoria adatta (B) è esaurita, offre A (classe superiore); se anche A è esaurita attende nella lista speciale, e viene risvegliato quando si libera **qualunque** veicolo che soddisfi la richiesta (A per P 5-6; A o B per P <= 4).
- `riconsegna(categoria)` (funzione periodica): `disponibili++` e `notifyAll()`. Dichiarare la politica tra premium in lista speciale e standard in lista A/B (assunzione: i premium sono serviti per primi, a meno di quota).
- Sportelli: tenere lo sportello solo per l'operazione di noleggio, **non** durante l'attesa in lista (vedi sotto).

**Deadlock e posticipazione (punti specifici).** Un cliente che occupa uno sportello mentre attende il veicolo mantiene una risorsa (hold-and-wait): se tutti gli sportelli sono occupati da clienti in attesa, nessuno può più operare. Si evita rilasciando lo sportello prima di entrare in lista. Starvation: i premium possono prevalere sugli standard e viceversa un gruppo di 5-6 persone dipende da un solo tipo di veicolo; FIFO per lista più quota o aging tra premium e standard. Risposta generale: [[#Risposta modello fissa sui monitor]].

### Quesito 2 - C (F1 invia una stringa a P)

Si scriva un programma in linguaggio C per generare un processo **F1** a partire da un processo **P**. Si implementi il seguente comportamento:

- il processo F1 invia la stringa "mydirectory" al processo P;
- il processo P esegue il comando di sistema necessario per cancellare la directory "mydirectory" e tutto il suo contenuto (si supponga che mydirectory sia presente nella directory corrente).

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/03 - Processi|03 - Processi]].

- Una pipe creata prima del `fork`: F1 chiude `fd[0]`, scrive `"mydirectory"` (con `\0` o con la lunghezza) e chiude `fd[1]`; P chiude `fd[1]`, legge in un buffer, termina la stringa e attende F1.
- Il comando è `rm -r mydirectory` (`-f` per non chiedere conferma): `execlp("rm", "rm", "-r", nome, NULL)` oppure `system()` con una stringa costruita con `snprintf`. Con `execlp` P viene sostituito: se serve proseguire, eseguire `rm` in un ulteriore figlio. Citare il rischio di comporre comandi con input non fidato.
- Controllare `pipe`, `fork`, `read`.

### Quesito 3 - Script bash (PID dei processi per nome)

Si scriva uno script bash che stampi il **PID di tutti i processi** il cui nome **inizi con la lettera specificata in input** e **termini con un numero**. N.B. Si implementino i controlli appropriati per la verifica dell'input.

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/12 - Linux Scripting|12 - Linux Scripting]], [[Sistemi Operativi/Teoria/08 - Linux|08 - Linux]].

- Controlli: esattamente 1 argomento e che sia **una sola lettera** (`[[ "$1" =~ ^[A-Za-z]$ ]]`); decidere se case sensitive.
- Elenco: `ps -eo pid,comm` (o `ps -e -o pid=,comm=`), poi `awk -v l="$1" '$2 ~ "^" l ".*[0-9]$" { print $1 }'` (escludere l'intestazione se non si usa `=`).
- Se nessun processo corrisponde, stampare un messaggio e uscire con codice diverso da zero.

### Quesito 4 - Teoria (Lamport)

Si illustrino gli **obiettivi dell'algoritmo di Lamport**, dettagliando il funzionamento tramite **pseudocodice**.

**Risposta modello.** Teoria: [[Sistemi Operativi/Teoria/09 - Esecuzione Concorrente Asincrona|09 - Esecuzione Concorrente Asincrona]] (9.2.3). Per la discussione a parole vedi la risposta al Quesito 3 della [[#Prova finale A - 11/06/2026]].

- *Obiettivi*: garantire la **mutua esclusione tra n thread** in software (senza istruzioni atomiche), con **progresso** e **attesa limitata**, servendo i thread in ordine di arrivo (**fairness**). Peterson è limitato a due thread e non permette di imporre un criterio di equità, ma non soffre di posticipazione indefinita.
- *Pseudocodice* (thread `x`, `n` thread):

```c
boolean choosing[n];   // true se il thread sta scegliendo il biglietto
int ticket[n];         // 0 = non interessato

// thread x
choosing[x] = true;
ticket[x] = max(ticket[0..n-1]) + 1;
choosing[x] = false;
for (int i = 0; i < n; i++) {
    if (i == x) continue;
    while (choosing[i]) ;                         // i sta ancora scegliendo
    while (ticket[i] != 0 &&
           (ticket[i] < ticket[x] ||
            (ticket[i] == ticket[x] && i < x))) ; // i ha la precedenza
}
// ---- sezione critica ----
ticket[x] = 0;                                     // uscita
```

- Si entra quando il proprio biglietto è il minimo (a pari biglietto vince l'indice minore). Il flag `choosing` evita che si confronti con un biglietto non ancora assegnato.

### Quesito 5 - Teoria (scheduler)

Si illustrino gli **obiettivi generali dello scheduler** e si discutano caratteristiche operative, **vantaggi e svantaggi di almeno 2 algoritmi di scheduling di tipo preemptive**.

**Risposta modello.** Teoria: [[Sistemi Operativi/Teoria/13 - Scheduling del Processo|13 - Scheduling del Processo]].

- *Obiettivi*: massimizzare **throughput**, uso delle risorse (CPU), numero di processi interattivi con tempi di risposta accettabili; evitare la **posticipazione indefinita**; rispettare le priorità; minimizzare l'**overhead**; garantire **predicibilità**, **equità** e **scalabilità**. Gli obiettivi sono spesso in conflitto. Metriche: throughput, turnaround, attesa, risposta, utilizzo CPU.
- Politica **preemptive**: il SO può togliere la CPU a un processo (quanto scaduto, arrivo di un processo più prioritario); più reattività, ma overhead di context switch e problemi di consistenza sui dati condivisi.
- **Round-Robin**: FIFO con **quanto** (10-200 ms tipicamente); allo scadere il processo va in fondo alla coda. Vantaggi: equità, buoni tempi di risposta per l'interattività, nessuna starvation. Svantaggi: quanto grande lo riduce a FIFO, quanto piccolo fa dominare il context switch; tempo di turnaround medio peggiore.
- **Shortest-Remaining-Time (SRT)**: versione preemptive di SPF, un nuovo processo con tempo residuo minore preleva la CPU. Vantaggi: ottimo tempo di attesa medio, alto throughput. Svantaggi: richiede la stima del tempo, alta varianza e starvation dei processi lunghi, molti context switch.
- **Code multilivello a retroazione**: nuovo processo nella coda più alta; se esaurisce il quanto scende di livello, se si blocca resta in alto. Vantaggio: si adatta a processi I/O-bound e CPU-bound senza conoscerli in anticipo. Svantaggio: molti parametri da tarare, i CPU-bound possono soffrire di starvation senza aging.

---

## Compito completo - 10/07/2023

*Sistemi Operativi A.A. 2022/2023, durata 2 ore e 30 minuti. Foto con il bordo destro leggermente tagliato (Quesito 5).*

![[Sistemi Operativi/Esercizi/Esami/Tracce passate/Esame Completo2(Passato).jpeg]]

### Quesito 1 - Monitor (autonoleggio con riconsegne)

Un ufficio di autonoleggio dispone di N sportelli per la gestione dei propri clienti e di una flotta composta da M_A veicoli della categoria A ed M_B veicoli della categoria B. I veicoli della categoria A possono ospitare fino a 6 passeggeri, quelli della categoria B fino a 4. I clienti (*standard* o *premium*) si recano presso uno degli sportelli in gruppi di numerosità 1 ≤ P ≤ 6 e, quando arriva il loro turno, richiedono il veicolo più adatto in base alla loro numerosità. In caso di non disponibilità del veicolo della categoria richiesta:

- i clienti *standard* vengono inseriti in una specifica lista di attesa (A o B) per essere successivamente serviti secondo un criterio FIFO;
- ai clienti *premium* viene offerto, se disponibile, un veicolo della classe superiore. Se non vi è disponibilità, i clienti *premium* vengono inseriti in una speciale lista di attesa finché non sarà nuovamente disponibile un qualsiasi veicolo che soddisfi la loro richiesta.

Presso gli stessi N sportelli si recano anche i clienti che hanno concluso un noleggio e devono **riconsegnare il veicolo**. Per ragioni di convenienza commerciale, questa tipologia di clienti avrà **precedenza** rispetto ai clienti che devono ancora iniziare il noleggio.

Si modelli lo scenario descritto mediante thread in linguaggio Java usando il costrutto monitor. Si fornisca la definizione di deadlock e posticipazione indefinita e si fornisca una soluzione che eviti entrambi i fenomeni.

**Impostazione.** Come in [[#Compito completo - 26/06/2025|26/06/2025]] (stato, code A/B/premium, categoria adatta in base a P), con una differenza: la riconsegna non è più una funzione "periodica", ma un cliente che chiede uno sportello.

- Gli sportelli sono la risorsa contesa: contatore `sportelliLiberi` e contatore `riconsegneInAttesa`. Chi inizia un noleggio attende finché `sportelliLiberi == 0 || riconsegneInAttesa > 0`; chi riconsegna attende solo `sportelliLiberi == 0` (precedenza).
- La riconsegna rilascia lo sportello, incrementa `disponibili[cat]` e fa `notifyAll()`.
- **Punto critico**: se i noleggianti tengono lo sportello mentre attendono un veicolo, gli sportelli si riempiono di clienti in attesa e nessuno può riconsegnare, quindi nessun veicolo si libera mai: **deadlock** (hold-and-wait). Il cliente deve rilasciare lo sportello prima di attendere in lista, oppure la prenotazione e l'attesa del veicolo non devono occupare lo sportello.

**Deadlock e posticipazione (punti specifici).** Oltre al punto critico sopra: la precedenza alle riconsegne può far morire di fame i noleggi (flusso continuo di riconsegne): quota (dopo K riconsegne consecutive passa un noleggio) o aging. Risposta generale: [[#Risposta modello fissa sui monitor]].

### Quesito 2 - Script (termina un programma)

Realizzare uno script che dato in ingresso il **nome di un programma**, verifichi che questo sia attualmente in esecuzione ed eventualmente ne provochi la **terminazione**. Esempio: `./termina Firefox`.

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/12 - Linux Scripting|12 - Linux Scripting]], [[Sistemi Operativi/Teoria/08 - Linux|08 - Linux]].

- Controlli: esattamente 1 argomento non vuoto. Attenzione al nome: i processi hanno di solito il nome in minuscolo (`firefox`), quindi usare un confronto non sensibile alle maiuscole (`pgrep -xi "$1"`).
- Verifica: `pids=$(pgrep -xi "$1")`; se vuota, "il programma non è in esecuzione" e uscita con codice 1. Evitare `pgrep -f`/`ps | grep` che trovano anche lo script stesso o il `grep`.
- Terminazione: `kill $pids` (SIGTERM, terminazione gentile), eventualmente dopo conferma dell'utente e con `kill -9` come ultima risorsa dopo un'attesa; verificare l'esito con un secondo `pgrep` e stampare il risultato.

### Quesito 3 - C con pthread (lettere e numeri)

Data una **stringa alfanumerica** (senza spazi), si realizzi un programma C che istanzi **due thread** per contare rispettivamente le **lettere** ed i **numeri** presenti in essa.

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/04 - Thread|04 - Thread]] (4.5).

- La stringa arriva come `argv[1]` (controllare `argc == 2`) e viene passata ai thread tramite puntatore. Due thread function (o una sola con un parametro "modo").
- Conteggio: `isalpha((unsigned char)c)` e `isdigit((unsigned char)c)` da `<ctype.h>`. Per "numeri" chiarire se si contano le cifre (il caso più semplice) o i numeri interi formati da cifre consecutive.
- Restituzione: ogni thread scrive in una variabile separata (campo di una struct dedicata) oppure restituisce un `int *` allocato; il main fa `pthread_join` e stampa i due totali. Nessuna mutex: le variabili risultato sono distinte e la stringa è solo letta.
- Compilare con `-pthread`; controllare il valore di ritorno di `pthread_create`.

### Quesito 4 - Teoria (stati dei thread)

Si raffiguri il **diagramma degli stati dei thread** commentando quali eventi consentono la transizione tra stati.

**Risposta modello.** Teoria: [[Sistemi Operativi/Teoria/04 - Thread|04 - Thread]] (4.1).

```mermaid
stateDiagram-v2
    [*] --> Born
    Born --> Ready: start
    Ready --> Running: dispatch
    Running --> Ready: preemption (quanto scaduto)
    Running --> Blocked: richiesta di I/O
    Blocked --> Ready: completamento I/O
    Running --> Waiting: wait for event
    Waiting --> Ready: notify
    Running --> Sleeping: sleep
    Sleeping --> Ready: scadenza dell'intervallo
    Running --> Dead: completamento
    Dead --> [*]
```

- **Born**: thread creato ma non avviato; con **start** passa a **Ready**.
- **Ready**: pronto, in coda in attesa di un processore. Il ready a priorità maggiore passa a **Running** con il **dispatch**.
- **Running**: esegue. Torna in Ready per **preemption** (scade il quanto o arriva un thread più prioritario); termina in **Dead** al completamento; passa a **Blocked** se emette una richiesta di I/O, a **Waiting** se attende un evento/condizione (`wait`), a **Sleeping** se chiama `sleep`.
- **Blocked**: attende il completamento di un I/O (torna in Ready con l'**I/O completion**). **Waiting**: attende una **notify** (`notify`/`notifyAll`). **Sleeping**: torna in Ready alla **scadenza dell'intervallo**.
- **Dead**: terminato, le sue risorse possono essere rimosse.

### Quesito 5 - Teoria (hard link e soft link)

Si illustrino le **motivazioni alla base dell'utilizzo dei link**, evidenziando le differenze tra link di tipo "hard" e "soft" (parola finale tagliata nella foto, lettura probabile). Si discutano quindi **vantaggi e problematiche** derivanti dall'uso delle due tipologie.

**Risposta modello - non nel PDF, né nelle note del vault** (scritta dalle mie conoscenze su Unix/Linux).

- *Motivazioni*: dare a un file **più nomi o percorsi** senza duplicarne il contenuto: scorciatoie, condivisione di un file tra directory o utenti, versioni di librerie e programmi (`libfoo.so -> libfoo.so.1.2`), compatibilità con vecchi percorsi, risparmio di spazio.
- **Hard link** (`ln file nome2`): una voce di directory in più che punta allo **stesso i-node**. Tutti i nomi sono equivalenti (non esiste un "originale"); l'i-node mantiene un **contatore di link** e il file è cancellato (blocchi liberati) solo quando il contatore arriva a zero e nessun processo lo tiene aperto.
- **Soft link** o link simbolico (`ln -s destinazione nome`): un **file speciale con un proprio i-node** il cui contenuto è il **percorso** del target, risolto a ogni accesso.
- *Hard link, vantaggi*: l'accesso è diretto (nessuna risoluzione aggiuntiva), il file sopravvive finché esiste un nome. *Problemi*: non può attraversare **file system diversi** (l'i-node è locale al file system), di norma non è consentito su directory (per evitare cicli), non si distingue chi è l'originale, modificare il file da un nome lo cambia per tutti.
- *Soft link, vantaggi*: può puntare a **directory** e a file di altri file system, anche a percorsi non esistenti; è ben visibile (`ls -l` mostra `->`). *Problemi*: se il target viene spostato o cancellato il link resta **pendente (dangling)**; costo di una lettura in più per la risoluzione; occupa un i-node proprio; possibili cicli di link.

---

## Compito completo - 26/06/2023

*Sistemi Operativi A.A. 2022/2023, durata 2 ore e 30 minuti. Foto con il bordo destro leggermente tagliato.*

![[Sistemi Operativi/Esercizi/Esami/Tracce passate/Esame Completo3(Passato).jpeg]]

### Quesito 1 - Monitor (scambio ferroviario)

*Nella foto c'è uno schema: due binari (1 e 2) a SUD e due a NORD collegati da un tratto centrale "SENSO UNICO".*

Un tratto ferroviario attraversato da due binari è interrotto a causa di alcuni lavori. Per questo motivo è stato realizzato uno **scambio automatizzato** che regola il transito dei treni in entrambe le direzioni. Ciascun treno può attraversare lo scambio e restare sullo stesso binario (es. proviene da binario 1 e continua su binario 1) - ci riferiamo a questo tipo di treno come **categoria A** - oppure spostarsi sull'altro binario (es. proviene da binario 1, attraversa lo scambio e continua su binario 2) - **categoria B**.

Lo scambio ferroviario implementa tre regole, che vengono attuate nell'ordine di seguito indicato:

1. I treni provenienti da **SUD** hanno precedenza su quelli provenienti da **NORD**;
2. I treni provenienti dal **binario 1** hanno precedenza su quelli provenienti dal **binario 2**;
3. I treni di **categoria A** hanno precedenza su quelli di **categoria B**.

Si modelli lo scenario descritto mediante thread in linguaggio Java usando il costrutto monitor. Si fornisca la definizione di deadlock e posticipazione indefinita e si fornisca una soluzione che eviti entrambi i fenomeni.

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/11 - Programmazione Concorrente|11 - Programmazione Concorrente]].

- Il tratto centrale è a **senso unico**: assumere (e dichiarare) che vi transiti un treno alla volta, `boolean occupato`.
- Ogni treno ha tre attributi: direzione (SUD/NORD), binario (1/2) e categoria (A/B). Le regole in ordine danno una **priorità lessicografica** `(direzione, binario, categoria)`, cioè 8 classi con valore 0..7 (SUD-1-A = 0 ... NORD-2-B = 7). Si tengono contatori o code per classe, oppure un'unica `PriorityQueue` ordinata per (classe, ticket di arrivo).
- Un treno entra quando `!occupato` e **nessun treno di classe più prioritaria è in attesa**; a parità di classe FIFO (ticket). All'uscita `occupato = false` e `notifyAll()`.

**Deadlock e posticipazione (punti specifici).** Il treno prende una sola risorsa (lo scambio): niente attesa circolare. La posticipazione è invece concreta: la classe NORD-2-B può non passare mai se arrivano continuamente treni più prioritari. Rimedio: **aging** (ogni attesa incrementa la priorità) oppure quota (dopo K treni prioritari passa il più vecchio in attesa). Risposta generale: [[#Risposta modello fissa sui monitor]].

### Quesito 2 - Script (permessi dei file)

Si scriva uno script che dato in ingresso il percorso della directory `folder`, mostri l'elenco di tutti i file in `folder` **leggibili e scrivibili da owner, eseguibili da group e leggibili da others**.

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/12 - Linux Scripting|12 - Linux Scripting]].

- Controlli: 1 argomento, `-d` e `-r`/`-x` sulla directory.
- Interpretazione "almeno questi permessi": `find "$1" -maxdepth 1 -type f -perm -u=rw -perm -g=x -perm -o=r`. Interpretazione "esattamente": owner `rw-` (6), group `--x` (1), others `r--` (4), cioè `-perm 614`. Dichiarare quale si sceglie.
- `[ -r ]`/`[ -w ]` non vanno bene: testano i permessi per l'utente che esegue lo script, non per l'owner. Alternativa: `stat -c '%a %n'` e confronto della stringa dei permessi.
- Decidere se includere solo i file regolari e se ricorsivo.

### Quesito 3 - C (scambio di PID padre-figlio)

Si realizzi un programma C che generi **due processi** con il seguente comportamento:

- il processo **padre** invia al processo **figlio** il proprio PID;
- il processo **figlio** riceve il PID del padre e risponde inviando il proprio PID.

**Impostazione.** Teoria: [[Sistemi Operativi/Teoria/03 - Processi|03 - Processi]].

- Servono **due pipe** (le pipe sono unidirezionali): `pf` (padre -> figlio) e `fp` (figlio -> padre), create **prima** del `fork`.
- Padre: chiude `pf[0]` e `fp[1]`, scrive `getpid()` (come `pid_t`/`int` binario, con `sizeof`), legge il PID del figlio, stampa entrambi, `wait`. Figlio: chiude `pf[1]` e `fp[0]`, legge il PID del padre, scrive `getpid()`.
- Controllare i valori di ritorno di `fork`, `read`, `write`. Il PID del padre si potrebbe ottenere anche con `getppid()`: la traccia richiede però lo scambio esplicito via pipe.

### Quesito 4 - Teoria (linking)

Si descriva il **procedimento di linking a valle del processo di compilazione**.

**Risposta modello.** Teoria: [[Sistemi Operativi/Teoria/02 - Fondamenti di Hardware e Software|02 - Fondamenti di Hardware e Software]] (2.11-2.13).

- Il **compilatore** (lexer, parser, generatore di codice intermedio, ottimizzatore, generatore di codice) produce da ciascun sorgente un **modulo oggetto** con istruzioni macchina; i moduli sono sviluppati indipendentemente.
- Un modulo usa funzioni o dati di altri moduli tramite **riferimenti esterni** e rende disponibili le proprie con **nomi esterni**; entrambi sono registrati nella **tabella dei simboli** del file oggetto. Gli indirizzi nei file oggetto sono **relativi** all'inizio del modulo.
- Il **linker** integra i moduli oggetto e i moduli di libreria (precompilati: I/O, numeri casuali) in un'unica unità eseguibile, il **modulo caricabile** (load module): risolve i riferimenti esterni con i nomi esterni corrispondenti e **rilocata gli indirizzi** in modo che ogni istruzione abbia un indirizzo univoco.
- **Static linking**: le librerie sono copiate nell'eseguibile. **Dynamic linking**: le librerie condivise (`.so`, `.dll`) sono caricate e collegate a tempo di esecuzione (eseguibile più piccolo, librerie condivise, aggiornamenti senza ricompilare).
- Successivamente il **loader** carica il modulo in memoria e fa il binding degli indirizzi (caricamento assoluto o rilocabile). Catena completa: compilazione -> linking -> loading.

### Quesito 5 - Teoria (i-node)

Si descriva la **struttura ed il ruolo degli i-node** nei sistemi Unix.

**Risposta modello - non nel PDF, né nelle note del vault** (scritta dalle mie conoscenze su Unix/Linux).

- L'**i-node** (index node) è la struttura dati su disco che descrive un file: ogni file ha un i-node identificato da un numero univoco **all'interno del file system**. Gli i-node sono in una tabella a dimensione fissa decisa alla creazione del file system (si può esaurire pur con spazio libero).
- *Contenuto*: tipo di file (regolare, directory, link simbolico, dispositivo...), **permessi**, **proprietario** (UID) e **gruppo** (GID), **dimensione**, i **timestamp** (accesso, modifica, cambio dell'i-node), il **contatore dei hard link** e i **puntatori ai blocchi dati**. Il **nome del file non è nell'i-node**.
- *Puntatori ai blocchi* (schema classico ext2/UFS): 12 puntatori **diretti**, uno **indiretto singolo** (blocco di puntatori), uno **doppio** e uno **triplo**: file piccoli con accesso rapido, file grandi raggiunti con più livelli. ext4 usa gli *extents*.
- *Ruolo*: una **directory** è un file che contiene coppie *(nome, numero di i-node)*; la risoluzione di un percorso (`/a/b/c`) legge le directory e i loro i-node una dopo l'altra fino al file. Per questo gli **hard link** sono più nomi con lo stesso i-node, e `rename`/`mv` nello stesso file system non copia i dati. Il file è eliminato quando il contatore di link è 0 e nessun processo lo tiene aperto.
- Comandi utili: `ls -i`, `stat`, `df -i`.
