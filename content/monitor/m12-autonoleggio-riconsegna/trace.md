# Autonoleggio con riconsegna allo sportello

*Compito completo 10/07/2023, Quesito 1 (traccia riscritta).*

Un ufficio di autonoleggio ha `sportelli` sportelli e due categorie di veicoli: **A**, fino a **6** passeggeri, e **B**, fino a **4**. I clienti sono **standard** o **premium** e arrivano in gruppi da 1 a 6 passeggeri.

- Il veicolo **più adatto** è B per gruppi fino a 4 passeggeri, A per gruppi da 5 o 6.
- Uno **standard** riceve solo la categoria adatta. Se è finita, attende in una lista per categoria (A o B), servita in ordine di arrivo (**FIFO**).
- Un **premium** riceve la categoria adatta, se disponibile; altrimenti, con un gruppo fino a 4 passeggeri, accetta la **classe superiore** (A). Se non c'è nemmeno quella, attende in una lista speciale il primo veicolo che va bene per lui.
- Quando torna un veicolo, un **premium** in attesa che può usarlo passa prima degli standard.

Per noleggiare servono uno sportello **e** un veicolo, presi **insieme**: chi attende un veicolo **non deve occupare uno sportello**. Ottenuto il veicolo, il cliente lascia lo sportello con `lasciaSportello`; più tardi restituisce il veicolo con `riconsegna`.

In questa versione anche la **riconsegna** si fa allo sportello. Chi riconsegna ha la **precedenza** sugli sportelli rispetto a chi deve ancora noleggiare. Lo sportello è occupato solo per la durata del metodo `riconsegna`.

Completa la classe `AutonoleggioRiconsegna`. I thread li crea il correttore: non servono né `main` né altre classi `Thread`.

## Firme

- `AutonoleggioRiconsegna(int sportelli, int mA, int mB)` — `mA` veicoli di categoria A e `mB` di categoria B.
- `char noleggia(int id, boolean premium, int passeggeri) throws InterruptedException` — attende; ritorna `'A'` o `'B'` quando il cliente ha sportello e veicolo.
- `void lasciaSportello(int id)` — il cliente lascia lo sportello e tiene il veicolo.
- `void riconsegna(int id, char categoria) throws InterruptedException` — attende uno sportello, restituisce il veicolo e lascia lo sportello.

Ogni `id` è un intero diverso, usato per un solo noleggio e per la sua riconsegna.

## Regole verificate

- Sportelli in uso (da `NOLEGGIO` a `LASCIA`) mai più di `sportelli`; veicoli fuori mai più di `mA` e `mB`.
- Gruppi da 5 o 6: solo A. Standard fino a 4: solo B. Premium fino a 4: B se disponibile, altrimenti A.
- FIFO tra gli standard che attendono la stessa categoria.
- Un premium in attesa passa prima di uno standard che vuole lo stesso veicolo, A o B.
- Chi attende un veicolo non tiene lo sportello e non blocca chi può noleggiare un veicolo dell'altra categoria.
- Una riconsegna avviene solo con uno sportello libero, e in attesa dello sportello passa prima dei noleggi.
- Quando si libera uno sportello o torna un veicolo, chi può procedere riparte senza aspettare altri eventi. Se tornano due veicoli, noleggiano in due.
- Non verificato: l'ordine tra i premium.

La traccia d'esame chiede anche di **evitare la posticipazione indefinita**. Puoi quindi derogare alle precedenze contando i **sorpassi** (una quota o un aging, da 3 sorpassi in su), oppure con un aging **a tempo** con soglia tra 2 e 3 secondi: sotto i 2 secondi una pausa normale sembra già un'attesa troppo lunga e la correzione può bocciarti. Non cambiare mai l'ordine di arrivo dentro la stessa lista standard. Una soluzione che non la evita passa lo stesso, ma con un avviso.

## Eventi

Le chiamate a `Traccia.evento` sono già nello scheletro, dentro i metodi `synchronized`. Non rimuoverle e non spostarle: la correzione ricostruisce lo stato solo da lì.

| Evento | Quando |
|---|---|
| `RICHIESTA id premium passeggeri` | all'inizio di `noleggia`, prima di attendere (`premium`: 0/1) |
| `NOLEGGIO id cat` | quando il cliente prende insieme sportello e veicolo (`cat`: 0 = A, 1 = B) |
| `LASCIA id` | quando lascia lo sportello |
| `RICHIESTA_RICONSEGNA id cat` | all'inizio di `riconsegna`, prima di attendere |
| `RICONSEGNA id cat` | quando il veicolo torna disponibile, con lo sportello ottenuto |

## Come viene corretto

1. **Stress:** 24 clienti per volta, 3 noleggi ciascuno, 2 sportelli, 3 veicoli A e 4 B, pause casuali, per 5 volte.
2. **Scenari:** un noleggio e una riconsegna in attesa dell'unico sportello; un noleggio in attesa di un veicolo che deve essere riconsegnato allo stesso sportello; uno standard e un premium in attesa dello stesso veicolo; un premium quando torna solo un veicolo A; un cliente in attesa di un B mentre ne arriva uno per un A; sportello occupato con veicoli liberi; gruppi da 5 o 6 con soli veicoli B; tre standard in fila; due veicoli tornati insieme; premium che arrivano senza sosta davanti a uno standard.

Se i thread restano fermi per 2 secondi l'esito è **deadlock**, e vedi in quali metodi sono bloccati.

All'esame, oltre al codice, si chiede la definizione di **deadlock** e **posticipazione indefinita** e perché la tua soluzione evita entrambi.
