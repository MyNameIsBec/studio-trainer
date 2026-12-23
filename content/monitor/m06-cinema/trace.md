# Cinema

*Esercizi - Monitor, §6 (traccia riscritta).*

Un cinema ha **4 zone** (numerate da 0 a 3), ognuna con lo stesso numero di posti e una propria **coda** alla cassa.

- Un cliente sceglie una zona. Se in quella coda ci sono già `maxCoda` clienti **va via subito**; altrimenti si mette in coda.
- Quando arriva il **suo turno** (coda FIFO per zona) compra 1 biglietto, oppure 4 se ha la fidelity card.
- Se i posti rimasti non bastano, riceve solo quelli rimasti, anche 0. In ogni caso lascia la coda.

Completa la classe `Cinema`. I thread li crea il correttore: non servono né `main` né altre classi `Thread`.

## Firme

- `Cinema(int postiPerZona, int maxCoda)`
- `boolean entraInCoda(int zona, int id)` — `true` se il cliente è in coda, `false` se la coda è piena. Non attende.
- `int compra(int zona, int quanti, int id) throws InterruptedException` — chiamato da chi è in coda: attende il turno, compra e restituisce i biglietti ottenuti. `quanti` è 1 o 4.

Ogni `id` è un intero diverso, usato per una sola coda.

## Regole verificate

- Nella coda di una zona mai più di `maxCoda` clienti.
- Un cliente è rifiutato solo se la coda è davvero piena.
- Biglietti ottenuti = minimo tra richiesti e rimasti; i posti venduti non superano quelli della zona.
- In ogni zona si compra in ordine di coda, anche se chi è dietro chiama `compra` per primo.
- Chi diventa il primo della coda compra senza aspettare altri eventi.

## Eventi

Le chiamate a `Traccia.evento` sono già nello scheletro, dentro i metodi `synchronized`. Non rimuoverle e non spostarle: la correzione ricostruisce lo stato solo da lì.

| Evento | Quando |
|---|---|
| `CODA id zona` | quando il cliente si mette in coda |
| `RIFIUTATO id zona` | quando va via perché la coda è piena |
| `COMPRA id zona quanti acquistati` | quando compra e lascia la coda |

## Come viene corretto

1. **Stress:** 24 clienti per volta, 3 acquisti ciascuno, 20 posti per zona e code da 3, pause casuali, per 5 volte.
2. **Scenari:** quattro clienti in coda che chiamano `compra` in ordine inverso; coda piena; posti quasi esauriti. Si controllano anche i valori restituiti; in più un caso per ogni altra regola dell'elenco.

Se i thread restano fermi per 2 secondi l'esito è **deadlock**, e vedi in quali metodi sono bloccati.
