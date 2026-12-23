# Piscina

*Prova finale 11/06/2026, Quesito 1 (traccia riscritta).*

Una piscina ha **M corsie standard**, ognuna con al massimo **C1** nuotatori, e **N corsie veloci**, ognuna con al massimo **C2**. Un cliente arriva, dichiara il tipo di corsia che preferisce ed entra in una corsia di quel tipo che abbia un posto libero. Se non ce n'è:

- un cliente **occasionale** attende, in ordine di arrivo (**FIFO**), una corsia **del tipo scelto**: non accetta mai l'altro tipo;
- a un cliente **abbonato** viene offerta una corsia **dell'altro tipo**, se ha un posto libero. Se anche quelle sono piene, attende in una **lista degli abbonati**, una sola per entrambi i tipi e FIFO, e accetta il primo posto che si libera in una corsia qualsiasi (del tipo preferito, se ci sono entrambi).

Quando si libera un posto, gli **abbonati in attesa hanno la precedenza** sugli occasionali.

Completa la classe `Piscina`. I thread li crea il correttore: non servono né `main` né altre classi `Thread`.

## Firme

- `Piscina(int M, int N, int C1, int C2)`
- `int entra(int clienteId, boolean abbonato, boolean preferisceVeloce) throws InterruptedException` — attende, occupa un posto e restituisce la corsia: da `0` a `M−1` le standard, da `M` a `M+N−1` le veloci. Se gestisci l'eccezione all'interno puoi togliere `throws`.
- `void esci(int clienteId, int corsiaCodificata)` — il cliente lascia la corsia che `entra` gli aveva restituito.

Ogni `clienteId` è un intero diverso, usato per un solo ingresso.

## Regole verificate

- In ogni corsia standard mai più di `C1` nuotatori, in ogni veloce mai più di `C2`.
- Un occasionale entra solo nel tipo scelto.
- Un abbonato entra nell'altro tipo solo se nel tipo preferito non c'è posto.
- Un abbonato in lista accetta il primo posto che si libera, di qualsiasi tipo.
- FIFO tra gli occasionali dello stesso tipo e FIFO tra gli abbonati in attesa.
- Un posto liberato, standard o veloce, va prima a un abbonato in attesa, poi a un occasionale.
- Quando un posto si libera, chi può prenderlo entra senza aspettare altri eventi. Se i posti sono due, entrano in due.

La traccia d'esame chiede anche di **evitare la posticipazione indefinita**. Puoi quindi far passare un occasionale dopo 3 o più abbonati consecutivi, ma mai cambiare l'ordine di arrivo dentro la stessa coda. Una soluzione che non la evita passa lo stesso, ma con un avviso.

## Eventi

Le chiamate a `Traccia.evento` sono già nello scheletro, dentro i metodi `synchronized`. Non rimuoverle e non spostarle: la correzione ricostruisce lo stato solo da lì.

| Evento | Quando |
|---|---|
| `RICHIESTA id abbonato veloce` | all'inizio di `entra`, prima di attendere (0/1: è abbonato? preferisce la veloce?) |
| `ENTRA id corsia` | quando il cliente occupa un posto nella corsia |
| `ESCE id corsia` | quando lo libera |

## Come viene corretto

1. **Stress:** 24 clienti per volta, 3 ingressi ciascuno, 2 corsie standard da 2 e 2 veloci da 3, pause casuali, per 5 volte.
2. **Scenari:** una corsia per tipo, occupate da occasionali. Un occasionale e un abbonato in attesa dello stesso posto; corsia standard piena e veloce libera; tre occasionali o tre abbonati in fila; capienze diverse; due posti liberati insieme; abbonati che arrivano senza sosta davanti a un occasionale.

Se i thread restano fermi per 2 secondi l'esito è **deadlock**, e vedi in quali metodi sono bloccati.

All'esame, oltre al codice, si chiede la definizione di **deadlock** e **posticipazione indefinita** e perché la tua soluzione evita entrambi.
