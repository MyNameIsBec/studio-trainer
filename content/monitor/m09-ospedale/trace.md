# Ospedale

*Secondo appello 2026, quesito sul monitor; traccia ricostruita a memoria, con i dettagli mancanti fissati qui (traccia riscritta).*

In un ospedale alcuni **medici** visitano un paziente alla volta ciascuno. I pazienti sono di tre tipi, con questa priorità:

1. **urgenti**;
2. **programmati**, che hanno un **numero riservato**;
3. **non urgenti**.

Quando un medico si libera, visita il paziente del tipo più prioritario tra quelli in attesa. All'interno dello stesso tipo:

- urgenti e non urgenti passano in ordine di arrivo (**FIFO**);
- tra i programmati passa il **numero più basso tra i presenti**, anche se è arrivato dopo. Non si aspetta un numero che non si è ancora presentato.

Completa la classe `Ospedale`. I thread li crea il correttore: non servono né `main` né altre classi `Thread`.

## Firme

- `Ospedale(int medici)`
- `void visitaUrgente(int id) throws InterruptedException` — un urgente arriva e attende un medico.
- `void visitaProgrammata(int numero, int id) throws InterruptedException` — lo stesso per un programmato con quel numero.
- `void visitaNonUrgente(int id) throws InterruptedException` — lo stesso per un non urgente.
- `void fineVisita(int id)` — la visita finisce e il medico torna libero.

I tre metodi `visita…` ritornano quando la visita **inizia**. Ogni `id` è un intero diverso, usato per una sola visita; anche i numeri riservati sono tutti diversi.

## Regole verificate

- Visite in corso mai più dei medici.
- FIFO tra gli urgenti e tra i non urgenti.
- Tra i programmati in attesa passa il numero più basso.
- Precedenza tra i tipi: urgenti, poi programmati, poi non urgenti.
- Quando un medico si libera, il prossimo paziente è visitato senza aspettare altri eventi. Se i medici sono due, ne visitano due.

Nella nostra lettura del testo, che è ricostruito a memoria, va anche **evitata la posticipazione indefinita**. Puoi quindi derogare alla precedenza tra i tipi contando i **sorpassi** (una quota o un aging, da 3 sorpassi in su), oppure con un aging **a tempo** con soglia tra 2 e 3 secondi: sotto i 2 secondi una pausa normale sembra già un'attesa troppo lunga e la correzione può bocciarti. Non cambiare mai l'ordine dentro lo stesso tipo. Una soluzione che non la evita passa lo stesso, ma con un avviso.

## Eventi

Le chiamate a `Traccia.evento` sono già nello scheletro, dentro i metodi `synchronized`. Non rimuoverle e non spostarle: la correzione ricostruisce lo stato solo da lì.

| Evento | Quando |
|---|---|
| `ARRIVA id tipo numero` | all'arrivo, prima di attendere (`tipo`: 0 urgente, 1 programmato, 2 non urgente; `numero`: −1 se non è programmato) |
| `VISITA id tipo` | quando la visita inizia |
| `FINE id` | quando finisce |

## Come viene corretto

1. **Stress:** 24 pazienti per volta, 3 visite ciascuno, 3 medici, pause casuali, per 5 volte.
2. **Scenari:** un solo medico, occupato da un non urgente; due o tre pazienti in attesa. Si controlla l'ordine delle visite (per esempio, i programmati 7, 3, 5 vanno visitati nell'ordine 3, 5, 7). Poi due medici che si liberano insieme e urgenti che arrivano senza sosta davanti a un non urgente.

Se i thread restano fermi per 2 secondi l'esito è **deadlock**, e vedi in quali metodi sono bloccati.

All'esame, oltre al codice, si chiede la definizione di **deadlock** e **posticipazione indefinita** e perché la tua soluzione evita entrambi.
