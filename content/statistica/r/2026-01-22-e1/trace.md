Il dataset `airquality` di R contiene misurazioni giornaliere della qualità dell'aria a New York tra maggio e settembre 1973. Le variabili di interesse sono: concentrazione di ozono (`Ozone`, in ppb), radiazione solare (`Solar.R`, in Langley), velocità del vento (`Wind`, in mph) e temperatura (`Temp`, in gradi Fahrenheit).

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

**1. Valori mancanti.** Rimuovere le osservazioni mancanti con la funzione `na.omit()`, applicata all'intero dataset → `n_oss`, il numero di giorni che restano. Tutti i punti successivi usano solo questi giorni.

**2. Distribuzioni.** Rappresentare graficamente le distribuzioni di `Ozone`, `Solar.R`, `Wind` e `Temp` e commentare le principali caratteristiche. Indicare quale variabile presenta la maggiore variabilità con un indice appropriato, cioè **senza unità di misura**: si correggono la deviazione standard rapportata alla media e lo scarto interquartile (IQR) rapportato alla mediana → `variabilita`, un valore per variabile nell'ordine `Ozone`, `Solar.R`, `Wind`, `Temp`; `piu_variabile`, il nome della variabile che varia di più. All'esame l'indice va scelto e motivato da te.

**3. Temperatura nei mesi.** Studiare come varia la temperatura media nei diversi mesi (`Month`) → `temp_media`, un valore per mese, da maggio a settembre. Rappresentare graficamente le medie mensili e commentare eventuali tendenze stagionali.

**4. Ozono alto.** Creare la variabile binaria `ozono_alto`: `1` se `Ozone` è superiore alla mediana (dei giorni rimasti), `0` altrimenti. Poi:

- ottenere la distribuzione di frequenza doppia di `Month` (righe) e `ozono_alto` (colonne) → `tab_doppia`;
- calcolare le frequenze relative di `ozono_alto` condizionatamente a `Month` → `tab_cond`, disposta allo stesso modo;
- commentare se esiste una relazione tra il mese e i livelli elevati di ozono.

**5. Ozono e vento.** Studiare la relazione tra `Ozone` e `Wind`:

- rappresentare la relazione con un diagramma di dispersione;
- calcolare il coefficiente di correlazione di Pearson → `correlazione`, e commentarne segno e intensità;
- adattare un modello di regressione lineare semplice con `Ozone` come variabile **risposta** e `Wind` come **esplicativa** → `modello`, e interpretare i coefficienti;
- valutare la significatività dei parametri e la bontà del modello → `t_pendenza` e `p_pendenza`, la statistica t e il p-value del coefficiente di `Wind`; `r2`, il coefficiente di determinazione (non quello corretto);
- condurre un'analisi grafica dei residui;
- prevedere la concentrazione di ozono per una giornata con velocità del vento pari a 12 mph → `previsione`, un solo numero: il valore stimato, senza intervallo.

**Regole di correzione**

- Servono almeno 4 grafici: distribuzioni, medie mensili, dispersione, residui.
- Frequenze, variabilità e `r2` vanno bene sia come proporzioni sia come percentuali.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- La traccia d'esame non dice quale variabile è la risposta della regressione: qui è fissata, all'esame sceglila e motiva la scelta.
- I nomi degli elementi non sono obbligatori, ma senza nomi conta l'ordine indicato. Nelle tabelle senza etichette i mesi, da maggio a settembre, stanno sulle righe e le colonne sono `0`, `1`.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
