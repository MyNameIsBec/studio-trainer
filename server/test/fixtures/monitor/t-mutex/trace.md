# Sala con capacità 2

Completa la classe `Mutex`: una sala ammette al più `capacita` thread contemporaneamente (nei test `capacita = 2`).

- `Mutex(int capacita)`
- `void entra(int id) throws InterruptedException` — attende finché la sala è piena, poi entra.
- `void esci(int id)` — esce e sveglia chi attende.

Le chiamate `Traccia.evento("ENTRA", id)` e `Traccia.evento("ESCE", id)` sono già al loro posto: non rimuoverle, servono alla correzione.
