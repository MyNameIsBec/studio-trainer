# Check-in in aeroporto

*Simulazione Prova Finale, Quesito 1 (traccia riscritta).*

Un aeroporto ha `n` postazioni di check-in: `n/2` (divisione intera) con **assistenza**, le altre **self-drop**.

- Un passeggero con bagaglio **ordinario** può usare entrambi i tipi: sceglie lui, chiamando il metodo corrispondente.
- Un passeggero con bagaglio **grande** può usare solo il check-in assistito.
- Anche i **gruppi** possono usare solo l'assistito, e hanno la priorità più alta.

Quando si libera una postazione assistita, la precedenza è: **gruppi**, poi **bagagli grandi**, poi **ordinari**. Al self-drop non ci sono precedenze.

Completa la classe `CheckIn`. I thread li crea il correttore: non servono né `main` né altre classi `Thread`.

## Firme

- `CheckIn(int n)` — `n/2` postazioni assistite, `n − n/2` self-drop.
- `void richiediAssistito(boolean gruppo, boolean grande, int id) throws InterruptedException` — attende e occupa una postazione assistita. Se `gruppo` è `true` conta come gruppo, qualunque sia `grande`.
- `void richiediSelfDrop(int id) throws InterruptedException` — attende e occupa un self-drop.
- `void rilasciaAssistito()` — libera una postazione assistita.
- `void rilasciaSelfDrop()` — libera un self-drop.

Ogni `id` è un intero diverso, usato per una sola richiesta.

## Regole verificate

- Postazioni assistite in uso mai più di `n/2`, self-drop mai più di `n − n/2`.
- Con l'assistito pieno, chi attende passa secondo le precedenze indicate.
- Chi attende il self-drop non blocca l'assistito, e viceversa.
- Quando una postazione si libera, chi può usarla riparte senza aspettare altri eventi. Se se ne liberano due, ripartono in due.
- Non verificato: l'ordine tra passeggeri dello stesso tipo. È ammesso derogare alle precedenze dopo 3 o più sorpassi consecutivi, per evitare la posticipazione indefinita.

## Eventi

Le chiamate a `Traccia.evento` sono già nello scheletro, dentro i metodi `synchronized`. Non rimuoverle e non spostarle: la correzione ricostruisce lo stato solo da lì.

| Evento | Quando |
|---|---|
| `RICHIESTA id tipo` | all'inizio di ogni richiesta, prima di attendere (`tipo`: 0 gruppo, 1 bagaglio grande, 2 ordinario all'assistito, 3 self-drop) |
| `ASSISTITO id tipo` | quando il passeggero occupa una postazione assistita |
| `SELFDROP id` | quando occupa un self-drop |
| `RILASCIO_A -1` | quando si libera una postazione assistita |
| `RILASCIO_S -1` | quando si libera un self-drop |

## Come viene corretto

1. **Stress:** 24 passeggeri per volta, 3 richieste ciascuno, 5 postazioni, pause casuali, per 5 volte.
2. **Scenari:** una sola postazione assistita occupata da un ordinario e due passeggeri di tipo diverso in attesa; self-drop pieno con l'assistito libero; in più un caso per ogni altra regola dell'elenco.

Se i thread restano fermi per 2 secondi l'esito è **deadlock**, e vedi in quali metodi sono bloccati.
