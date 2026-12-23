# Il barbiere

*Esercizi - Monitor, §2 (traccia riscritta).*

In un negozio ci sono un **divano** con un certo numero di posti, alcuni **barbieri** e **una cassa**.

- Un cliente si siede sul divano se c'è posto; altrimenti aspetta in piedi. Ci si siede in **ordine di arrivo**.
- Un barbiere libero chiama il cliente **seduto da più tempo**; se il divano è vuoto, attende. Il cliente chiamato lascia il posto sul divano.
- Finito il taglio, il cliente paga. Alla cassa si serve **un cliente alla volta**.

Ogni cliente esegue `entra` → `attendiTaglio` → `paga` → `finePagamento`. Ogni barbiere ripete `prossimoCliente` → `fineTaglio`.

Completa la classe `Negozio`. I thread li crea il correttore: non servono né `main` né altre classi `Thread`.

## Firme

- `Negozio(int posti, int barbieri)` — posti sul divano e numero di barbieri.
- `void entra(int id) throws InterruptedException` — il cliente arriva, attende un posto e si siede.
- `void attendiTaglio(int id) throws InterruptedException` — il cliente attende che il **proprio** taglio sia finito.
- `int prossimoCliente(int barbiere) throws InterruptedException` — il barbiere attende un cliente sul divano, lo chiama e ne restituisce l'id.
- `void fineTaglio(int barbiere, int id)` — il barbiere ha finito con il cliente `id`.
- `void paga(int id) throws InterruptedException` — il cliente attende la cassa e la occupa.
- `void finePagamento(int id)` — il cliente libera la cassa.

Ogni `id` di cliente è un intero diverso, tra 0 e 99, usato per una sola visita. I barbieri sono numerati da 0.

## Regole verificate

- Sul divano (da `SIEDE` a `TAGLIO`) mai più clienti dei posti. Se liberi il posto solo a fine taglio va bene lo stesso.
- Un barbiere chiama solo chi è sul divano; se non c'è nessuno attende.
- Un cliente paga solo dopo la fine del proprio taglio.
- Alla cassa al massimo un cliente.
- Ci si siede in ordine di arrivo e si viene chiamati in ordine di seduta.
- Chi attende riparte appena può: il barbiere quando qualcuno si siede, il cliente quando il suo taglio finisce o la cassa si libera, chi è in piedi al più tardi alla fine di un taglio.
- Non verificato: l'ordine alla cassa.

## Eventi

Le chiamate a `Traccia.evento` sono già nello scheletro, dentro i metodi `synchronized`. Non rimuoverle e non spostarle: la correzione ricostruisce lo stato solo da lì.

| Evento | Quando |
|---|---|
| `ARRIVA id` | all'inizio di `entra`, prima di attendere |
| `SIEDE id` | quando il cliente occupa un posto sul divano |
| `TAGLIO id barbiere` | quando il barbiere chiama il cliente, che lascia il divano |
| `FINE_TAGLIO id` | quando il taglio è finito |
| `PAGA id` | quando il cliente occupa la cassa |
| `FINE_PAGA id` | quando la libera |

## Come viene corretto

1. **Stress:** 21 clienti con 3 visite ciascuno e 3 barbieri, divano da 4 posti, pause casuali, per 5 volte.
2. **Scenari:** cinque clienti in fila per un divano da 2 con un barbiere; un barbiere che attende il primo cliente; due clienti alla cassa; in più un caso per ogni altra regola dell'elenco.

Se i thread restano fermi per 2 secondi l'esito è **deadlock**, e vedi in quali metodi sono bloccati.
