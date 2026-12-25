Si consideri il dataset `Pima.tr`, disponibile nel pacchetto MASS, che contiene dati clinici relativi a donne di etnia Pima, utilizzati per lo studio del diabete mellito.

Le variabili presenti nel dataset sono: `npreg` (numero di gravidanze), `glu` (concentrazione plasmatica di glucosio), `bp` (pressione arteriosa diastolica, mmHg), `skin` (spessore della plica cutanea del tricipite, mm), `bmi` (indice di massa corporea), `ped` (funzione pedigree del diabete), `age` (età, anni), `type` (presenza di diabete: Yes/No).

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

**1. Distribuzioni.** Rappresentare graficamente le distribuzioni di `bmi` e `glu` con opportuni grafici e commentarne le principali caratteristiche.

**2. Classi.** Suddividere una variabile quantitativa in quattro classi di uguale numerosità. L'esame lascia scegliere la variabile: qui si usa `glu` (all'esame la scelta va motivata), con le classi delimitate dai quartili calcolati da `quantile()` senza altre opzioni. Ogni classe comprende il suo estremo destro; la prima comprende anche il minimo.

- Riportare gli intervalli delle classi → `estremi_classi`, i cinque estremi dal minimo al massimo;
- contare le osservazioni di ogni classe → `freq_classi`, dalla classe più bassa alla più alta;
- commentarne l'interpretazione.

**3. Diabete.** Considerando la variabile qualitativa `type`:

- costruire la tabella delle frequenze assolute e relative → `freq_ass`, `freq_rel`;
- calcolare un opportuno indice di eterogeneità → `eterogeneita`, e commentarne il valore. Vanno bene l'indice di Gini e l'entropia, normalizzati o no; per l'entropia non normalizzata si usa il logaritmo naturale. All'esame l'indice va scelto e motivato da te.

**4. Glucosio e diabete.** Confrontare la distribuzione di `glu` condizionatamente a `type`, con opportuni indici descrittivi → `glu_media`, `glu_mediana`, `glu_sd` (deviazione standard), un valore per gruppo; e con una rappresentazione grafica adeguata. Commentare le differenze osservate.

**5. Glucosio e massa corporea.** Analizzare la relazione tra `glu` e `bmi`:

- rappresentare la relazione con un diagramma di dispersione;
- calcolare il coefficiente di correlazione di Pearson → `correlazione`, e commentarne segno e intensità;
- adattare un modello di regressione lineare semplice con `glu` come variabile **risposta** e `bmi` come **esplicativa** → `modello`, e interpretare i coefficienti;
- valutare la significatività dei parametri e la bontà del modello → `t_pendenza` e `p_pendenza`, la statistica t e il p-value del coefficiente di `bmi`; `r2`, il coefficiente di determinazione (non quello corretto);
- condurre un'analisi dei residui, con almeno un grafico → `residui`, i valori osservati meno quelli stimati, nell'ordine del dataset.

**Regole di correzione**

- Servono almeno 4 grafici: distribuzioni, `glu` nei due gruppi, dispersione, residui.
- Frequenze relative, eterogeneità e `r2` vanno bene sia come proporzioni sia come percentuali.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- La traccia d'esame non dice quale variabile è la risposta della regressione: qui è fissata, all'esame sceglila e motiva la scelta.
- I nomi degli elementi non sono obbligatori, ma senza nomi conta l'ordine: per `type` prima `No` e poi `Yes`.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
