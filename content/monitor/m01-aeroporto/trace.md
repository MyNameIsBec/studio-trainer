# Aeroporto

*Esercizi - Monitor, §1 (traccia riscritta).*

Un aeroporto ha un certo numero di **piste** (ognuna usata da un solo aereo alla volta) e di **posti a terra**. Nelle note sono 3 piste e 5 posti; qui i valori arrivano dal costruttore.

- Per **atterrare** servono una pista libera **e** un posto a terra libero. L'aereo li occupa insieme; a fine atterraggio libera la pista e resta nel posto a terra.
- Per **decollare** serve una pista libera. Appena inizia il decollo, l'aereo lascia il posto a terra; a fine decollo libera la pista.
- Se una pista è contesa, l'**atterraggio ha la precedenza** sul decollo, ma solo finché c'è posto a terra. Con la terra piena i decolli devono procedere, altrimenti si blocca tutto.

Completa la classe `Aeroporto`. I thread li crea il correttore: non servono né `main` né altre classi `Thread`.

## Firme

- `Aeroporto(int piste, int posti)`
- `void atterraggio(int id) throws InterruptedException` — attende pista e posto a terra, poi li occupa.
- `void fineAtterraggio()` — libera la pista.
- `void decollo(int id) throws InterruptedException` — attende la pista, poi la occupa e lascia il posto a terra.
- `void fineDecollo()` — libera la pista.

Ogni `id` è un intero diverso: un aereo atterra una volta e poi decolla una volta.

## Regole verificate

- Piste in uso (da `ATTERRA`/`DECOLLA` a `FINE_ATT`/`FINE_DEC`) mai più di `piste`.
- Aerei a terra (`ATTERRA` meno `DECOLLA`) mai più di `posti`.
- Con la pista contesa e un posto a terra libero, l'atterraggio passa prima del decollo.
- Con la terra piena, un decollo procede anche se c'è un atterraggio in attesa.
- Quando una pista si libera (`fineAtterraggio`, `fineDecollo`), chi può usarla riparte senza aspettare altri eventi. Se se ne liberano due, ripartono in due.
- Non verificato: l'ordine tra aerei dello stesso tipo. È ammesso far passare un decollo dopo 3 o più atterraggi consecutivi, per evitare attese troppo lunghe.

## Eventi

Le chiamate a `Traccia.evento` sono già nello scheletro, dentro i metodi `synchronized`. Non rimuoverle e non spostarle: la correzione ricostruisce lo stato solo da lì.

| Evento | Quando |
|---|---|
| `RICHIESTA_ATT id` | all'inizio di `atterraggio`, prima di attendere |
| `ATTERRA id` | quando l'aereo occupa pista e posto a terra |
| `FINE_ATT -1` | quando la pista torna libera (−1: nessun aereo in particolare) |
| `RICHIESTA_DEC id` | all'inizio di `decollo`, prima di attendere |
| `DECOLLA id` | quando l'aereo occupa la pista e lascia il posto a terra |
| `FINE_DEC -1` | quando la pista torna libera |

## Come viene corretto

1. **Stress:** 24 aerei per volta, 3 giri ciascuno, 3 piste e 5 posti, pause casuali, per 5 volte.
2. **Scenari:** pista occupata da un decollo con un altro decollo e un atterraggio in attesa; terra piena con un atterraggio in attesa e un aereo che vuole decollare; in più un caso per ogni altra regola dell'elenco.

Se i thread restano fermi per 2 secondi l'esito è **deadlock**, e vedi in quali metodi sono bloccati.
