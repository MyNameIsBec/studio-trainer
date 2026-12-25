Si consideri il dataset `LifeCycleSavings` disponibile in R, contenente dati relativi a **50 paesi** e ad alcune variabili economico-demografiche. Si utilizzano in particolare le variabili: `sr` (tasso di risparmio aggregato, in percentuale), `dpi` (reddito disponibile pro capite), `ddpi` (tasso di crescita del reddito disponibile pro capite), `pop15` (percentuale di popolazione sotto i 15 anni).

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

**1. Distribuzioni.** Rappresentare graficamente le distribuzioni di `sr` e `dpi` e commentarne le principali caratteristiche. Indicare quale delle due variabili presenta maggiore variabilità con un opportuno indice, cioè **senza unità di misura**: si correggono la deviazione standard rapportata alla media e lo scarto interquartile (IQR) rapportato alla mediana → `variabilita`, un valore per variabile nell'ordine `sr`, `dpi`; `piu_variabile`, il nome della variabile che varia di più. All'esame l'indice va scelto e motivato da te.

**2. Classi di `pop15`.** Costruire la variabile qualitativa `pop15_cat` suddividendo `pop15` in tre classi di uguale ampiezza (tre intervalli della stessa larghezza, dal minimo al massimo), con etichette `basso`, `medio`, `alto` → `pop15_cat`. Poi:

- calcolare le statistiche descrittive di `sr` condizionate a `pop15_cat` → `sr_media`, `sr_mediana`, `sr_sd` (deviazione standard);
- rappresentare graficamente la distribuzione di `sr` condizionata a `pop15_cat`;
- commentare le differenze osservate.

**3. Frequenze.** Considerando la variabile qualitativa `pop15_cat`:

- costruire la tabella delle frequenze assolute e relative → `freq_ass`, `freq_rel`;
- calcolare un opportuno indice di eterogeneità → `eterogeneita`, e commentarne il valore. Vanno bene l'indice di Gini e l'entropia, normalizzati o no; per l'entropia non normalizzata si usa il logaritmo naturale. All'esame l'indice va scelto e motivato da te.

**4. Reddito e risparmio.** Analizzare la relazione tra `dpi` e `sr`:

- rappresentare la relazione con un diagramma di dispersione e calcolare il coefficiente di correlazione → `correlazione`;
- adattare un modello di regressione lineare semplice con `sr` come variabile **risposta** e `dpi` come **esplicativa** → `modello`, e interpretare i coefficienti;
- valutare la significatività dei parametri e la bontà del modello → `t_pendenza` e `p_pendenza`, la statistica t e il p-value del coefficiente di `dpi`; `r2`, il coefficiente di determinazione (non quello corretto);
- condurre un'analisi dei residui, con almeno un grafico → `residui`, i valori osservati meno quelli stimati, nell'ordine del dataset.

**Regole di correzione**

- Servono almeno 4 grafici: distribuzioni, `sr` nelle tre classi, dispersione, residui.
- Frequenze relative, variabilità, eterogeneità e `r2` vanno bene sia come proporzioni sia come percentuali.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- La traccia d'esame non dice quale variabile è la risposta della regressione: qui è fissata, all'esame sceglila e motiva la scelta.
- I nomi degli elementi non sono obbligatori, ma senza nomi conta l'ordine: per le classi `basso`, `medio`, `alto`.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
