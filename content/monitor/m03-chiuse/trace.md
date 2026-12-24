# Le chiuse

*Esercizi - Monitor, §3 (traccia riscritta).*

Una chiusa mette in comunicazione più **canali**, ognuno con un proprio livello dell'acqua (tutti diversi). La chiusa contiene al massimo `capacita` barche e ha un suo livello, che cambia.

- Una barca **entra** se nella chiusa c'è posto e il livello della chiusa è **uguale a quello del suo canale**. Le barche dello stesso canale entrano in **ordine di arrivo**.
- Quando una barca **esce** verso un canale, il livello della chiusa diventa quello del canale di destinazione. `esci` non attende.
- Se la chiusa è **vuota** e il livello non va bene, lo cambia la barca che **attende da più tempo** (tra tutti i canali), portandolo a quello del proprio canale. Con barche dentro, invece, il livello può cambiare solo per un'uscita.

Attenzione al livello iniziale: può essere diverso da quello di tutti i canali.

Completa la classe `Chiusa`. I thread li crea il correttore: non servono né `main` né altre classi `Thread`.

## Firme

- `Chiusa(int capacita, int[] livelloCanale, int livelloIniziale)` — `livelloCanale[c]` è il livello del canale `c` (canali numerati da 0).
- `void entra(int canale, int id) throws InterruptedException` — la barca arriva dal `canale`, attende il suo turno ed entra.
- `void esci(int canaleDestinazione, int id)` — la barca esce verso il canale di destinazione.

Ogni `id` è un intero diverso, usato per un solo passaggio.

## Regole verificate

- Nella chiusa mai più di `capacita` barche.
- A ogni ingresso il livello della chiusa è quello del canale della barca, a ogni uscita quello del canale di destinazione.
- Con barche dentro, il livello non cambia per far entrare qualcuno.
- FIFO tra le barche dello stesso canale.
- Con la chiusa vuota chi attende riesce sempre a entrare.
- Quando si libera posto e il livello è giusto, chi è primo nel suo canale entra senza aspettare altri eventi. Se i posti sono due, entrano in due.

Non verificato: l'ordine tra canali diversi.

## Eventi

Le chiamate a `Traccia.evento` sono già nello scheletro, dentro i metodi `synchronized`. Non rimuoverle e non spostarle: la correzione ricostruisce lo stato solo da lì.

| Evento | Quando |
|---|---|
| `ARRIVA id canale` | all'inizio di `entra`, prima di attendere |
| `ENTRA id canale livello` | quando la barca entra (`livello`: quello della chiusa in quel momento) |
| `ESCE id dest livello` | quando la barca esce (`livello`: quello nuovo, del canale di destinazione) |

Se chi esce assegna il posto a una barca in attesa, il livello può cambiare di nuovo prima che quella si risvegli: al risveglio va ricontrollato, perché `ENTRA` deve avvenire con il livello del suo canale.

## Come viene corretto

1. **Stress:** 24 barche per volta, 3 passaggi ciascuna, 3 canali, capacità 2, pause casuali, per 5 volte.
2. **Scenari:** chiusa vuota al livello sbagliato, tre barche in fila nello stesso canale, una barca di un altro canale con posto libero ma livello diverso, chiusa piena; in più un caso per ogni altra regola dell'elenco.

Se i thread restano fermi per 2 secondi l'esito è **deadlock**, e vedi in quali metodi sono bloccati.
