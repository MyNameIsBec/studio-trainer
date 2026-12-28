# Sistemi Operativi — Indice

[[Home]]

**Materia:** Sistemi Operativi (CdL Ingegneria Informatica)
**Docente:** Prof. Andrea Augello
**Anno accademico:** 2025/2026
**Materiale:** slide del corso, esercitazioni, simulazione della prova finale, dispensa "Teoria Sistemi Operativi" (A. Girgenti, 2026)

La parte di teoria segue capitolo per capitolo la struttura della dispensa (stessa numerazione delle sezioni).

---

## Teoria

| Cap. | Nota | Argomenti |
|---|---|---|
| 1 | [[Sistemi Operativi/Teoria/01 - Introduzione ai Sistemi Operativi\|01 - Introduzione ai Sistemi Operativi]] | Piattaforme, componenti del SO, architetture (monolitica, a strati, microkernel) |
| 2 | [[Sistemi Operativi/Teoria/02 - Fondamenti di Hardware e Software\|02 - Fondamenti di Hardware e Software]] | Processori, clock, gerarchia di memoria, bus, DMA, modalità kernel, interrupt, bootstrap, caching, compilazione, linking, loading |
| 3 | [[Sistemi Operativi/Teoria/03 - Processi\|03 - Processi]] | Ciclo di vita, stati, PCB, sospensione, context switch, interrupt, segnali, message passing, system call |
| 4 | [[Sistemi Operativi/Teoria/04 - Thread\|04 - Thread]] | Stati dei thread, user/kernel/ibridi, thread e segnali, terminazione, Pthreads |
| 5 | [[Sistemi Operativi/Teoria/05 - Gestione e Organizzazione della Memoria\|05 - Gestione e Organizzazione della Memoria]] | Allocazione contigua/non contigua, partizioni fisse e variabili, first/best/worst-fit, swapping |
| 6 | [[Sistemi Operativi/Teoria/06 - Organizzazione della Memoria Virtuale\|06 - Organizzazione della Memoria Virtuale]] | Mapping dei blocchi, paginazione (diretta, associativa, combinata), segmentazione, segmentazione/paginazione |
| 7 | [[Sistemi Operativi/Teoria/07 - Gestione della Memoria Virtuale\|07 - Gestione della Memoria Virtuale]] | Località, paginazione a richiesta, sostituzione (FIFO, Belady, LRU, LFU, NUR, clock, far), working set |
| 8 | [[Sistemi Operativi/Teoria/08 - Linux\|08 - Linux]] | Storia, kernel e software libero, comandi di base, permessi, `chmod`, `chown`, wildcard |
| 9 | [[Sistemi Operativi/Teoria/09 - Esecuzione Concorrente Asincrona\|09 - Esecuzione Concorrente Asincrona]] | Produttore/consumatore, sezioni critiche, Dekker, Peterson, n-thread, test-and-set, swap, semafori |
| 10 | [[Sistemi Operativi/Teoria/10 - Deadlock e Posticipazione Indefinita\|10 - Deadlock e Posticipazione Indefinita]] | Quattro condizioni, prevenzione, algoritmo del banchiere, detection, recovery |
| 11 | [[Sistemi Operativi/Teoria/11 - Programmazione Concorrente\|11 - Programmazione Concorrente]] | Monitor, variabili `condition`, buffer circolare, lettori/scrittori, monitor Java |
| 12 | [[Sistemi Operativi/Teoria/12 - Linux Scripting\|12 - Linux Scripting]] | Metacaratteri, operatori, redirect, pipe, `grep`, `awk`, script bash |
| 13 | [[Sistemi Operativi/Teoria/13 - Scheduling del Processo\|13 - Scheduling del Processo]] | Preemption, priorità, criteri, FIFO, RR, SPF, HRRN, SRT, code multilivello, fair share, deadline, real-time, Java |

---

## Laboratorio

| Nota | Argomenti |
|---|---|
| [[Sistemi Operativi/Laboratorio/Programmazione dei Processi in C\|Programmazione dei Processi in C]] | `fork`, `exec`, `wait`, zombie e orfani, file descriptor, pipe, segnali in C |

---

## Esercizi

| Nota | Argomento | Teoria collegata |
|---|---|---|
| [[Sistemi Operativi/Esercizi/Esercizi - grep e awk\|Esercizi - grep e awk]] | Espressioni regolari, `grep`, `awk` | Cap. 12 |
| [[Sistemi Operativi/Esercizi/Esercizi - Scripting\|Esercizi - Scripting]] | Script bash con validazione e file di output | Cap. 12 |
| [[Sistemi Operativi/Esercizi/Esercizi - Thread in C e Java\|Esercizi - Thread in C e Java]] | Somme, stringa alternata, determinante | Cap. 4, 9 |
| [[Sistemi Operativi/Esercizi/Esercizi - Monitor\|Esercizi - Monitor]] | Aeroporto, barbiere, chiuse, biblioteca, pizzeria, cinema | Cap. 11 |
| [[Sistemi Operativi/Esercizi/Simulazione Prova Finale\|Simulazione Prova Finale]] | Check-in, script, scheduling | Cap. 11, 12, 13 |
| [[Sistemi Operativi/Esercizi/Esami Passati\|Esami Passati]] | 7 prove reali 2023–2026 con risposte modello e soluzioni commentate (originali in `Esercizi/Esami/`) | Tutti |

---

## Modalità d'esame

Dettagli e tracce reali in [[Sistemi Operativi/Esercizi/Esami Passati|Esami Passati]].

- **Prova in itinere** (80 min, 1/3 del voto): C con fork/pipe/exec, thread function pthread, teoria.
- **Prova finale** (120 min nel 2026): monitor Java (+ deadlock e posticipazione indefinita), script bash, teoria; a volte C.
- **Compito completo** (150 min): monitor, bash, C, due domande di teoria.
- **Prova scritta** e **prova orale** (obbligatoria se il voto medio è < 18).

---

## Testi di riferimento

- A. Girgenti, *Teoria Sistemi Operativi* (dispensa, 25 aprile 2026) — struttura di riferimento di questi appunti.
- H. M. Deitel, P. J. Deitel, D. R. Choffnes, *Operating Systems*, 3rd ed.
- A. Silberschatz, P. B. Galvin, G. Gagne, *Sistemi operativi: concetti ed esempi*, 10ª ed.

## Collegamenti con altre materie

- [[Reti di Calcolatori e Internet/Indice]] — socket, processi client/server
- [[Python/Indice]] — scripting, thread
- [[Programmazione di Robot/Indice]] — agenti, concorrenza, ciclo di controllo
- [[Sistemi Operativi/Collegamenti Cross-Materia]] — riepilogo dei ponti tra SO, Reti, Python e Robotica
