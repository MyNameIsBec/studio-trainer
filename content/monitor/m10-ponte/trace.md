# Ponte a corsia unica

*Terzo appello 2026, Quesito 1 (traccia riscritta).*

Un ponte ha **una sola corsia**: i veicoli che lo percorrono vanno tutti nello **stesso senso** (0 oppure 1) e sono al massimo **P**.

In ogni senso i veicoli attendono in ordine di arrivo (**FIFO**), ma i veicoli **speciali** (polizia, ambulanze) hanno la **precedenza** sui normali del proprio senso. Tra speciali dello stesso senso vale di nuovo l'ordine di arrivo. Uno speciale non ha precedenza sui veicoli del senso opposto.

Un **vigile** inverte il senso di marcia. Qui il vigile non è un thread, ma una regola applicata dal monitor. All'inizio il senso è **0**. Se dall'altra parte c'è almeno un veicolo in attesa, il senso va cambiato quando:

- nel senso attuale **non attende nessuno**, oppure
- nel senso attuale sono già entrati **P veicoli** dall'ultimo cambio (o dall'inizio). Da quel momento non entra più nessuno in quel senso, anche se c'è posto.

Il senso si può invertire **solo a ponte vuoto**: appena il ponte si svuota o, se è già vuoto, appena arriva un veicolo dall'altra parte. Finché dall'altra parte non attende nessuno, in un senso possono entrare anche più di P veicoli di seguito (mai più di P insieme).

Completa la classe `Ponte`. I thread li crea il correttore: non servono né `main` né altre classi `Thread`.

## Firme

- `Ponte(int P)`
- `void entra(int senso, boolean speciale, int id) throws InterruptedException` — il veicolo arriva, attende il proprio turno e sale sul ponte.
- `void esci(int senso, int id)` — il veicolo lascia il ponte.

Ogni `id` è un intero diverso, usato per un solo attraversamento. Lo scheletro contiene già il metodo privato `cambiaSenso()`: usalo **per ogni inversione**, completandolo se serve.

## Regole verificate

- Sul ponte mai più di `P` veicoli, tutti nello stesso senso.
- Il senso cambia solo a ponte vuoto, e sempre passando da `cambiaSenso()`.
- FIFO tra i normali dello stesso senso e tra gli speciali dello stesso senso.
- Uno speciale in attesa passa prima dei normali del suo senso.
- Dopo P ingressi, se dall'altra parte qualcuno attende, il prossimo a entrare è dell'altro senso. Se non attende nessuno si continua.
- Con la coda del senso attuale vuota, il senso cambia appena il ponte è vuoto.
- Quando un veicolo scende, chi può salire sale senza aspettare altri eventi. Se i posti sono due, salgono in due.

La traccia d'esame chiede anche di **evitare la posticipazione indefinita**. Il limite di **P ingressi per turno** è la nostra interpretazione del testo d'esame, che non fissa la regola del vigile in modo preciso. Puoi far passare un normale dopo 3 o più speciali consecutivi, ma mai cambiare l'ordine di arrivo tra veicoli dello stesso tipo e senso. Una soluzione che non la evita passa lo stesso, ma con un avviso.

## Eventi

Le chiamate a `Traccia.evento` sono già nello scheletro, dentro i metodi `synchronized`. Non rimuoverle e non spostarle: la correzione ricostruisce lo stato solo da lì.

| Evento | Quando |
|---|---|
| `ARRIVA id senso speciale` | all'inizio di `entra`, prima di attendere (`speciale`: 0/1) |
| `ENTRA id senso` | quando il veicolo sale sul ponte |
| `ESCE id senso` | quando lo lascia |
| `CAMBIO senso` | dentro `cambiaSenso()`: il nuovo senso di marcia |

## Come viene corretto

1. **Stress:** 24 veicoli per volta, 3 attraversamenti ciascuno, P = 3, pause casuali, per 5 volte.
2. **Scenari:** ponte occupato da veicoli normali; un normale e uno speciale in attesa; P ingressi con veicoli in attesa dai due lati; un solo veicolo che arriva dal senso opposto, con il ponte occupato e con il ponte vuoto; tre veicoli in fila; due posti liberati insieme; speciali che arrivano senza sosta davanti a un normale.

Se i thread restano fermi per 2 secondi l'esito è **deadlock**, e vedi in quali metodi sono bloccati.

All'esame, oltre al codice, si chiede la definizione di **deadlock** e **posticipazione indefinita** e perché la tua soluzione evita entrambi.
