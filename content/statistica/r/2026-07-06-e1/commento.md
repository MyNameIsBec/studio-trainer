**1. Variabili quantitative.** La profondità media è 311,4 km e la mediana 247 km. La media è più alta della mediana, ma l'istogramma mostra soprattutto due gruppi: molti terremoti sotto i 100 km o poco oltre e molti fra 500 e 650 km, con pochi eventi in mezzo. Media e mediana cadono proprio dove ci sono pochi dati, quindi da sole descrivono male `depth`. La magnitudo (media 4,62, mediana 4,6) è leggermente asimmetrica a destra, con 7 valori estremi nel boxplot, fino a 6,4. Il numero di stazioni (media 33,4, mediana 27) ha una forte asimmetria positiva: 54 valori estremi, fino a 132.

Le tre variabili hanno unità di misura diverse, perciò le deviazioni standard (215,5; 0,403; 21,9) non si possono confrontare. Si usa il coefficiente di variazione, che non ha unità: 69,2% per `depth`, 65,5% per `stations`, 8,7% per `mag`. **La variabile che varia di più in rapporto alla sua media è `depth`**, seguita da vicino da `stations`; `mag` è molto concentrata.

**2. Classi di profondità.** I terremoti superficiali sono 556 (55,6%), i profondi 444 (44,4%). La magnitudo media è 4,70 nei superficiali e 4,53 nei profondi, con deviazioni standard simili (0,405 e 0,380). Nel campione i terremoti profondi hanno quindi una magnitudo un po' più bassa: circa 0,17, meno di metà della deviazione standard. I due boxplot si sovrappongono molto.

**3. Classi di magnitudo.** Il terzo quartile di `mag` è 4,9. Ha magnitudo `high` il 29,9% dei terremoti superficiali (166 su 556) contro il 19,4% dei profondi (86 su 444): **i terremoti più forti sono relativamente più frequenti tra i superficiali**. Il confronto va fatto sulle frequenze condizionate, perché le due classi non hanno la stessa numerosità.

Per studiare l'associazione tra due variabili qualitative si usa l'indice **chi-quadrato** e, per misurarne l'intensità fra 0 e 1, la **V di Cramér**. Qui il chi-quadrato vale 14,40 (13,85 con la correzione di Yates, che R applica alle tabelle 2 x 2), con p-value circa 0,0002: l'associazione è significativa ma debole, V = 0,12.

**4. Relazione tra `mag` e `stations`.** Il coefficiente di correlazione è 0,851: relazione lineare positiva e forte. I terremoti di magnitudo maggiore sono rilevati da più stazioni.

La retta stimata è mag = 4,097 + 0,0157 · stations. A una stazione in più corrisponde in media una magnitudo più alta di 0,0157, cioè circa 0,16 ogni 10 stazioni. È un'associazione: non sono le stazioni a causare la magnitudo. L'intercetta (4,097) sarebbe la magnitudo media con zero stazioni, un valore fuori dai dati osservati (il minimo è 10).

Entrambi i coefficienti sono significativi: per la pendenza t = 51,2, con p-value minore di 2·10⁻¹⁶. R² = 0,7245: il modello spiega il 72,5% della variabilità della magnitudo, un buon adattamento.

I residui hanno media zero, ma nel grafico rispetto ai valori stimati si vede una curvatura: la relazione cresce meno quando le stazioni sono molte, quindi la retta è un'approssimazione. Il test di Shapiro-Wilk rifiuta la normalità (W = 0,993, p-value = 0,0001); con 1000 osservazioni basta però uno scostamento piccolo, e il QQ-plot mostra differenze soprattutto nelle code.
