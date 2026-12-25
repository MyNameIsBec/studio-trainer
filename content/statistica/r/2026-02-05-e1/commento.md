**1. Distribuzioni.** `bmi` è quasi simmetrica: media 32,3 e mediana 32,8, con metà delle donne fra 27,6 e 36,5. `glu` ha una leggera asimmetria a destra: media 124,0, mediana 120,5, valori da 56 a 199. In nessuna delle due il boxplot segnala valori estremi.

**2. Classi di `glu`.** I quartili 100, 120,5 e 144 delimitano le classi [56; 100], (100; 120,5], (120,5; 144], (144; 199], con 55, 45, 52 e 48 donne. Non sono esattamente 50 perché diversi valori coincidono con un quartile. Le classi centrali sono strette (circa 20 punti) e quelle esterne larghe (44 e 55 punti): i valori sono più addensati al centro.

**3. Diabete.** Su 200 donne 132 (66%) non hanno il diabete e 68 (34%) sì. L'indice di Gini è 1 − (0,66² + 0,34²) = 0,449. Con due modalità il massimo è 0,5, quindi l'indice normalizzato è 0,90: **l'eterogeneità è alta**, i due gruppi non sono molto sbilanciati. L'entropia porta alla stessa conclusione (0,641, normalizzata 0,92).

**4. Glucosio e diabete.** Con il diabete il glucosio medio è 145,1 contro 113,1, la mediana 144 contro 109,5: **circa 32 punti in più**, cioè più di una deviazione standard. La variabilità è un po' maggiore fra le diabetiche (30,1 contro 26,6). Nel boxplot la scatola del gruppo `Yes` è spostata verso l'alto, ma i due gruppi si sovrappongono: ci sono donne con diabete e valori bassi, e viceversa.

**5. Glucosio e massa corporea.** La correlazione è 0,217: positiva ma debole. La retta stimata è glu = 87,8 + 1,12 · bmi: a un punto di `bmi` in più corrisponde in media un glucosio più alto di 1,12. L'intercetta non ha un significato pratico, perché un `bmi` pari a zero non esiste.

Entrambi i coefficienti sono significativi; per la pendenza t = 3,12 e p-value = 0,002. Però R² = 0,047: **il modello spiega solo il 4,7% della variabilità del glucosio**. La relazione esiste, ma `bmi` da solo serve poco per prevedere `glu`. Con 200 osservazioni anche una relazione debole risulta significativa.

I residui sono sparsi in modo irregolare intorno allo zero, senza curvature evidenti, con un errore standard di 31. La normalità è rifiutata (Shapiro-Wilk: W = 0,979, p-value = 0,004) per una leggera coda a destra; con 200 osservazioni la conclusione sulla pendenza resta comunque affidabile.
