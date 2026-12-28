# 01 - Introduzione ai Sistemi Operativi

[[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Teoria/02 - Fondamenti di Hardware e Software|02 - Fondamenti di Hardware e Software →]]

**Capitolo PDF:** 1 (p. 4)
**Argomenti:** cos'è un sistema operativo, kernel, componenti principali, ruolo di gestore delle risorse, architetture (monolitica, a strati, microkernel), modalità utente/kernel, storia sintetica.

---

## 1.1 Piattaforme

- **Sistema operativo (SO)**: software che gestisce l'hardware del computer e agisce come **intermediario** tra l'utente (le applicazioni) e l'hardware. Controlla l'hardware e gestisce l'esecuzione dei programmi.
- Ha **due scopi principali**:
  - **macchina virtuale**: astrazione dell'hardware per semplificare la programmazione (interfaccia comoda che nasconde i dettagli fisici);
  - **gestore di risorse**: allocazione di CPU, memoria e I/O tra i processi. Oggi il SO è definito soprattutto così.
- Serve ad **aumentare l'utilizzo dell'hardware**: le applicazioni sono progettate per eseguire **concorrentemente** (interleaving o in parallelo).
- Il **kernel** contiene i componenti software che fanno parte del SO e hanno **pieno accesso alle risorse del sistema**.

### Ruolo di gestore delle risorse

- **Risorse**: CPU, memoria principale, dispositivi di I/O, file system.
- Il SO decide **chi usa quale risorsa e quando** (scheduling, allocazione della memoria, gestione dell'I/O).
- Obiettivi: **efficienza** (massimo utilizzo), **equità** (accesso giusto), **sicurezza** (isolamento tra processi).

### Modalità di esecuzione

- **Modalità utente**: accesso limitato all'hardware; le istruzioni privilegiate generano una trap.
- **Modalità kernel (supervisor)**: accesso completo all'hardware; è la modalità in cui esegue il SO.
- Il passaggio da utente a kernel avviene tramite **system call** (trap controllata). Vedi anche [[Sistemi Operativi/Teoria/02 - Fondamenti di Hardware e Software|2.7.1 Modalità utente, modalità kernel e istruzioni privilegiate]].

## 1.2 Componenti principali di un sistema operativo

Un utente interagisce con il SO attraverso una o più **applicazioni** e spesso attraverso un'applicazione speciale chiamata **shell**. I tipici componenti sono:

| Componente | Funzione |
|---|---|
| **Scheduler dei processi** | determina quando e per quanto tempo ogni processo esegue su un certo processore (creazione, terminazione, scheduling, sincronizzazione) |
| **Gestore della memoria** | determina quando e quanta memoria è allocata ai processi (allocazione/liberazione, memoria virtuale) |
| **Gestore dei dispositivi di I/O** | soddisfa le richieste di I/O da e verso i dispositivi hardware (driver, buffering, scheduling dei dispositivi) |
| **Gestore dell'IPC** (interprocess communication) | permette ai processi di comunicare tra loro |
| **Gestore del file system** | organizza raccolte di dati su dispositivi di memorizzazione e fornisce un'interfaccia per accedervi (creazione, lettura, scrittura, protezione dei file) |
| **Sistema di protezione** | privilegi, modalità utente/kernel |

## 1.3 Architetture dei sistemi operativi

I SO moderni sono complessi: forniscono molti servizi e supportano una grande varietà di risorse hardware e software. Le architetture aiutano i progettisti a gestire questa complessità.

- **Monolitica**: ogni componente fa parte del kernel e comunica direttamente con gli altri tramite semplici chiamate di procedura (tutto il SO in un unico spazio kernel; es. Linux, UNIX tradizionale). La comunicazione diretta la rende **molto efficiente**, ma può essere **molto difficile isolare** la fonte di errori o malfunzionamenti (poco modulare).
- **A strati (layered)**: raggruppa in strati i componenti con funzioni simili; ogni strato comunica **solo con quello immediatamente inferiore o superiore** (es. THE, Windows NT in parte). Semplice da debuggare, ma una richiesta può dover attraversare molti strati prima di essere servita: **prestazioni peggiori** del kernel monolitico (overhead di chiamate).
- **Microkernel**: fornisce solo un piccolo numero di servizi (comunicazione, scheduling, memoria di basso livello) per mantenere il kernel **piccolo e scalabile**; file system e driver girano in modalità utente. Alto grado di **modularità** e sicurezza, ma al prezzo di un **elevato numero di comunicazioni tra i moduli** (più context switch) che peggiorano le prestazioni.

```mermaid
flowchart TB
    subgraph Monolitico
      direction TB
      A1[Applicazioni] --> K1[Kernel unico: scheduler, memoria, FS, driver, IPC]
      K1 --> H1[Hardware]
    end
    subgraph Microkernel
      direction TB
      A2[Applicazioni + servizi in modalita' utente: FS, driver] --> K2[Microkernel: IPC, scheduling, memoria minima]
      K2 --> H2[Hardware]
    end
```

## Approfondimenti (non nel PDF)

### Storia sintetica

- **1940-50**: elaborazione batch manuale, niente SO; "computer umani".
- **1960**: primi SO (monitor batch, multiprogrammazione) per aumentare l'utilizzo della CPU.
- **1970**: time-sharing, UNIX, C.
- **1980**: PC, GUI, reti.
- **1990**: web, sistemi distribuiti.
- **2000+**: mobile, cloud, virtualizzazione, multicore.

## Riepilogo per l'esame

- Il SO è un **gestore delle risorse** e una **macchina virtuale** che media tra hardware e applicazioni; il **kernel** ha pieno accesso alle risorse.
- Componenti: scheduler, gestore memoria, gestore I/O, IPC, file system (+ protezione); la **shell** è l'applicazione per interagire col SO.
- Distingue **modalità utente/kernel**; le system call sono il punto di passaggio.
- Le tre architetture classiche: **monolitica** (efficiente, poco modulare), **a strati** (ordinata, attraversamento di più livelli), **microkernel** (modulare, molte comunicazioni).
- Evoluzione storica: batch → multiprogrammazione → time-sharing → distribuito → mobile/cloud.

## Autoverifica

1. Quali sono le risorse gestite dal SO?
2. Differenza tra modalità utente e modalità kernel?
3. Confronta architettura monolitica e microkernel (vantaggi/svantaggi).
4. Perché la multiprogrammazione aumenta l'utilizzo della CPU?
5. Quali sono i due scopi principali di un SO (macchina virtuale e gestore di risorse)?
6. Cos'è la shell e in cosa si distingue dal kernel?
7. Perché un'architettura a strati può avere prestazioni peggiori di una monolitica?
