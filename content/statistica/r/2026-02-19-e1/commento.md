**1. Distribuzioni.** Entrambe le variabili hanno una coda a destra. `medv` ha media 22,5 e mediana 21,2 (migliaia di dollari), con molti valori estremi alti; 16 abitazioni valgono esattamente 50, il massimo registrato. `lstat` ha media 12,7% e mediana 11,4%, con valori da 1,7% a 38,0%.

Le due variabili hanno unità diverse, quindi si confrontano i coefficienti di variazione: 40,8% per `medv` e 56,4% per `lstat`. **Varia di più `lstat`**, anche se la sua deviazione standard (7,1) è minore di quella di `medv` (9,2).

**2. Vicinanza al fiume.** Nei 35 tratti sul fiume il valore medio è 28,4 contro 22,1 degli altri 471; la mediana è 23,3 contro 20,9. Vicino al fiume i valori sono quindi più alti e anche più dispersi (deviazione standard 11,8 contro 8,8). La differenza fra le mediane (2,4) è molto minore di quella fra le medie (6,3): la media del gruppo sul fiume è alzata da alcune case molto costose.

**3. Case di valore alto.** Il 75° percentile è 25. Ha valore alto il 45,7% dei tratti sul fiume (16 su 35) contro il 22,9% degli altri (108 su 471): **la quota è doppia, quindi nel campione c'è una relazione** tra le due variabili. Il test chi-quadrato la conferma (9,14, p-value = 0,002; 7,95 e 0,005 con la correzione di Yates), ma l'associazione è debole: V di Cramér = 0,13.

**4. `lstat` e `medv`.** La correlazione è −0,738: relazione lineare negativa e forte. La retta stimata è medv = 34,55 − 0,95 · lstat: a un punto percentuale in più di popolazione con status basso corrisponde in media un valore più basso di circa 950 dollari. L'intercetta, 34 550 dollari, è il valore stimato per una zona con `lstat` pari a zero, appena fuori dai dati osservati.

Entrambi i coefficienti sono significativi; per la pendenza t = −24,5 con p-value minore di 2·10⁻¹⁶. R² = 0,544: il modello spiega il 54,4% della variabilità dei valori.

**Residui.** Le assunzioni non sono rispettate:

- *linearità*: i residui sono in media positivi per `lstat` molto basso e molto alto e negativi in mezzo, quindi la relazione è curva;
- *varianza costante*: la dispersione è maggiore dove il valore stimato è alto;
- *normalità*: rifiutata (Shapiro-Wilk: W = 0,879, p-value < 2·10⁻¹⁶), con una lunga coda a destra.

La relazione negativa è fuori dubbio, ma la retta è una descrizione approssimata; una trasformazione di `lstat` o un termine quadratico la migliorerebbe.
