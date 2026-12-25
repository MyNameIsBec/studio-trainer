Si consideri il dataset `quakes`, disponibile in R, contenente informazioni su terremoti registrati nell'area delle isole Fiji. Si considerino le variabili `depth` (profondità del terremoto), `mag` (magnitudo) e `stations` (numero di stazioni che hanno rilevato il terremoto).

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

**1. Variabili quantitative.** Studiare `depth`, `mag` e `stations`:

- calcolare le principali statistiche descrittive di ciascuna variabile → `medie`, `mediane`, `deviazioni` (standard): tre vettori con un valore per variabile, nell'ordine `depth`, `mag`, `stations`;
- rappresentare graficamente le distribuzioni con grafici appropriati;
- confrontare la variabilità delle tre variabili con un indice appropriato, cioè **senza unità di misura**: si correggono la deviazione standard rapportata alla media e lo scarto interquartile (IQR) rapportato alla mediana → `variabilita`, un valore per variabile nello stesso ordine; `piu_variabile`, il nome della variabile che varia di più;
- commentare la forma delle distribuzioni e l'eventuale presenza di valori estremi.

**2. Classi di profondità.** Creare la variabile qualitativa `depth_class`, uguale a `superficiale` se la profondità è minore o uguale alla media di `depth`, e a `profondo` altrimenti. Poi:

- costruire le frequenze assolute e relative di `depth_class` → `freq_ass`, `freq_rel`;
- calcolare la media e la deviazione standard di `mag` in ciascuna classe → `mag_media`, `mag_sd`;
- rappresentare graficamente la distribuzione di `mag` nei due gruppi;
- commentare se i terremoti più profondi sembrano avere una magnitudo diversa dai meno profondi.

**3. Classi di magnitudo.** Creare la variabile qualitativa `mag_class`, uguale a `high` se la magnitudo è maggiore o uguale al terzo quartile di `mag`, e a `standard` altrimenti. Poi:

- costruire la tabella doppia tra `depth_class` (righe) e `mag_class` (colonne) → `tab_doppia`;
- calcolare le frequenze relative condizionate rispetto alla classe di profondità → `tab_cond`, disposta allo stesso modo;
- valutare se, nel campione, i terremoti con magnitudo più elevata sono relativamente più frequenti tra i profondi o tra i superficiali → `classe_high`, il nome della classe;
- indicare in un commento quale indice statistico si potrebbe usare per studiare l'associazione tra due variabili qualitative.

**4. Relazione tra `mag` e `stations`.**

- rappresentare la relazione con un diagramma di dispersione;
- calcolare il coefficiente di correlazione di Pearson → `correlazione`, e commentarne segno e intensità;
- adattare un modello di regressione lineare semplice con `mag` come variabile **risposta** e `stations` come **esplicativa** → `modello`, e interpretare i coefficienti;
- valutare la significatività dei parametri e la bontà del modello → `t_pendenza` e `p_pendenza`, la statistica t e il p-value del coefficiente di `stations`; `r2`, il coefficiente di determinazione (non quello corretto);
- condurre un'analisi dei residui, con almeno un grafico → `residui`, i valori osservati meno quelli stimati, nell'ordine del dataset.

**Regole di correzione**

- Servono almeno 4 grafici: distribuzioni, `mag` nei due gruppi, dispersione, residui.
- Frequenze, variabilità e `r2` vanno bene sia come proporzioni sia come percentuali.
- Meglio non arrotondare; se lo fai, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- I nomi degli elementi non sono obbligatori, ma senza nomi conta l'ordine: quello delle variabili indicato sopra e, per le classi di profondità, prima `profondo` e poi `superficiale`. Nelle tabelle senza etichette le classi di profondità stanno sulle righe e le colonne sono `high`, `standard`.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
