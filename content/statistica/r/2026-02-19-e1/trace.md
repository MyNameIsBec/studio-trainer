Si consideri il dataset `Boston` del pacchetto MASS, contenente dati sulle abitazioni di Boston. Si utilizzano le variabili `medv` (valore delle abitazioni, in migliaia di dollari), `lstat` (percentuale della popolazione con status socio-economico basso), `rm` (numero medio di stanze per abitazione) e `chas` (indicatore binario: 1 se il tratto confina con il fiume Charles, 0 altrimenti). Ogni riga del dataset è una **zona** (un tratto di censimento), non una casa: `medv` è il valore mediano delle abitazioni della zona.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

**1. Distribuzioni.** Rappresentare graficamente le distribuzioni di `medv` e `lstat` e commentare le principali caratteristiche. Indicare quale delle due variabili presenta maggiore variabilità con un opportuno indice, cioè **senza unità di misura**: si correggono la deviazione standard rapportata alla media e lo scarto interquartile (IQR) rapportato alla mediana → `variabilita`, un valore per variabile nell'ordine `medv`, `lstat`; `piu_variabile`, il nome della variabile che varia di più. All'esame l'indice va scelto e motivato da te.

**2. Vicinanza al fiume.** Studiare come varia `medv` in funzione di `chas`:

- calcolare le statistiche descrittive di `medv` per ciascun valore di `chas` → `medv_media`, `medv_mediana`, `medv_sd` (deviazione standard);
- rappresentare graficamente la distribuzione di `medv` condizionata a `chas` e commentare eventuali differenze.

**3. Valore alto.** Suddividere `medv` in due classi utilizzando il 75° percentile, creando la variabile binaria `high_medv`: `1` se `medv` è **strettamente maggiore** del 75° percentile (calcolato da `quantile()` senza altre opzioni), `0` altrimenti. Poi:

- costruire la tabella di contingenza fra `chas` (righe) e `high_medv` (colonne) → `tab_doppia`;
- calcolare le frequenze relative di `high_medv` condizionate a `chas` → `tab_cond`, disposta allo stesso modo, e commentare se sembra esserci una relazione tra le due variabili.

**4. `lstat` e `medv`.** Studiare la relazione tra le due variabili:

- rappresentare la relazione con un diagramma di dispersione;
- calcolare il coefficiente di correlazione di Pearson → `correlazione`, e commentarne segno e intensità;
- adattare un modello di regressione lineare semplice con `medv` come variabile **risposta** e `lstat` come **esplicativa** → `modello`; riportare i coefficienti e interpretarne il significato nel contesto. Valutare la significatività dei parametri e la bontà del modello → `t_pendenza` e `p_pendenza`, la statistica t e il p-value del coefficiente di `lstat`; `r2`, il coefficiente di determinazione (non quello corretto);
- condurre un'analisi dei residui, con almeno un grafico → `residui`, i valori osservati meno quelli stimati, nell'ordine del dataset. Discutere eventuali violazioni delle assunzioni.

**Regole di correzione**

- Servono almeno 4 grafici: distribuzioni, `medv` nei due gruppi, dispersione, residui.
- Frequenze, variabilità e `r2` vanno bene sia come proporzioni sia come percentuali.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- La traccia d'esame non dice quale variabile è la risposta della regressione: qui è fissata, all'esame sceglila e motiva la scelta.
- I nomi degli elementi non sono obbligatori, ma senza nomi conta l'ordine: per `chas` e `high_medv` prima `0` e poi `1`. Nelle tabelle `chas` sta sulle righe e `high_medv` sulle colonne.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
