# Scambio ferroviario

*Compito completo 26/06/2023, Quesito 1 (traccia riscritta).*

Per dei lavori, due binari (1 e 2) si riducono a un **tratto centrale a senso unico**, su cui può trovarsi **un solo treno alla volta**. Uno scambio automatizzato regola l'accesso dei treni che arrivano da SUD e da NORD. Un treno di **categoria A** prosegue sullo stesso binario; uno di **categoria B** si sposta sull'altro.

Quando il tratto si libera e più treni attendono, la precedenza si decide con tre regole, **applicate in quest'ordine**:

1. chi arriva da **SUD** passa prima di chi arriva da **NORD**;
2. a parità di direzione, chi è sul **binario 1** passa prima di chi è sul **binario 2**;
3. a parità di direzione e binario, la **categoria A** passa prima della **B**.

Tra treni uguali per direzione, binario e categoria vale l'ordine di arrivo (**FIFO**).

Completa la classe `Scambio`. I thread li crea il correttore: non servono né `main` né altre classi `Thread`.

## Firme

- `Scambio()`
- `void entra(int direzione, int binario, char categoria, int id) throws InterruptedException` — il treno `id` arriva, attende il proprio turno e occupa il tratto. `direzione`: 0 = SUD, 1 = NORD; `binario`: 1 o 2; `categoria`: `'A'` o `'B'`.
- `void esci(int id)` — il treno libera il tratto.

Ogni `id` è un intero diverso e viene usato per un solo transito.

## Regole verificate

- Sul tratto c'è al massimo un treno.
- FIFO tra treni della stessa (direzione, binario, categoria).
- Le tre precedenze, nell'ordine indicato: un SUD sul binario 2 passa prima di un NORD sul binario 1.

La traccia d'esame chiede anche di **evitare la posticipazione indefinita**. Puoi quindi derogare alle precedenze tra classi con un aging o una quota (per esempio: dopo 3 o più sorpassi consecutivi passa chi attende da più tempo), ma mai all'ordine di arrivo dentro la stessa classe.

## Eventi

Le chiamate a `Traccia.evento` sono già nello scheletro, dentro i metodi `synchronized`. Non rimuoverle e non spostarle: la correzione ricostruisce lo stato solo da lì.

| Evento | Quando |
|---|---|
| `ARRIVA id direzione binario cat` | all'inizio di `entra`, prima di attendere (`cat`: 0 = A, 1 = B) |
| `ENTRA id` | quando il treno occupa il tratto |
| `ESCE id` | quando lo libera |

## Come viene corretto

1. **Stress:** 24 thread con 3 transiti ciascuno e pause casuali, per 5 volte.
2. **Scenari:** il tratto è occupato da un treno NORD-2-B; arrivano due treni, uno dopo l'altro; quando il tratto si libera si controlla chi entra per primo.

Se i thread restano fermi per 2 secondi l'esito è **deadlock**, e vedi in quali metodi sono bloccati.

All'esame, oltre al codice, si chiede la definizione di **deadlock** e **posticipazione indefinita** e perché la tua soluzione evita entrambi.
