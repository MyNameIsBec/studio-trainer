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
- `checks`: i controlli, nell'ordine della traccia.

```json
{ "name": "Frequenze relative", "object": "freq_rel", "form": "vettore", "accept": ["100 * freq_rel"] }
```

| Campo | Significato |
|---|---|
| `name` | titolo mostrato allo studente, unico nell'esercizio; non deve svelare il metodo |
| `object` | oggetto da creare. Vale anche la colonna di un data.frame con quel nome (`d$classe <- ...`) |
| `form` | come leggere il valore (sotto) |
| `accept` | altre espressioni R valide, valutate **dopo** `solution.R`: possono usare tutti i suoi oggetti. Basta che la risposta sia uguale a una, tutta intera |
| `tol` | tolleranza relativa; di norma si omette |
| `ordered`, `names` | ordine ed etichette (sotto); di norma si omettono |

`solution.R` che si ferma o un `accept` che dà errore sono un guasto dell'esercizio: lo studente non perde il tentativo, `verify-r.ts` lo segnala.

## Forme

- **`numero`**: un solo valore, con o senza nome, anche in una matrice o tabella 1 x 1.
- **`vettore`**: vettore, `table` a una entrata, risultato di `tapply`/`sapply`, lista di numeri, `aggregate()` o tibble con una colonna di gruppi.
- **`tabella`**: doppia entrata come `table`, `matrix`, data.frame largo o lungo (`as.data.frame(tab)`, `count()`), tibble; anche trasposta. Vale pure per la tabella ANOVA (`anova(m)`, `summary(aov)`, `summary(aov)[[1]]`) e per `TukeyHSD`.
- **`testo`**: una parola o un vettore di modalità; `character`, `factor` o logico. Maiuscole, accenti, spazi e `_` non contano. Vale anche `which.max(...)`, che ha il nome del gruppo.
- **`modello`**: `lm` o `aov`. Contano i valori stimati, non la scrittura: `lm(d$y ~ d$x)`, `aov`, fattori in un altro ordine vanno bene.

Le righe o colonne `Sum`/`Totale` in più si ignorano. Una combinazione senza osservazioni può essere `NA`, `0` nei conteggi, o mancare: se nella soluzione è 0 vale anche `NA`.

### Numeri

Sono uguali se la differenza relativa è al più 0,0001 (quindi `1.96` al posto di `qnorm(0.975)` va bene) o se la risposta è il valore atteso arrotondato con almeno 3 cifre significative. Sotto 10⁻¹² tutto è zero: `2 * (1 - pt(...))` dà 0 dove `summary()` dà 10⁻²⁸⁰. I valori attesi interi (conteggi) devono essere esatti. `tol` sostituisce la soglia dello 0,0001, anche per gli interi. La traccia deve dire «tieni almeno 3 cifre significative».

Non alzare `tol` per accettare un'altra formula: con 1000 dati le deviazioni con n e con n - 1 differiscono dello 0,05%. Si usa `accept`.

### Ordine ed etichette

Omettendo `ordered` e `names`: se le etichette sono le stesse si confronta per etichetta, in qualunque ordine; altrimenti per posizione. Perciò la traccia deve dire l'ordine per chi non mette i nomi.

- `ordered: true`: conta anche l'ordine (es. «in ordine decrescente»);
- `ordered: false`: senza etichette l'ordine non conta (`vettore`, `testo`);
- `names: true`: le etichette sono obbligatorie;
- `names: false`: le etichette si ignorano.

`names: false` con `ordered: false` confronta solo l'insieme dei valori: utile per i p-value di Tukey, dove l'ordine dei livelli cambia i nomi dei confronti (`a-b` o `b-a`) e il segno delle differenze, ma non i p-value.

## Una risposta giusta non va mai bocciata

Per ogni punto in cui si può rispondere in più modi: o tutte le forme valide in `accept`, o la scelta scritta nella traccia. Si preferisce `accept` quando fissarla svelerebbe il metodo.

| Scelta aperta | Come si tratta |
|---|---|
| n o n - 1 | `accept`: `"sqrt(mean((x - mean(x))^2))"` accanto a `sd(x)`. Negli intervalli e nei test vale solo n - 1 |
| CV o frequenze in frazione o percentuale | `accept`: `"100 * oggetto"` |
| «indice di variabilità appropriato» | `accept` anche con IQR/mediana, oltre al CV |
| curtosi grezza o in eccesso | `accept`: `"curtosi - 3"` se la soluzione dà quella grezza; `labstatR` e `moments` usano n |
| chi-quadrato 2 x 2 con o senza Yates | `accept`: `"chisq.test(tab, correct = FALSE)$statistic"`, e lo stesso per il p-value |
| indice di Gini semplice o normalizzato | `accept`: `"gini * k / (k - 1)"` |
| ANOVA con celle di numerosità diversa | le somme dei quadrati dipendono dall'ordine dei fattori. `accept`: `"anova(aov(y ~ b * a, d))"`. Se i controlli sono numeri singoli, ognuno ha il suo `accept` |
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
- Il codice ha 16 secondi e 512 MB per i dati. Al primo errore si ferma, ma ciò che ha creato viene corretto.
- Se si usano numeri casuali, la traccia deve dare `set.seed(...)`.

## `sbagliate/`: la prima riga

`# fallisce: tab_cond, grafici` elenca **tutti e soli** i controlli che devono fallire, con il nome dell'oggetto. Due nomi speciali: `esecuzione` (il codice si ferma) e `grafici`. Un errore che si trascina sugli oggetti successivi va dichiarato per intero.

## Numeri delle note

Non si copiano: si ricalcolano con `solution.R` e si confrontano. Le differenze vere vanno in `content/statistica/ERRATA.md` e, se servono allo studente, in `errata`.
