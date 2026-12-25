Si consideri il dataset `CO2`, disponibile in R, contenente dati relativi all'assorbimento di anidride carbonica in piante sottoposte a diverse condizioni sperimentali. Tra le variabili presenti si considerino in particolare: `Plant` (identificativo della pianta), `Type` (origine della pianta), `Treatment` (trattamento applicato), `conc` (concentrazione di CO2) e `uptake` (assorbimento di CO2).

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

**1. Variabili quantitative.** Studiare `conc` e `uptake`:

- calcolare le principali statistiche descrittive per entrambe le variabili → `medie`, `mediane`, `deviazioni` (standard): tre vettori con un valore per variabile, nell'ordine `conc`, `uptake`;
- rappresentare graficamente le distribuzioni delle due variabili mediante grafici appropriati;
- confrontare la variabilità delle due variabili con un indice appropriato, cioè **senza unità di misura**, motivando la scelta: si correggono la deviazione standard rapportata alla media e lo scarto interquartile (IQR) rapportato alla mediana (all'esame l'indice va scelto e motivato da soli) → `variabilita`, un valore per variabile nello stesso ordine; `piu_variabile`, il nome della variabile che varia di più;
- commentare i risultati ottenuti.

**2. Singole piante.** Considerare la variabile `Plant`:

- calcolare, per ciascuna pianta, il valore medio, il valore massimo e il valore minimo di `uptake` → `media_pianta`, `max_pianta`, `min_pianta`;
- individuare la pianta con il valore medio di `uptake` più alto e quella con il valore medio più basso → `pianta_piu_alta`, `pianta_piu_bassa`, i nomi delle piante;
- rappresentare graficamente i valori medi di `uptake` per pianta;
- commentare le differenze osservate tra le piante.

**3. Variabili qualitative.** Studiare le distribuzioni marginali di `Type` e `Plant`:

- costruire le frequenze assolute e relative di entrambe le variabili → `freq_ass_type`, `freq_rel_type`, `freq_ass_plant`, `freq_rel_plant`;
- confrontare il grado di eterogeneità delle due distribuzioni con un indice statistico appropriato. Le due variabili hanno un numero diverso di modalità, quindi serve un indice **normalizzato**, che vada da 0 (una sola modalità presente) a 1 (modalità ugualmente frequenti) qualunque sia il loro numero (anche questo, all'esame, va scelto e motivato da soli) → `eterogeneita`, un vettore con il valore di `Type` e quello di `Plant`, in quest'ordine; `piu_eterogenea`: `"Type"`, `"Plant"` oppure `"nessuna"` se hanno la stessa eterogeneità. Commentare i risultati.

**4. Relazione tra `conc` e `uptake`.**

- rappresentare la relazione mediante un diagramma di dispersione;
- calcolare il coefficiente di correlazione di Pearson → `correlazione`, e commentarne segno e intensità;
- adattare un modello di regressione lineare semplice con `uptake` come variabile **risposta** e `conc` come **esplicativa** → `modello`, e interpretare i coefficienti stimati;
- valutare la significatività statistica dei parametri e la bontà complessiva del modello → `t_pendenza` e `p_pendenza`, la statistica t e il p-value del coefficiente di `conc`; `r2`, il coefficiente di determinazione (non quello corretto);
- condurre un'analisi dei residui, con almeno un grafico → `residui`, i valori osservati meno quelli stimati, nell'ordine del dataset.

**Regole di correzione**

- Servono almeno 4 grafici: distribuzioni, medie per pianta, dispersione, residui.
- Frequenze relative, variabilità, eterogeneità e `r2` vanno bene sia come proporzioni sia come percentuali.
- Meglio non arrotondare, nemmeno i passaggi intermedi; se lo fai, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- I nomi degli elementi non sono obbligatori, ma senza nomi conta l'ordine: `Quebec`, `Mississippi` per `Type`; per `Plant` quello di `levels(CO2$Plant)`, che non è alfabetico.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
