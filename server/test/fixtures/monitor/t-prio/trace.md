# Sportello con priorità agli urgenti

Completa la classe `Prio`: uno sportello serve un solo cliente alla volta; quando si libera, un cliente urgente in attesa passa prima di qualunque cliente normale in attesa.

- `void richiedi(boolean urgente, int id) throws InterruptedException` — attende il proprio turno, poi occupa lo sportello.
- `void rilascia(int id)` — libera lo sportello e sveglia chi attende.

Le chiamate `Traccia.evento("ENTRA", id, urgente ? 1 : 0)` e `Traccia.evento("ESCE", id)` sono già al loro posto: non rimuoverle, servono alla correzione.
