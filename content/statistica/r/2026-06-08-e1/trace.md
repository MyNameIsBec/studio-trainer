Si consideri il dataset `state.x77`, disponibile in R, contenente alcune informazioni socio-demografiche ed economiche relative ai 50 stati degli Stati Uniti. Tra queste: `Income` (reddito pro capite), `Illiteracy` (tasso di analfabetismo) e `Life Exp` (aspettativa di vita).

Si consideri inoltre la variabile `state.region`, disponibile in R come oggetto separato, che indica la regione geografica di appartenenza di ciascuno stato.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

**1. Reddito e regioni.** Costruire un nuovo dataset con il comando `dati <- as.data.frame(state.x77)`. L'aspettativa di vita vi si chiama `Life Exp`, con lo spazio. Poi:

- analizzare la distribuzione della variabile `Income`, anche con un grafico → `reddito_media`, `reddito_mediana`, `reddito_sd` (deviazione standard);
- aggiungere a `dati` la variabile `state.region` come nuova colonna, con lo stesso nome e con i nomi delle regioni → la colonna `state.region` di `dati`;
- calcolare per ogni regione il numero di stati e il reddito medio → `n_stati`, `reddito_regione`;
- commentare i risultati.

**2. Analfabetismo e regioni.** Studiare come varia `Illiteracy` in funzione di `state.region`:

- calcolare le principali statistiche descrittive di `Illiteracy` per ciascuna regione → `analf_media`, `analf_mediana`, `analf_sd` (deviazione standard);
- rappresentare graficamente la distribuzione di `Illiteracy` condizionata a `state.region`;
- commentare le differenze osservate.

**3. Classi di reddito.** Creare la variabile qualitativa `low_income`, uguale a `low` se `Income` è minore o uguale al primo quartile e a `standard` se è superiore. Il primo quartile è quello che dà `quantile()` di R senza altre opzioni. Poi:

- costruire la tabella doppia tra `state.region` (righe) e `low_income` (colonne) → `tab_doppia`;
- calcolare, per ciascuna regione, la distribuzione relativa di `low_income` → `tab_cond`, disposta allo stesso modo;
- commentare i risultati e indicare in un commento quale indice statistico si potrebbe usare per valutare l'eventuale associazione tra le due variabili.

**4. Relazione tra `Illiteracy` e `Life Exp`.**

- rappresentare la relazione con un diagramma di dispersione;
- calcolare il coefficiente di correlazione di Pearson → `correlazione`, e commentarne segno e intensità;
- adattare un modello di regressione lineare semplice con `Life Exp` come variabile **risposta** e `Illiteracy` come **esplicativa** → `modello`, e interpretare i coefficienti;
- valutare la significatività dei parametri e la bontà del modello → `t_pendenza` e `p_pendenza`, la statistica t e il p-value del coefficiente di `Illiteracy`; `r2`, il coefficiente di determinazione (non quello corretto);
- condurre un'analisi dei residui, con almeno un grafico → `residui`, i valori osservati meno quelli stimati, nell'ordine del dataset.

**Regole di correzione**

- Servono almeno 4 grafici: `Income`, `Illiteracy` per regione, dispersione, residui.
- Frequenze relative e `r2` vanno bene sia come proporzioni sia come percentuali.
- Meglio non arrotondare, nemmeno i passaggi intermedi; se lo fai, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- I nomi degli elementi non sono obbligatori, ma senza nomi conta l'ordine: per le regioni quello dei livelli di `state.region` (`Northeast`, `South`, `North Central`, `West`), per le colonne delle tabelle `low`, `standard`.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
