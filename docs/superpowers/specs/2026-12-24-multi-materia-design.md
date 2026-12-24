# Statistica e Fisica II nell'app — progetto

Stato: **approvato con le risposte dell'utente del 24/12/2026** (in fondo). Fork di SO Trainer (`~/Projects/studio-trainer`, ramo `multi-materia`, da 6234175).

## Intento
Preparare anche Statistica e Fisica II con lo stesso percorso interattivo di Sistemi Operativi: studiare e allenarsi
insieme, fino a prove uguali a quelle vere. Un solo programma, un piano per materia.

## Obiettivi
- Si sceglie la materia; ognuna ha percorso, esercizi, prove, piano, data d'esame e progressi suoi.
- Statistica: codice R eseguito davvero e corretto sui valori; risultati numerici; commenti ai risultati.
- Fisica II: esercizi numerici con dati che cambiano ogni volta, unità di misura, scelta della legge; prova orale simulata.
- Aggiungere una quarta materia deve voler dire contenuti e un profilo, non modifiche sparse.

## Non-obiettivi
Altre materie; modificare le note del vault; intelligenza artificiale che corregge testi liberi; toccare l'app di Sistemi
Operativi in uso (`~/Projects/so-trainer`) o i suoi progressi.

## Anti-obiettivi
Correggere come sbagliata una risposta giusta (arrotondamenti, modi diversi di scrivere lo stesso R); dare per esatti i
numeri delle note senza ricalcolarli; rallentare la preparazione di Sistemi Operativi.

## Che cosa c'è già
- **Statistica** (Prof. Plaia): 6 note di teoria, 8 raccolte di esercizi, 26 prove svolte, 7 delle quali del 2026. Schema 2026:
  E1 descrittiva e regressione in R, E2 probabilità, E3 ANOVA a due vie in R, E4 stime, intervalli e test, E5 massima
  verosimiglianza (solo frequentanti 2024-25, al posto di E3). «Commentare tutti i risultati» vale in ogni prova.
- **Fisica II**: 8 capitoli, 55 esercizi svolti in 7 raccolte, guida a 8 tipi di esercizio. Esame orale: un esercizio scelto
  dal docente e domande di teoria.
- **Computer**: R 4.6.2 con MASS, dplyr, labstatR, moments. Avvio di R circa 0,3 s.
- **App**: capitoli, argomenti d'esame, prove e menu sono scritti nel codice per Sistemi Operativi; percorso di studio, quiz,
  ripasso a intervalli, sandbox, bozze e suggerimenti sono riutilizzabili.

## Approcci
1. **Un'app, un profilo per materia, un file di progressi per materia (scelto dall'orchestratore).** Capitoli, argomenti, prove e
   sezioni diventano dati del profilo; le API ricevono la materia. I progressi restano separati: un errore in una materia non
   può rovinare le altre, e il file attuale di Sistemi Operativi si apre com'è.
2. Tre copie dell'app su tre porte: subito pronte, ma ogni correzione va ripetuta tre volte.
3. Un solo archivio con la materia in ogni riga: permette statistiche comuni, ma obbliga a convertire i progressi esistenti.

## Progetto
**Base comune.** `subjects/<materia>/profile` (capitoli e note, argomenti, prove, tipi di esercizio, menu), `content/<materia>/`,
`data/<materia>/progress.sqlite`. Pagina iniziale con le materie, la data d'esame di ognuna e che cosa fare oggi. Se due esami
sono vicini, i minuti del giorno si dividono dando la precedenza a quello più vicino.

**Statistica.**
- *Esercizi R*: traccia, editor, esecuzione nella sandbox. La traccia dice quali oggetti creare (`beta1`, `tabella`…); il
  correttore confronta i valori con tolleranza, non il codice. I grafici si vedono e non si correggono in automatico: si
  controlla che esistano.
- *Calcolo*: probabilità, intervalli e test, con dati nuovi ogni volta e passaggi intermedi.
- *Commento*: dopo ogni risultato, domande a scelta multipla sull'interpretazione, con gli errori ricorrenti elencati nelle
  note come alternative sbagliate; poi il commento modello da confrontare con il proprio.
- *Prove*: sempre E1–E4. I 7 appelli del 2026 come prove vere, con l'editor R in tutti e quattro gli esercizi, e prove miste
  composte pescando E1, E2, E3 ed E4 da appelli diversi. Niente E5/massima verosimiglianza, in nessuna parte dell'app.

**Fisica II.**
- *Esercizi*: i 55 delle note, riscritti con dati variabili. Prima si sceglie la legge, poi si dà il risultato con l'unità;
  tolleranza del 2% e riconoscimento degli errori tipici (unità non convertita, fattore 2, angolo sbagliato).
- *Teoria*: percorso sulle note e quiz, come per Sistemi Operativi.
- *Prova orale*: un esercizio e due o tre domande con il tempo. La forma della risposta alle domande è da decidere (vedi sotto).

**Verifica dei contenuti.** Ogni soluzione si ricalcola con R o con il codice, non si copia dalle note. Dove note e calcolo non
coincidono, l'app usa il valore ricalcolato e il punto finisce in `ERRATA.md`.

## Ordine di lavoro
1. Base comune, con Sistemi Operativi che continua a passare tutti i suoi test.
2. Statistica: esercizi R e calcolo, poi percorso e quiz, poi prove.
3. Fisica II: esercizi, poi percorso e quiz, poi orale.
4. Revisione finale e, solo con il consenso dell'utente, passaggio dei progressi dall'app attuale.
Ogni passo si può usare appena finito.

## Risposte dell'utente (24/12/2026)
- Statistica: contano **solo i 7 appelli del 2026**; **ANOVA, non massima verosimiglianza**; all'esame **si usa R al computer**.
- I due esami sono anch'essi **a gennaio 2027**, giorno non ancora detto: la data di ogni materia può mancare.

## Scelte dell'orchestratore
- Orale di Fisica II (domanda rimasta senza risposta): risposta libera, poi confronto con i punti chiave e autovalutazione.
- Durata della prova di Statistica: 180 minuti, modificabile. Le note parlano di una simulazione di 3 ore; il testo d'esame non
  dà una durata, e l'app lo dice.
- Gli indirizzi di Sistemi Operativi non cambiano; le nuove materie stanno sotto `/statistica` e `/fisica`. Le parti proprie di
  Sistemi Operativi (composizione delle prove, piano, ordine dei monitor) restano sue: le nuove materie hanno le loro.
- Il fork usa la porta 5180, così può restare aperto insieme all'app attuale. I progressi di Sistemi Operativi stanno nell'app
  attuale: il fork non li conosce, e lo dice.
