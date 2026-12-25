# Esercizi R: come si scrivono

Una cartella per esercizio, con lo stesso nome dell'id: `<aaaa-mm-gg>-e<n>` (es. `2026-07-06-e1`, da usare come modello).

| File | Che cosa contiene |
|---|---|
| `exercise.json` | campi di base, prova, controlli |
| `trace.md` | testo dell'appello più i nomi degli oggetti da creare |
| `starter.R` | punto di partenza: dati e intestazioni, nessun oggetto già creato |
| `solution.R` | soluzione completa, con i grafici; **i valori attesi si ottengono eseguendola** |
| `commento.md` | commento modello ai risultati, mostrato con la soluzione |
| `corrette/*.R` | almeno 2 risposte giuste scritte in modi diversi |
| `sbagliate/*.R` | almeno 2 errori tipici; prima riga `# fallisce: oggetto, oggetto` |

Per provare un esercizio: `node scripts/verify-r.ts --only <id>`; tutti: `npm run verify:r` (quattro processi R alla volta). ggplot2 costa circa 5 secondi a file, il resto circa 1: nelle `corrette` basta usarlo in un esercizio o due.

## exercise.json

Campi di base come negli altri esercizi (`id`, `title`, `chapter`, `family`, `source`, `originalTrace`, `notes`, `errata`, `hints`, `study`), poi:

- `exam`: "Appello del 6 luglio 2026"; `slot`: `E1`, `E2`, `E3` o `E4`;
- `plots`: quanti grafici servono almeno (facoltativo);
- `forbidden`: funzioni che la traccia vieta (facoltativo), es. `["t.test"]`. Si cercano nel codice analizzato: `stats::t.test`, `sapply(x, t.test)`, `do.call("t.test", ...)`, `match.fun("t.test")` e `get("t.test")` contano; i commenti, le altre stringhe e gli elementi di lista come `r$t.test` no. La traccia deve nominarle tra apici inversi. L'esito ha una riga «funzioni vietate»;
- `checks`: i controlli, nell'ordine della traccia.

```json
{ "name": "Frequenze relative", "object": "freq_rel", "form": "vettore", "accept": ["100 * freq_rel"] }
```

| Campo | Significato |
|---|---|
| `name` | titolo mostrato allo studente, unico nell'esercizio; non deve svelare il metodo |
| `object` | oggetto da creare. Vale anche la colonna di un data.frame con quel nome (`d$classe <- ...`). In `solution.R` serve però anche un oggetto con quel nome: `classe <- d$classe` |
| `form` | come leggere il valore (sotto) |
| `accept` | altre espressioni R valide, valutate **dopo** `solution.R`: possono usare tutti i suoi oggetti. Basta che la risposta sia uguale a una, tutta intera |
| `tol` | tolleranza relativa; di norma si omette |
| `ordered`, `names` | ordine ed etichette (sotto); di norma si omettono |
| `pairs` | `true` se le etichette, o le parole, sono coppie di gruppi (sotto) |

`solution.R` che si ferma o un `accept` che dà errore sono un guasto dell'esercizio: lo studente non perde il tentativo, `verify-r.ts` lo segnala.

## Forme

- **`numero`**: un solo valore, con o senza nome, anche in una matrice o tabella 1 x 1. Un data.frame con più numeri è respinto, anche se uno è quello giusto.
- **`vettore`**: vettore, `table` a una entrata, risultato di `tapply`/`sapply`, lista di numeri, `aggregate()` o tibble con una colonna di gruppi.
- **`tabella`**: doppia entrata come `table`, `matrix`, data.frame largo o lungo (`as.data.frame(tab)`, `count()`), tibble; anche trasposta, se le etichette lo fanno capire. Le medie di ogni combinazione vanno bene anche in fila, da `tapply(y, interaction(a, b), mean)`: le etichette `a.b` o `a:b` si leggono nei due ordini. Vale pure per la tabella ANOVA (`anova(m)`, `summary(aov)`, `summary(aov)[[1]]`) e per `TukeyHSD`.
- **`testo`**: una parola o un vettore di modalità; `character`, `factor` o logico. Maiuscole, accenti, spazi e `_` non contano. Vale anche `which.max(...)`, che ha il nome del gruppo.
- **`modello`**: `lm` o `aov`. Contano i valori stimati, non la scrittura: `lm(d$y ~ d$x)`, `aov`, fattori in un altro ordine vanno bene.

Le righe o colonne `Sum`/`Totale` in più si ignorano, e così l'ultima riga o colonna `mean`/`media` di `addmargins(tab, FUN = mean)`. Una combinazione senza osservazioni può essere `NA`, `0` nei conteggi, o mancare: se nella soluzione è 0 vale anche `NA`.

### Numeri

Sono uguali se la differenza relativa è al più 0,0001 (quindi `1.96` al posto di `qnorm(0.975)` va bene) o se la risposta è il valore atteso arrotondato con almeno 3 cifre significative. Un vettore o una tabella può avere gli stessi decimali dappertutto (`round(cv * 100, 1)` dà 69.2, 8.7, 65.5): basta che abbia 3 cifre significative il valore maggiore. Un valore diverso da zero può però diventare 0 solo con almeno 3 decimali. Se la risposta è giusta ma arrotondata troppo, il messaggio lo dice e mostra l'atteso nella stessa unità. Sotto 10⁻¹² tutto è zero: `2 * (1 - pt(...))` dà 0 dove `summary()` dà 10⁻²⁸⁰. Perciò un p-value piccolissimo non si controlla da solo: 0, 10⁻¹³ e 10⁻²⁸⁰ sono uguali, e passa anche chi scrive 0. Accanto si chiede la statistica t (o F, o il coefficiente), come `t_pendenza` nell'esercizio modello. I valori attesi interi (conteggi) devono essere esatti. `tol` sostituisce la soglia dello 0,0001, anche per gli interi. La traccia deve dire «tieni almeno 3 cifre significative» e «un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali»: si copia la regola dall'esercizio modello.

Non alzare `tol` per accettare un'altra formula: con 1000 dati le deviazioni con n e con n - 1 differiscono dello 0,05%. Si usa `accept`.

### Ordine ed etichette

Omettendo `ordered` e `names`:

1. etichette uguali, o simili in modo univoco (`profondi` per `profondo`, `Superf` per `superficiale`, `TRUE`/`FALSE` per `1`/`0`): si confronta per etichetta, in qualunque ordine. Se ne resta una sola, si abbina per esclusione. «Poco profondo» non somiglia a «profondo». Oltre 60 etichette, per esempio i nomi dei residui, si cercano solo quelle uguali;
2. nessuna etichetta, o etichette fatte solo di numeri (`2.5%`): conta la posizione;
3. etichette che non si riconoscono (`deep`, `shallow`): conta la posizione, ma se i valori non tornano il messaggio dice «etichette non riconosciute: attese …»;
4. etichette riconosciute solo in parte, che indicano un altro ordine: respinte con lo stesso messaggio, mai promosse per posizione.

Perciò la traccia deve dire l'ordine per chi non mette i nomi e, per le tabelle, che cosa sta sulle righe e che cosa sulle colonne.

- `ordered: true`: conta anche l'ordine (es. «in ordine decrescente»);
- `ordered: false`: senza etichette l'ordine non conta (`vettore`, `testo`);
- `names: true`: le etichette sono obbligatorie;
- `names: false`: le etichette si ignorano.

`names: false` con `ordered: false` confronta solo l'insieme dei valori.

### Coppie di Tukey

Con `pairs: true` la coppia `B-A` vale quanto `A-B`, perché l'ordine dipende da quello dei livelli. Funziona con le celle (`a:b-c:d`, anche con i fattori scambiati), con i livelli che contengono un trattino (`Medio-alto-Alto`) e con `A vs B`.

| Richiesta | Controllo |
|---|---|
| «quali gruppi differiscono» | `{ "object": "coppie", "form": "testo", "pairs": true }`: un insieme, l'ordine non conta. Se la soluzione non ne ha (`character(0)`) vale anche `"nessuna"` |
| p-value o differenze di ogni confronto | `"form": "vettore", "pairs": true`: servono i nomi delle coppie. Una differenza scritta al contrario deve cambiare segno; se tutte le differenze attese sono fra 0 e 1 il segno non si controlla |
| tabella intera di `TukeyHSD` | `"form": "tabella", "pairs": true`: con la coppia al contrario `diff` cambia segno, `lwr` e `upr` si scambiano |

**Celle di numerosità diversa**: `aov(y ~ a * b)` e `aov(y ~ b * a)` danno differenze e **p-value di Tukey diversi**, non solo un'altra tabella ANOVA. Può cambiare anche la decisione su un effetto (8 giugno, reddito: 0,190 o 0,0001; 6 luglio, profondità: 0,0006 o 0,43).

Contano sia l'ordine sia l'interazione. L'8 giugno, E3, p-value di South-Northeast (`reg`, `low`):

| Modello | `a * b` | `b * a` | `a + b` | `b + a` |
|---|---|---|---|---|
| p-value | 0,0073 | 0,166 | 0,0059 | 0,152 |
| coppie significative | 3 | 1 | 3 | 1 |

Quindi **la traccia fissa il modello**: con l'interazione e con un fattore scritto per primo, quello che l'esame elenca per primo, dicendo che con celle sbilanciate l'ordine conta. Niente `accept` con l'altro ordine: i controlli sono indipendenti, e accettando entrambi passerebbe una decisione che contraddice la tabella dello studente. Il confronto fra i due ordini va nel commento modello e in una domanda; fra le `sbagliate` si mettono l'altro ordine e una decisione incoerente. Esempi: `2026-06-08-e3`, `2026-07-06-e3`.

I p-value di Tukey fra le **combinazioni**, nel modello con l'interazione, non dipendono dall'ordine.

## Una risposta giusta non va mai bocciata

Per ogni punto in cui si può rispondere in più modi: o tutte le forme valide in `accept`, o la scelta scritta nella traccia. Si preferisce `accept` quando fissarla svelerebbe il metodo.

| Scelta aperta | Come si tratta |
|---|---|
| n o n - 1 | `accept`: `"sqrt(mean((x - mean(x))^2))"` accanto a `sd(x)`. Negli intervalli e nei test vale solo n - 1 |
| CV o frequenze in frazione o percentuale | `accept`: `"100 * oggetto"` |
| «indice di variabilità appropriato» | gli indici possibili sono troppi per `accept` (MAD/mediana, CV², campo di variazione/media...): si fissa la famiglia nella traccia, «un indice senza unità di misura: si correggono la deviazione standard rapportata alla media e l'IQR rapportato alla mediana», e si accettano tutti e due, in frazione e in percentuale |
| orientamento di una tabella senza etichette | si fissa nella traccia: «classi di profondità sulle righe, colonne `high`, `standard`» |
| medie di ogni combinazione | `tabella`: vanno bene `tapply` con due fattori, un data.frame con cella, n e media, `interaction()`, `aggregate`, `addmargins(..., FUN = mean)` |
| confronti di Tukey | `pairs: true`; con celle di numerosità diversa la traccia fissa il modello (sopra) |
| Tukey con o senza l'interazione | chi toglie l'interazione non significativa ottiene altri p-value (8 giugno, South-Northeast: 0,0059 contro 0,0073). La traccia fissa il modello (sopra) |
| curtosi grezza o in eccesso | `accept`: `"curtosi - 3"` se la soluzione dà quella grezza; `labstatR` e `moments` usano n |
| chi-quadrato 2 x 2 con o senza Yates | `accept`: `"chisq.test(tab, correct = FALSE)$statistic"`, e lo stesso per il p-value |
| eterogeneità | la traccia fissa l'indice (Gini o entropia). Per l'entropia **non** normalizzata fissa anche la base del logaritmo (`log` o `log2`): il valore cambia; in quella normalizzata la base si semplifica. Se si confrontano variabili con un numero diverso di classi chiede quello **normalizzato**; altrimenti `accept` ha anche `"gini * k / (k - 1)"` |
| nome di una distribuzione | un `testo`. `accept` con le altre forme: «distribuzione di Poisson», «poissoniana», il nome con il parametro (`2026-04-10-e2`, `2026-07-06-e2`) |
| decisione di un test | un `testo`: la traccia dà le parole ammesse, `"rifiuto"` o `"non rifiuto"` |
| frequenze tutte uguali e piccole (25 giugno, E1: `Plant` = 0,0833) | 0.083 ha 2 sole cifre significative e verrebbe respinto: `tol: 0.005`, oppure la traccia avvisa di tenerne 3 |
| «scegliere una variabile» e intervalli delle classi (5 febbraio, E1) | la traccia fissa la variabile, come si calcolano i quantili (`quantile()` di R, tipo 7) e la forma del risultato: per esempio un `vettore` con i cinque estremi, dal minimo al massimo, non le etichette di `cut()` |
| ANOVA con celle di numerosità diversa | le somme dei quadrati dipendono dall'ordine dei fattori: la traccia fissa quale va scritto per primo (sopra) |
| classi («tre classi», «uguale ampiezza») | si fissano nella traccia: quantili o ampiezza, etichette, estremi inclusi |
| risposta ed esplicativa della regressione | si fissano nella traccia |
| estremi di un intervallo | un `vettore` di due valori; la traccia dice «estremo inferiore e superiore, in quest'ordine» |
| test a una o due code, valore di riferimento mancante | si fissano nella traccia |
| p-value o statistica | la traccia dice quale; un `htest` intero viene respinto con un messaggio che spiega come estrarre il valore |

Le domande aperte («indicare quale indice», «spiegare») non si controllano: la risposta va in `commento.md`.

Ogni controllo è indipendente: se la risposta usa in un punto n e in un altro n - 1, passano entrambi.

## Traccia

- Il testo si prende dal «Testo (integrale)» della nota; quello originale va copiato in `originalTrace`.
- Dopo ogni richiesta, la freccia con i nomi: `→ \`mag_media\``. Il nome non deve dire il metodo (`variabilita`, non `cv`).
- In fondo le «Regole di correzione»: numero di grafici, percentuali, arrotondamento, ordine senza nomi.

## Grafici

Si vedono e non si correggono: si conta quanti ne sono stati disegnati. Contano i riquadri, non le immagini: `par(mfrow = c(1, 3))` con tre istogrammi vale 3. `plots` è il minimo che anche chi mette più variabili in un solo boxplot raggiunge.

## Come gira il codice

- R parte da vuoto a ogni esecuzione, senza rete e senza schermo, nella lingua `C.UTF-8`: i livelli in ordine alfabetico hanno le maiuscole prima. Pacchetti: quelli di base, MASS, dplyr, labstatR, moments e gli altri già installati.
- Il codice ha 16 secondi e 512 MB per i dati. Al primo errore si ferma, ma ciò che ha creato viene corretto. Gli oggetti si salvano anche prima di ogni istruzione: se una non si lascia interrompere (`Sys.sleep(60)`) resta ciò che la precede. Un oggetto oltre 4 MB, o oltre 12 MB tutti insieme, non si corregge.
- Se si usano numeri casuali, la traccia deve dare `set.seed(...)`.

## `sbagliate/`: la prima riga

`# fallisce: tab_cond, grafici` elenca **tutti e soli** i controlli che devono fallire, con il nome dell'oggetto. Tre nomi speciali: `esecuzione` (il codice si ferma), `grafici` e `funzioni vietate`. Un errore che si trascina sugli oggetti successivi va dichiarato per intero.

## Numeri delle note

Non si copiano: si ricalcolano con `solution.R` e si confrontano. Le differenze vere vanno in `content/statistica/ERRATA.md` e, se servono allo studente, in `errata`.
