**1. Valori mancanti.** Dei 153 giorni ne restano 111: 42 hanno almeno un valore mancante, in `Ozone` o in `Solar.R`.

**2. Distribuzioni.** `Ozone` ha una forte asimmetria a destra: media 42,1 ppb contro mediana 31, con due valori estremi (135 e 168). `Wind` è leggermente asimmetrica a destra (media 9,94, mediana 9,7), con tre giornate molto ventose segnalate dal boxplot. `Solar.R` ha invece la coda a sinistra: media 184,8 minore della mediana 207. `Temp` è quasi simmetrica (media 77,8, mediana 79).

Le variabili hanno unità di misura diverse, quindi non si confrontano le deviazioni standard ma i coefficienti di variazione: 79,0% per `Ozone`, 49,3% per `Solar.R`, 35,8% per `Wind`, 12,3% per `Temp`. **La variabile più variabile è `Ozone`.** Con le deviazioni standard si sarebbe indicata per errore `Solar.R`.

**3. Temperatura.** La media sale da 66,5 °F a maggio a 78,2 a giugno, raggiunge il massimo a luglio (83,9) e agosto (83,7) e scende a 76,9 a settembre: è l'andamento stagionale atteso, con il picco in piena estate.

**4. Ozono alto.** La mediana è 31 ppb. I giorni con ozono alto sono l'80,8% a luglio e il 65,2% ad agosto, contro il 29,2% a maggio, il 33,3% a giugno e il 31,0% a settembre. Le distribuzioni condizionate sono molto diverse, quindi **nel campione c'è una relazione tra mese e ozono alto**: i livelli elevati si concentrano nei due mesi più caldi. Per giugno la percentuale è poco affidabile, perché restano solo 9 giorni.

**5. Ozono e vento.** La correlazione è −0,612: relazione lineare negativa, di intensità media. Nei giorni ventosi l'ozono tende a essere più basso.

La retta stimata è Ozone = 99,04 − 5,73 · Wind. Per ogni mph in più di vento l'ozono medio è più basso di circa 5,73 ppb. L'intercetta (99,04) sarebbe l'ozono medio senza vento, ma il vento minimo osservato è 2,3 mph: è un'estrapolazione. Entrambi i coefficienti sono significativi; per la pendenza t = −8,09 e il p-value è circa 9·10⁻¹³. R² = 0,375: il vento spiega il 37,5% della variabilità dell'ozono, il resto dipende da altro.

I residui mostrano due problemi. Sono in media positivi con poco vento e con molto vento e negativi in mezzo: la relazione è curva e la retta non la descrive bene. Inoltre la normalità è rifiutata (Shapiro-Wilk: W = 0,960, p-value = 0,002), con una coda a destra. Test e intervalli vanno quindi letti con cautela.

Con vento a 12 mph l'ozono previsto è **30,3 ppb**. L'intervallo di previsione al 95% per una singola giornata va da −22,4 a 83,0 ppb: è molto ampio e comprende valori impossibili, segno che il modello prevede con poca precisione. L'intervallo per l'ozono medio delle giornate con quel vento è più stretto, da 24,5 a 36,0.
