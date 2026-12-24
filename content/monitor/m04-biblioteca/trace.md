# Biblioteca

*Esercizi - Monitor, §4 (traccia riscritta).*

Una biblioteca ha un numero limitato di **copie** di ogni libro, alcune **stanze private** e alcuni **tavoli**.

- Il cliente chiede un libro. Se non ci sono copie disponibili **va via subito**, senza attendere.
- Con il libro in mano cerca una postazione: preferisce una **stanza**; se sono tutte occupate prende un **tavolo**; se è tutto occupato **attende**.
- Alla fine libera la postazione e restituisce il libro.

Completa la classe `Biblioteca`. I thread li crea il correttore: non servono né `main` né altre classi `Thread`.

## Firme

- `Biblioteca(Map<String, Integer> copie, int tavoli, int stanze)` — `copie` associa a ogni titolo il numero di copie.
- `boolean prendiLibro(String libro, int id)` — `true` se il cliente ha avuto una copia, `false` se sono finite. Non attende.
- `void restituisciLibro(String libro, int id)` — restituisce la copia.
- `boolean prendiPostazione(int id) throws InterruptedException` — attende una postazione; restituisce `true` se è una stanza, `false` se è un tavolo.
- `void liberaPostazione(boolean stanza, int id)` — libera la stanza (`true`) o il tavolo (`false`).

Ogni `id` è un intero diverso, usato per una sola visita. Il metodo privato `indice` è già nello scheletro e serve agli eventi: lascialo com'è.

## Regole verificate

- Per ogni libro, copie in prestito mai più di quelle possedute.
- `prendiLibro` restituisce `false` solo se le copie sono davvero finite; una copia restituita torna disponibile.
- Stanze e tavoli occupati mai più di quelli esistenti.
- Si riceve un tavolo solo se nessuna stanza è libera.
- Quando una postazione si libera, chi attende la riceve senza aspettare altri eventi. Se se ne liberano due, le ricevono in due.

Non verificato: l'ordine tra chi attende una postazione (una coda FIFO va bene).

## Eventi

Le chiamate a `Traccia.evento` sono già nello scheletro, dentro i metodi `synchronized`. Non rimuoverle e non spostarle: la correzione ricostruisce lo stato solo da lì.

| Evento | Quando |
|---|---|
| `LIBRO id k` | quando il cliente ottiene una copia (`k`: indice del libro in ordine alfabetico) |
| `NO_LIBRO id k` | quando le copie sono finite |
| `RESTITUISCE id k` | quando la copia torna disponibile |
| `STANZA id` | quando il cliente occupa una stanza |
| `TAVOLO id` | quando il cliente occupa un tavolo |
| `LIBERA id s` | quando libera la postazione (`s`: 1 = stanza, 0 = tavolo) |

## Come viene corretto

1. **Stress:** 24 clienti per volta, 3 visite ciascuno, 3 libri, 3 tavoli e 2 stanze, pause casuali, per 5 volte.
2. **Scenari:** una stanza e un tavolo con quattro clienti, prima e dopo che le postazioni si liberano; un libro con una sola copia. Si controllano anche i valori restituiti; in più un caso per ogni altra regola dell'elenco.

Se i thread restano fermi per 2 secondi l'esito è **deadlock**, e vedi in quali metodi sono bloccati.
